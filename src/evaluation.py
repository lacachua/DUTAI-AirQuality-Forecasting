"""Các hàm đánh giá và lưu kết quả dùng chung cho thí nghiệm ML."""

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from configs.settings import PROJECT_ROOT

MODELING_REPORTS_DIR = PROJECT_ROOT / "reports" / "modeling"
METRICS_DIR = MODELING_REPORTS_DIR / "metrics"
PREDICTIONS_DIR = MODELING_REPORTS_DIR / "predictions"

METRIC_COLUMNS = [
    "model",
    "feature_set",
    "split",
    "n_samples",
    "mae",
    "rmse",
    "r2",
]

PREDICTION_COLUMNS = [
    "location_id",
    "timestamp_utc",
    "y_true",
    "y_pred",
    "model",
    "feature_set",
]


def validate_predictions(y_true, y_pred):
    """Kiểm tra mảng 1D, không rỗng, cùng độ dài và không chứa NaN/Inf."""
    y_true_arr = np.asarray(y_true, dtype=float)
    y_pred_arr = np.asarray(y_pred, dtype=float)

    if y_true_arr.ndim != 1 or y_pred_arr.ndim != 1:
        raise ValueError("y_true và y_pred phải là mảng 1 chiều.")
    if len(y_true_arr) == 0:
        raise ValueError("y_true và y_pred không được rỗng.")
    if len(y_true_arr) != len(y_pred_arr):
        raise ValueError("Độ dài y_true và y_pred không khớp.")

    has_valid_values = (
        np.all(np.isfinite(y_true_arr))
        and np.all(np.isfinite(y_pred_arr))
    )
    if not has_valid_values:
        raise ValueError("y_true hoặc y_pred chứa giá trị NaN hoặc Inf.")

    return y_true_arr, y_pred_arr


def compute_regression_metrics(y_true, y_pred):
    """Tính n_samples, MAE, RMSE và R2 mà không làm tròn."""
    y_true_arr, y_pred_arr = validate_predictions(y_true, y_pred)

    mae = float(mean_absolute_error(y_true_arr, y_pred_arr))
    mse = mean_squared_error(y_true_arr, y_pred_arr)
    rmse = float(np.sqrt(mse))
    r2 = float(r2_score(y_true_arr, y_pred_arr))

    return {
        "n_samples": int(len(y_true_arr)),
        "mae": mae,
        "rmse": rmse,
        "r2": r2,
    }


def evaluate_model(model, feature_set, split, y_true, y_pred):
    """Tạo một dòng metric theo đúng schema METRIC_COLUMNS."""
    metrics = compute_regression_metrics(y_true, y_pred)
    return {
        "model": model,
        "feature_set": feature_set,
        "split": split,
        "n_samples": metrics["n_samples"],
        "mae": metrics["mae"],
        "rmse": metrics["rmse"],
        "r2": metrics["r2"],
    }


def build_prediction_frame(df_meta, y_true, y_pred, model, feature_set):
    """Tạo bảng prediction theo đúng schema PREDICTION_COLUMNS."""
    if not {"location_id", "timestamp_utc"}.issubset(df_meta.columns):
        raise ValueError("df_meta phải có cột 'location_id' và 'timestamp_utc'.")

    y_true_arr, y_pred_arr = validate_predictions(y_true, y_pred)
    if len(df_meta) != len(y_true_arr):
        raise ValueError("Số dòng của df_meta không khớp với y_true.")

    has_missing_meta = (
        df_meta["location_id"].isna().any()
        or df_meta["timestamp_utc"].isna().any()
    )
    if has_missing_meta:
        raise ValueError("df_meta chứa giá trị thiếu ở location_id hoặc timestamp_utc.")

    timestamps = pd.to_datetime(df_meta["timestamp_utc"], utc=True)
    return pd.DataFrame(
        {
            "location_id": df_meta["location_id"].to_numpy(),
            "timestamp_utc": timestamps.to_numpy(),
            "y_true": y_true_arr,
            "y_pred": y_pred_arr,
            "model": model,
            "feature_set": feature_set,
        }
    )


