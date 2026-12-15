"""Shared preprocessing helpers reusing the team's data pipeline definitions."""

from pathlib import Path
from typing import Any

import pandas as pd

from configs.settings import DATASET_SPLIT_PATH
from data.collection.preprocessing import (
    CAT_COLS,
    F1_CYC_COLS,
    F1_NUM_COLS,
    F2_CYC_COLS,
    F2_NUM_COLS,
    TARGET_COL,
    build_preprocessor,
)
from data.collection.split_data import SPLIT_RANGES


def get_feature_columns(feature_set: str = "F2") -> list[str]:
    """Return raw input feature column names for F1 or F2 before encoding."""
    if feature_set == "F1":
        return [*F1_NUM_COLS, *F1_CYC_COLS, *CAT_COLS]
    if feature_set == "F2":
        return [*F2_NUM_COLS, *F2_CYC_COLS, *CAT_COLS]
    raise ValueError(f"feature_set không hợp lệ: {feature_set}. Chỉ nhận 'F1' hoặc 'F2'.")


def load_split_dataset(path: Path = DATASET_SPLIT_PATH) -> pd.DataFrame:
    """Load the pre-split final dataset with normalized UTC timestamps."""
    df = pd.read_parquet(path)
    df["timestamp_utc"] = pd.to_datetime(df["timestamp_utc"], utc=True)
    return df.sort_values(["location_id", "timestamp_utc"]).reset_index(drop=True)


def get_split_dataframes(
    df: pd.DataFrame | None = None,
    path: Path = DATASET_SPLIT_PATH,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split dataset into train, validation, and test DataFrames."""
    source_df = load_split_dataset(path) if df is None else df
    train_df = source_df[source_df["split"] == "train"].reset_index(drop=True)
    val_df = source_df[source_df["split"] == "val"].reset_index(drop=True)
    test_df = source_df[source_df["split"] == "test"].reset_index(drop=True)
    return train_df, val_df, test_df


def prepare_features_and_target(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame | None = None,
    feature_set: str = "F2",
    use_scaler: bool = True,
) -> dict[str, Any]:
    """Fit preprocessor exclusively on train_df and transform validation/test splits."""
    preprocessor = build_preprocessor(feature_set=feature_set, use_scaler=use_scaler)

    result: dict[str, Any] = {
        "preprocessor": preprocessor,
        "X_train": preprocessor.fit_transform(train_df),
        "y_train": train_df[TARGET_COL].to_numpy(),
        "X_val": preprocessor.transform(val_df),
        "y_val": val_df[TARGET_COL].to_numpy(),
        "feature_names": list(preprocessor.get_feature_names_out()),
    }
    if test_df is not None:
        result["X_test"] = preprocessor.transform(test_df)
        result["y_test"] = test_df[TARGET_COL].to_numpy()
    return result


__all__ = [
    "CAT_COLS",
    "F1_CYC_COLS",
    "F1_NUM_COLS",
    "F2_CYC_COLS",
    "F2_NUM_COLS",
    "SPLIT_RANGES",
    "TARGET_COL",
    "build_preprocessor",
    "get_feature_columns",
    "get_split_dataframes",
    "load_split_dataset",
    "prepare_features_and_target",
]
