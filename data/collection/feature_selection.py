# data/collection/feature_selection.py
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from xgboost import XGBRegressor

try:
    from data.collection.preprocessing import TARGET_COL, build_preprocessor
except ModuleNotFoundError:
    from preprocessing import TARGET_COL, build_preprocessor

BASE_DIR = Path(__file__).resolve().parent.parent
FINAL_DIR = BASE_DIR / "final"
REPORTS_DIR = BASE_DIR / "reports"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)


def eval_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict:
    """Tính bộ 3 chỉ số MAE (chính), RMSE và R2 trên tập Validation."""
    mae = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    r2 = r2_score(y_true, y_pred)
    return {"MAE": round(float(mae), 4), "RMSE": round(float(rmse), 4), "R2": round(float(r2), 4)}


def main():
    df_split = pd.read_parquet(FINAL_DIR / "dataset_24h_split.parquet")

    train_df = df_split[df_split["split"] == "train"].reset_index(drop=True)
    val_df = df_split[df_split["split"] == "val"].reset_index(drop=True)

    y_train = train_df[TARGET_COL].to_numpy()
    y_val = val_df[TARGET_COL].to_numpy()

    results = [{
        "Model": "Persistence (Baseline)",
        "Feature_Set": "None (PM2.5 at t)",
        "Num_Cols_After_OHE": 1,
        **eval_metrics(y_val, val_df["pm2_5"].to_numpy()),
    }]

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
            metrics = eval_metrics(y_val, model.predict(X_val))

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
                    "need_scaler": need_scaler,
                    "feature_names": list(prep.get_feature_names_out()),
                }

    df_results = pd.DataFrame(results).sort_values("MAE").reset_index(drop=True)
    out_csv = REPORTS_DIR / "03_feature_selection_val.csv"
    df_results.to_csv(out_csv, index=False)
    joblib.dump(best_summary, FINAL_DIR / "selected_feature_config.joblib")

    print("\n================ KẾT QUẢ FEATURE SELECTION TRÊN VALIDATION ================")
    print(df_results.to_string(index=False))
    print(
        f"\n>>> CẤU HÌNH TỐT NHẤT (CHUYỂN SANG TUNING): {best_summary['Model']} + {best_summary['Feature_Set']} "
        f"(Val MAE = {best_summary['MAE']} µg/m³)"
    )


if __name__ == "__main__":
    main()