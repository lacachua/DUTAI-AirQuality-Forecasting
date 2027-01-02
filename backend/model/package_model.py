
import json
import platform
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
import xgboost

from sklearn.pipeline import Pipeline


# ============================================================
# PATHS
# ============================================================

ROOT_DIR = Path(__file__).resolve().parents[2]

CONFIG_PATH = ROOT_DIR / "reports/modeling/selected_model_config.json"

MODEL_PATH = ROOT_DIR / "backend/model/xgboost/xgboost_f2_tuned.joblib"

PREPROCESSOR_PATH = (
    ROOT_DIR / "backend/model/xgboost/xgboost_f2_preprocessor.joblib"
)

OUTPUT_DIR = ROOT_DIR / "backend/model"

OUTPUT_MODEL_PATH = OUTPUT_DIR / "best_model.joblib"

OUTPUT_METADATA_PATH = OUTPUT_DIR / "metadata.json"


# ============================================================
# LOAD M04 CONFIGURATION AND ARTIFACTS
# ============================================================

with open(CONFIG_PATH, "r", encoding="utf-8") as f:
    config = json.load(f)

model = joblib.load(MODEL_PATH)
preprocessor = joblib.load(PREPROCESSOR_PATH)

features = config["preprocessing"]["input_features"]


# ============================================================
# VERIFY ARTIFACTS
# ============================================================

assert model.n_features_in_ == 23

assert len(features) == 19

assert preprocessor.n_features_in_ == 22

assert config["model_version"] == "m04-xgb-global-f2-v1"


# ============================================================
# BUILD PIPELINE
# ============================================================

pipeline = Pipeline(
    steps=[
        ("preprocessor", preprocessor),
        ("model", model),
    ]
)


# ============================================================
# SAVE PIPELINE
# ============================================================

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

joblib.dump(pipeline, OUTPUT_MODEL_PATH)


# ============================================================
# SAVE METADATA
# ============================================================

metadata = {
    "model_name": config["model"],
    "model_version": config["model_version"],
    "estimator_class": config["estimator_class"],
    "feature_set": config["feature_set"],
    "target_column": config["target_column"],
    "prediction_horizon_hours": config["prediction_horizon_hours"],

    "input_features": features,

    "n_input_features": len(features),

    "n_encoded_features": config["preprocessing"]["n_encoded_features"],

    "postprocessing": config["postprocessing"],

    "hyperparameters": config["hyperparameters"],

    "dataset": config["dataset"],

    "environment": {
        "python": platform.python_version(),
        "scikit_learn": sklearn.__version__,
        "xgboost": xgboost.__version__,
        "pandas": pd.__version__,
        "numpy": np.__version__,
        "joblib": joblib.__version__,
    },

    "artifact": "backend/model/best_model.joblib",
}


with open(OUTPUT_METADATA_PATH, "w", encoding="utf-8") as f:
    json.dump(metadata, f, indent=2, ensure_ascii=False)


# ============================================================
# SUMMARY
# ============================================================

print("Model packaging completed successfully!")

print("Pipeline:", OUTPUT_MODEL_PATH)
print("Metadata:", OUTPUT_METADATA_PATH)

print("Input features:", len(features))
print("Encoded features:", model.n_features_in_)

print("Model version:", config["model_version"])
