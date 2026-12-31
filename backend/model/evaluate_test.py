
import hashlib
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score,
)


# ============================================================
# PATHS
# ============================================================

ROOT_DIR = Path(__file__).resolve().parents[2]

CONFIG_PATH = ROOT_DIR / "reports/modeling/selected_model_config.json"

DATASET_PATH = ROOT_DIR / "data/final/dataset_24h_split.parquet"

MODEL_PATH = ROOT_DIR / "backend/model/best_model.joblib"

PREDICTION_DIR = ROOT_DIR / "reports/modeling/predictions"

METRICS_DIR = ROOT_DIR / "reports/modeling/metrics"

PREDICTION_PATH = (
    PREDICTION_DIR / "xgboost_test_predictions.csv"
)

METRICS_PATH = (
    METRICS_DIR / "xgboost_test_metrics.csv"
)

LOCATION_METRICS_PATH = (
    METRICS_DIR / "xgboost_test_metrics_by_location.csv"
)


# ============================================================
# LOAD CONFIGURATION
# ============================================================

with open(CONFIG_PATH, "r", encoding="utf-8") as f:
    config = json.load(f)

FEATURES = config["preprocessing"]["input_features"]

TARGET = config["target_column"]

EXPECTED_HASH = config["dataset"]["sha256"]

MODEL_VERSION = config["model_version"]


# ============================================================
# VERIFY DATASET INTEGRITY
# ============================================================

actual_hash = hashlib.sha256(DATASET_PATH.read_bytes()).hexdigest()

if actual_hash != EXPECTED_HASH:
    raise ValueError(
        "Dataset SHA256 mismatch! "
        "The dataset is not identical to the M04 dataset."
    )

print("Dataset SHA256 verified.")


# ============================================================
# LOAD DATASET AND SELECT TEST SPLIT
# ============================================================

df = pd.read_parquet(DATASET_PATH)

test_df = df.loc[df["split"] == "test"].copy()

if test_df.empty:
    raise ValueError("Test split is empty.")

if test_df[FEATURES].isnull().any().any():
    raise ValueError("Test input features contain missing values.")

if test_df[TARGET].isnull().any():
    raise ValueError("Test target contains missing values.")

X_test = test_df[FEATURES]

y_true = test_df[TARGET].to_numpy(dtype=float)

print("Test samples:", len(test_df))
print("Input features:", len(FEATURES))


# ============================================================
# LOAD PACKAGED MODEL
# ============================================================

pipeline = joblib.load(MODEL_PATH)

print("Loaded model:", MODEL_VERSION)


# ============================================================
# TEST INFERENCE - ONE FINAL EVALUATION
# ============================================================

# Predict exactly once on the Test split.
raw_predictions = pipeline.predict(X_test)

if not np.isfinite(raw_predictions).all():
    raise ValueError("Model produced non-finite predictions.")

# Clip negative predictions to zero.
y_pred = np.clip(raw_predictions, 0.0, None)

# Persistence baseline:
# Use current PM2.5 to predict PM2.5 after 24 hours.
y_persistence = test_df["pm2_5"].to_numpy(dtype=float)

if not np.isfinite(y_persistence).all():
    raise ValueError("Persistence predictions contain non-finite values.")


# ============================================================
# METRIC FUNCTION
# ============================================================

def calculate_metrics(y_actual, y_prediction):
    return {
        "n_samples": len(y_actual),
        "mae": mean_absolute_error(y_actual, y_prediction),
        "rmse": np.sqrt(
            mean_squared_error(y_actual, y_prediction)
        ),
        "r2": r2_score(y_actual, y_prediction),
    }


# ============================================================
# OVERALL TEST METRICS
# ============================================================

model_metrics = calculate_metrics(y_true, y_pred)

persistence_metrics = calculate_metrics(
    y_true,
    y_persistence,
)

overall_rows = []

for model_name, metrics in [
    ("XGBoost Global Tuned", model_metrics),
    ("Persistence", persistence_metrics),
]:
    overall_rows.append({
        "model": model_name,
        "split": "test",
        "model_version": MODEL_VERSION,
        **metrics,
    })

overall_metrics_df = pd.DataFrame(overall_rows)


# ============================================================
# METRICS BY LOCATION
# ============================================================

location_rows = []

for location_id, group in test_df.groupby("location_id", sort=True):

    indices = group.index

    # Map original DataFrame indices to prediction positions.
    positions = test_df.index.get_indexer(indices)

    location_y_true = y_true[positions]
    location_y_pred = y_pred[positions]
    location_persistence = y_persistence[positions]

    for model_name, predictions in [
        ("XGBoost Global Tuned", location_y_pred),
        ("Persistence", location_persistence),
    ]:
        metrics = calculate_metrics(
            location_y_true,
            predictions,
        )

        location_rows.append({
            "location_id": location_id,
            "model": model_name,
            "split": "test",
            **metrics,
        })

location_metrics_df = pd.DataFrame(location_rows)


# ============================================================
# TEST PREDICTIONS
# ============================================================

prediction_df = pd.DataFrame({
    "timestamp_utc": test_df["timestamp_utc"].to_numpy(),
    "location_id": test_df["location_id"].to_numpy(),
    "y_true": y_true,
    "raw_prediction": raw_predictions,
    "xgboost_prediction": y_pred,
    "persistence_prediction": y_persistence,
})

prediction_df["model_version"] = MODEL_VERSION


# ============================================================
# SAVE OUTPUTS
# ============================================================

PREDICTION_DIR.mkdir(parents=True, exist_ok=True)
METRICS_DIR.mkdir(parents=True, exist_ok=True)

prediction_df.to_csv(
    PREDICTION_PATH,
    index=False,
)

overall_metrics_df.to_csv(
    METRICS_PATH,
    index=False,
)

location_metrics_df.to_csv(
    LOCATION_METRICS_PATH,
    index=False,
)


# ============================================================
# DISPLAY RESULTS
# ============================================================

print("\n========== OVERALL TEST METRICS ==========")

print(
    overall_metrics_df.to_string(
        index=False,
        float_format=lambda x: f"{x:.6f}",
    )
)

print("\n========== TEST METRICS BY LOCATION ==========")

print(
    location_metrics_df.to_string(
        index=False,
        float_format=lambda x: f"{x:.6f}",
    )
)

print("\n========== OUTPUT FILES ==========")

print("Predictions:", PREDICTION_PATH)
print("Overall metrics:", METRICS_PATH)
print("Location metrics:", LOCATION_METRICS_PATH)

print("\nTest evaluation completed successfully.")
