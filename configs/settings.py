"""Central project paths and environment-backed application settings."""

import os
from pathlib import Path

from dotenv import load_dotenv


PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

DATA_DIR = PROJECT_ROOT / "data"
RAW_DATA_DIR = DATA_DIR / "raw"
PROCESSED_DATA_DIR = DATA_DIR / "processed"
COLLECTION_DIR = DATA_DIR / "collection"

MODEL_DIR = PROJECT_ROOT / "backend" / "model"
MODEL_PATH = MODEL_DIR / "best_model.joblib"

FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")

