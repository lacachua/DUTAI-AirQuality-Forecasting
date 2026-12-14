"""Central project paths and environment-backed application settings."""

import os
from pathlib import Path

from dotenv import load_dotenv


PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

DATA_DIR = PROJECT_ROOT / "data"
RAW_DATA_DIR = DATA_DIR / "raw"
RAW_PARQUET_DIR = RAW_DATA_DIR / "parquet_format"
PROCESSED_DATA_DIR = DATA_DIR / "processed"
FINAL_DATA_DIR = DATA_DIR / "final"
COLLECTION_DIR = DATA_DIR / "collection"
DATA_REPORTS_DIR = DATA_DIR / "reports"

DATASET_SPLIT_PATH = FINAL_DATA_DIR / "dataset_24h_split.parquet"
PREPROCESSOR_F2_PATH = FINAL_DATA_DIR / "preprocessor_f2.joblib"
PREPARED_F2_PATH = FINAL_DATA_DIR / "prepared_f2.joblib"
SELECTED_FEATURE_CONFIG_PATH = FINAL_DATA_DIR / "selected_feature_config.joblib"
FEATURE_SELECTION_REPORT_PATH = DATA_REPORTS_DIR / "03_feature_selection_val.csv"

MODEL_DIR = PROJECT_ROOT / "backend" / "model"
MODEL_PATH = MODEL_DIR / "best_model.joblib"

FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")

