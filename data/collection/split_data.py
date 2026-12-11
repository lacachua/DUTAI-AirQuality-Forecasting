# data/collection/split_data.py
from pathlib import Path
import joblib
import pandas as pd

try:
    from data.collection.preprocessing import TARGET_COL, build_preprocessor
except ModuleNotFoundError:
    from preprocessing import TARGET_COL, build_preprocessor

BASE_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = BASE_DIR / "processed"
FINAL_DIR = BASE_DIR / "final"
FINAL_DIR.mkdir(parents=True, exist_ok=True)

SPLIT_RANGES = {
    "train": ("2022-11-01 00:00:00+00:00", "2025-04-30 21:00:00+00:00"),
    "val":   ("2025-05-01 00:00:00+00:00", "2025-10-31 21:00:00+00:00"),
    "test":  ("2025-11-01 00:00:00+00:00", "2026-10-31 21:00:00+00:00"),
}


def split_dataset(df: pd.DataFrame) -> pd.DataFrame:
    """Chia tập Train/Val/Test theo UTC và loại bỏ các mẫu có target t+24h vượt biên tập."""
    df = df.copy()
    df["timestamp_utc"] = pd.to_datetime(df["timestamp_utc"], utc=True)
    df["split"] = pd.NA

    for name, (start, end) in SPLIT_RANGES.items():
        mask = (df["timestamp_utc"] >= start) & (df["timestamp_utc"] <= end)
        df.loc[mask, "split"] = name

    df = df[df["split"].notna()].copy()
    target_time = df["timestamp_utc"] + pd.Timedelta(hours=24)

    valid_boundary = pd.Series(False, index=df.index)
    for name, (_, end) in SPLIT_RANGES.items():
        valid_boundary |= (df["split"] == name) & (target_time <= pd.Timestamp(end))

    df_clean = df[valid_boundary & df[TARGET_COL].notna()].copy()
    return df_clean.sort_values(["location_id", "timestamp_utc"]).reset_index(drop=True)


def fit_transform_features(df_split: pd.DataFrame):
    """Fit bộ tiền xử lý F2 duy nhất trên tập Train và transform cho Val/Test."""
    preprocessor = build_preprocessor(feature_set="F2", use_scaler=True)

    train_df = df_split[df_split["split"] == "train"]
    val_df = df_split[df_split["split"] == "val"]
    test_df = df_split[df_split["split"] == "test"]

    data_dict = {
        "X_train": preprocessor.fit_transform(train_df),
        "y_train": train_df[TARGET_COL].to_numpy(),
        "X_val":   preprocessor.transform(val_df),
        "y_val":   val_df[TARGET_COL].to_numpy(),
        "X_test":  preprocessor.transform(test_df),
        "y_test":  test_df[TARGET_COL].to_numpy(),
        "feature_names": list(preprocessor.get_feature_names_out()),
    }
    return preprocessor, data_dict


def main():
    df_24h = pd.read_parquet(PROCESSED_DIR / "dataset_24h.parquet")
    df_split = split_dataset(df_24h)
    df_split.to_parquet(FINAL_DIR / "dataset_24h_split.parquet", index=False)

    preprocessor, data_dict = fit_transform_features(df_split)
    joblib.dump(preprocessor, FINAL_DIR / "preprocessor_f2.joblib")
    joblib.dump(data_dict, FINAL_DIR / "prepared_f2.joblib")

    for name in ["train", "val", "test"]:
        sub = df_split[df_split["split"] == name]
        print(f"{name.upper():<5}: {len(sub):>6} dòng | {sub['timestamp_utc'].min()} -> {sub['timestamp_utc'].max()}")
    print(f"X_train: {data_dict['X_train'].shape} | X_val: {data_dict['X_val'].shape} | X_test: {data_dict['X_test'].shape}")


if __name__ == "__main__":
    main()