def evaluate_by_location(pred_df, split="val"):
    """Tính metric không làm tròn theo từng location_id."""
    required_cols = {"location_id", "y_true", "y_pred"}
    if pred_df.empty or not required_cols.issubset(pred_df.columns):
        raise ValueError("pred_df rỗng hoặc thiếu cột location_id, y_true, y_pred.")

    df = pred_df.copy()
    has_model_info = {"model", "feature_set"}.issubset(df.columns)
    if has_model_info:
        # Khôi phục chuỗi "None" khi đọc từ CSV khiến pandas chuyển thành NaN.
        df["feature_set"] = df["feature_set"].fillna("None")
        group_cols = ["model", "feature_set", "location_id"]
    else:
        group_cols = ["location_id"]

    rows = []
    for keys, group in df.groupby(group_cols, sort=True, dropna=False):
        key_tuple = keys if isinstance(keys, tuple) else (keys,)
        row_meta = dict(zip(group_cols, key_tuple))
        metrics = compute_regression_metrics(group["y_true"], group["y_pred"])
        rows.append({**row_meta, "split": split, **metrics})

    return pd.DataFrame(rows)


def compute_mae_improvement(metrics_df, baseline_model="Persistence"):
    """Tính mức giảm MAE và phần trăm cải thiện so với Persistence."""
    if not {"model", "split", "mae"}.issubset(metrics_df.columns):
        raise ValueError("metrics_df phải có cột model, split và mae.")

    out = metrics_df.copy()
    if "feature_set" in out.columns:
        out["feature_set"] = out["feature_set"].fillna("None")

    if "location_id" in out.columns:
        group_cols = ["split", "location_id"]
    else:
        group_cols = ["split"]

    is_baseline = out["model"] == baseline_model
    base = out.loc[is_baseline, [*group_cols, "mae"]].copy()
    base = base.rename(columns={"mae": "_base_mae"})

    if base.empty or base.duplicated(group_cols).any():
        raise ValueError(f"Cần đúng 1 dòng baseline '{baseline_model}' cho mỗi nhóm.")
    if (base["_base_mae"] <= 0).any():
        raise ValueError("MAE của baseline phải lớn hơn 0.")

    out = out.merge(base, on=group_cols, how="left", sort=False)
    if out["_base_mae"].isna().any():
        raise ValueError("Thiếu dòng baseline cho một số nhóm.")

    mae_diff = out["_base_mae"] - out["mae"]
    out["mae_improvement_ug_m3"] = mae_diff
    out["mae_improvement_pct"] = mae_diff / out["_base_mae"] * 100.0
    return out.drop(columns="_base_mae")


def save_metrics_csv(metrics_df, path: Path):
    """Kiểm tra schema metric và lưu ra file CSV."""
    if not set(METRIC_COLUMNS).issubset(metrics_df.columns):
        raise ValueError(f"metrics_df phải có đủ các cột: {METRIC_COLUMNS}")

    path.parent.mkdir(parents=True, exist_ok=True)
    metrics_df[METRIC_COLUMNS].to_csv(path, index=False, lineterminator="\n")
    return path


def save_predictions_csv(pred_df, path: Path):
    """Kiểm tra schema prediction và lưu ra file CSV theo chuẩn UTC."""
    if not set(PREDICTION_COLUMNS).issubset(pred_df.columns):
        raise ValueError(f"pred_df phải có đủ các cột: {PREDICTION_COLUMNS}")

    out = pred_df[PREDICTION_COLUMNS].copy()
    utc_series = pd.to_datetime(out["timestamp_utc"], utc=True)
    out["timestamp_utc"] = utc_series.dt.strftime("%Y-%m-%dT%H:%M:%SZ")

    path.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(path, index=False, lineterminator="\n")
    return path
