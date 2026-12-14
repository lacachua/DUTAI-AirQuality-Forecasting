"""Shared feature engineering helpers reusing the data pipeline implementation."""

from pathlib import Path

import pandas as pd

from configs.settings import RAW_PARQUET_DIR
from data.collection.config import LOCATIONS
from data.collection.feature_engineer import (
    BASE_COLS,
    FEATURE_COLS,
    TARGET_COL,
    build_features,
)


def load_raw_city_data(raw_parquet_dir: Path = RAW_PARQUET_DIR) -> pd.DataFrame:
    """Load and concatenate the 5 raw 3-hour Parquet city datasets."""
    frames = [
        pd.read_parquet(raw_parquet_dir / f"{loc_id}_{info['name']}.parquet")
        for loc_id, info in LOCATIONS.items()
    ]
    df = pd.concat(frames, ignore_index=True)
    df["timestamp_utc"] = pd.to_datetime(df["timestamp_utc"], utc=True)
    return df.sort_values(["location_id", "timestamp_utc"]).reset_index(drop=True)


__all__ = [
    "BASE_COLS",
    "FEATURE_COLS",
    "LOCATIONS",
    "TARGET_COL",
    "build_features",
    "load_raw_city_data",
]
