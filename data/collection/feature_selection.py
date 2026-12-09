from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBRegressor

BASE_DIR = Path(__file__).resolve().parent.parent
FINAL_DIR = BASE_DIR / "final"
REPORTS_DIR = BASE_DIR.parent / "reports"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)

# Định nghĩa 2 bộ đặc trưng F1 (cơ bản) và F2 (mở rộng)
F1_NUM_COLS = [
    "pm2_5", "pm10", "carbon_monoxide", "nitrogen_dioxide", "sulphur_dioxide",
    "ozone", "temperature_2m", "relative_humidity_2m", "wind_speed_10m", "precipitation",
]
F2_NUM_COLS = F1_NUM_COLS + ["pm25_lag_24h", "pm25_rolling_mean_24h"]
F2_CYC_COLS = ["month_sin", "month_cos", "hour_sin", "hour_cos", "wind_dir_sin", "wind_dir_cos"]
CAT_COLS = ["location_id"]
TARGET_COL = "pm25_t_plus24"


def build_preprocessor(feature_set: str, use_scaler: bool) -> ColumnTransformer:
    """
    Tạo bộ tiền xử lý đúng chuẩn Mục 5.4:
    - Ridge (use_scaler=True): Median Impute + StandardScaler cho biến liên tục; giữ nguyên sin/cos.
    - Tree models (use_scaler=False): Median Impute + OneHotEncoder (không cần scaling).
    """
    num_cols = F1_NUM_COLS if feature_set == "F1" else F2_NUM_COLS
    num_steps = [("imp", SimpleImputer(strategy="median"))]
    if use_scaler:
        num_steps.append(("scl", StandardScaler()))  # type: ignore

    transformers = [
        ("num", Pipeline(num_steps), num_cols),
        ("cat", OneHotEncoder(sparse_output=False, handle_unknown="ignore"), CAT_COLS),
    ]
    if feature_set == "F2":
        transformers.append(("cyc", SimpleImputer(strategy="median"), F2_CYC_COLS))

    return ColumnTransformer(transformers=transformers, remainder="drop")


def eval_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict:
    """Tính bộ 3 chỉ số MAE (chính), RMSE và R2 trên tập Validation."""
    mae = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    r2 = r2_score(y_true, y_pred)
    return {"MAE": round(float(mae), 4), "RMSE": round(float(rmse), 4), "R2": round(float(r2), 4)}


def main():
    df_split = pd.read_parquet(FINAL_DIR / "dataset_24h_split.parquet")

    # Chỉ dùng Train và Validation (tuyệt đối không chạm vào Test ở bước Feature Selection)
    train_df = df_split[df_split["split"] == "train"].reset_index(drop=True)
    val_df = df_split[df_split["split"] == "val"].reset_index(drop=True)

    y_train = train_df[TARGET_COL].to_numpy()
    y_val = val_df[TARGET_COL].to_numpy()

    results = []

    # 1. Đánh giá Persistence Baseline: dự báo PM2.5(t+24h) = PM2.5(t)
    pers_metrics = eval_metrics(y_val, val_df["pm2_5"].to_numpy())
    results.append({
        "Model": "Persistence (Baseline)",
        "Feature_Set": "None (PM2.5 at t)",
        "Num_Cols_After_OHE": 1,
        **pers_metrics,
    })

    # 2. Cấu hình 3 thuật toán cơ sở (cố định tham số mặc định/khởi điểm để so sánh công bằng F1 vs F2)
    models_spec = [
        ("Ridge Regression", True, lambda: Ridge(alpha=1.0, random_state=42)),
        ("Random Forest", False, lambda: RandomForestRegressor(
            n_estimators=150, max_depth=16, min_samples_leaf=5, random_state=42, n_jobs=-1
        )),
        ("XGBoost", False, lambda: XGBRegressor(
            n_estimators=200, max_depth=6, learning_rate=0.08,
            subsample=0.8, colsample_bytree=0.8, random_state=42, n_jobs=-1
        )),
    ]

    best_score = float("inf")
    best_summary = {}

    for feat_set in ["F1", "F2"]:
        for model_name, need_scaler, model_fn in models_spec:
            prep = build_preprocessor(feature_set=feat_set, use_scaler=need_scaler)
            X_train = prep.fit_transform(train_df)
            X_val = prep.transform(val_df)

            model = model_fn()
            model.fit(X_train, y_train)
            y_pred = model.predict(X_val)

            metrics = eval_metrics(y_val, y_pred)
            row = {
                "Model": model_name,
                "Feature_Set": feat_set,
                "Num_Cols_After_OHE": X_train.shape[1],
                **metrics,
            }
            results.append(row)

            if metrics["MAE"] < best_score:
                best_score = metrics["MAE"]
                best_summary = {
                    **row,
                    "feature_names": list(prep.get_feature_names_out()),
                }

    df_results = pd.DataFrame(results).sort_values("MAE").reset_index(drop=True)
    out_csv = REPORTS_DIR / "03_feature_selection_val.csv"
    df_results.to_csv(out_csv, index=False)

    print("\n================ KẾT QUẢ FEATURE SELECTION TRÊN VALIDATION ================")
    print(df_results.to_string(index=False))
    print(
        f"\n>>> CẤU HÌNH TỐT NHẤT (CHUYỂN SANG TUNING): {best_summary['Model']} + {best_summary['Feature_Set']} "
        f"(Val MAE = {best_summary['MAE']} µg/m³)"
    )

    # Lưu cấu hình bộ đặc trưng chiến thắng để bước Tuning & Modeling nạp trực tiếp
    joblib.dump(best_summary, FINAL_DIR / "selected_feature_config.joblib")
    print(f">>> Đã lưu bảng kết quả tại: {out_csv}")


if __name__ == "__main__":
    main()