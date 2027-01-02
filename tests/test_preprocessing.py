"""Unit tests for shared preprocessing helpers in src/preprocessing.py."""

import numpy as np
import pandas as pd
import pytest

from src.preprocessing import (
    F1_CYC_COLS,
    F1_NUM_COLS,
    F2_CYC_COLS,
    F2_NUM_COLS,
    TARGET_COL,
    assert_validation_alignment,
    get_feature_columns,
    get_split_dataframes,
    prepare_features_and_target,
)


def _make_sample_split_df() -> pd.DataFrame:
    """Create a small synthetic split dataset with distinct train/val/test values."""
    rows = []
    specs = [
        ("train", "2024-01-01 00:00:00+00:00", "L01", 10.0),
        ("train", "2024-01-01 03:00:00+00:00", "L02", 20.0),
        ("train", "2024-01-01 06:00:00+00:00", "L03", 30.0),
        ("val", "2025-05-01 00:00:00+00:00", "L01", 100.0),
        ("val", "2025-05-01 03:00:00+00:00", "L04", 200.0),
        ("test", "2025-11-01 00:00:00+00:00", "L05", 500.0),
    ]
    for idx, (split_name, ts, loc_id, base_val) in enumerate(specs):
        row = {
            "timestamp_utc": pd.Timestamp(ts),
            "location_id": loc_id,
            TARGET_COL: base_val + 5.0,
            "split": split_name,
        }
        for offset, col in enumerate(F2_NUM_COLS):
            row[col] = base_val + offset
        for offset, col in enumerate(F2_CYC_COLS):
            row[col] = (-1.0) ** offset * 0.5 + idx * 0.01
        rows.append(row)
    return pd.DataFrame(rows)


def test_get_feature_columns_for_f1_and_f2() -> None:
    f1_cols = get_feature_columns("F1")
    f2_cols = get_feature_columns("F2")

    assert f1_cols == [*F1_NUM_COLS, *F1_CYC_COLS, "location_id"]
    assert len(f1_cols) == 13
    assert f2_cols == [*F2_NUM_COLS, *F2_CYC_COLS, "location_id"]
    assert len(f2_cols) == 19

    with pytest.raises(ValueError):
        get_feature_columns("F3")


def test_prepare_features_and_target_for_f1_includes_wind_direction() -> None:
    df = _make_sample_split_df()
    train_df, val_df, _ = get_split_dataframes(df)

    bundle = prepare_features_and_target(train_df, val_df, feature_set="F1", use_scaler=True)

    assert bundle["X_train"].shape == (3, 17)
    assert bundle["X_val"].shape == (2, 17)
    assert len(bundle["feature_names"]) == 17
    assert bundle["feature_names"][10:12] == F1_CYC_COLS
    assert np.allclose(bundle["X_train"][:, 10:12], train_df[F1_CYC_COLS].to_numpy())


def test_get_split_dataframes_separates_splits() -> None:
    df = _make_sample_split_df()
    train_df, val_df, test_df = get_split_dataframes(df)

    assert len(train_df) == 3
    assert len(val_df) == 2
    assert len(test_df) == 1
    assert set(train_df["split"]) == {"train"}
    assert set(val_df["split"]) == {"val"}
    assert set(test_df["split"]) == {"test"}


@pytest.mark.parametrize("use_scaler", [True, False])
def test_prepare_features_and_target_shapes_and_no_leakage(use_scaler: bool) -> None:
    df = _make_sample_split_df()
    train_df, val_df, test_df = get_split_dataframes(df)

    bundle = prepare_features_and_target(
        train_df,
        val_df,
        test_df,
        feature_set="F2",
        use_scaler=use_scaler,
    )

    assert bundle["X_train"].shape == (3, 23)
    assert bundle["X_val"].shape == (2, 23)
    assert bundle["X_test"].shape == (1, 23)
    assert np.allclose(bundle["y_train"], train_df[TARGET_COL].to_numpy())
    assert np.allclose(bundle["y_val"], val_df[TARGET_COL].to_numpy())
    assert np.allclose(bundle["y_test"], test_df[TARGET_COL].to_numpy())

    # Target and metadata must never appear in transformed features.
    feature_names = bundle["feature_names"]
    assert len(feature_names) == 23
    assert TARGET_COL not in feature_names
    assert "timestamp_utc" not in feature_names
    assert "split" not in feature_names

    # Cyclical features must remain unscaled in both modes.
    assert np.allclose(bundle["X_train"][:, 12:18], train_df[F2_CYC_COLS].to_numpy())
    if not use_scaler:
        assert np.allclose(bundle["X_train"][:, :12], train_df[F2_NUM_COLS].to_numpy())


def test_scaler_fits_exclusively_on_train() -> None:
    df = _make_sample_split_df()
    train_df, val_df, test_df = get_split_dataframes(df)

    bundle = prepare_features_and_target(
        train_df,
        val_df,
        test_df,
        feature_set="F2",
        use_scaler=True,
    )

    scaler = bundle["preprocessor"].named_transformers_["num"].named_steps["scl"]
    expected_train_means = train_df[F2_NUM_COLS].mean().to_numpy()
    full_means = df[F2_NUM_COLS].mean().to_numpy()

    assert np.allclose(scaler.mean_, expected_train_means)
    assert not np.allclose(scaler.mean_, full_means)
    # Scaled training numeric columns must have zero mean.
    assert np.allclose(bundle["X_train"][:, :12].mean(axis=0), 0.0)


def test_prepare_features_and_target_without_test_df() -> None:
    df = _make_sample_split_df()
    train_df, val_df, _ = get_split_dataframes(df)

    bundle = prepare_features_and_target(train_df, val_df, test_df=None, feature_set="F2", use_scaler=True)

    assert "X_test" not in bundle
    assert "y_test" not in bundle
    assert bundle["X_train"].shape == (3, 23)
    assert bundle["X_val"].shape == (2, 23)


def test_assert_validation_alignment_rejects_reordered_validation_samples() -> None:
    df = _make_sample_split_df()
    train_df, val_df, _ = get_split_dataframes(df)
    bundle_f1 = prepare_features_and_target(
        train_df, val_df, feature_set="F1", use_scaler=False
    )
    bundle_f2 = prepare_features_and_target(
        train_df, val_df, feature_set="F2", use_scaler=False
    )

    assert_validation_alignment(val_df, bundle_f1, bundle_f2)

    reordered_f2 = {**bundle_f2, "val_metadata": bundle_f2["val_metadata"].iloc[::-1]}
    with pytest.raises(ValueError, match="Validation"):
        assert_validation_alignment(val_df, bundle_f1, reordered_f2)
