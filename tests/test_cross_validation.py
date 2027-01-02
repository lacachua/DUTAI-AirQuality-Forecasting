"""Unit tests for shared expanding-window cross-validation in src/cross_validation.py."""

from datetime import timedelta
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from src.cross_validation import (
    build_expanding_folds,
    build_inner_temporal_split,
    filter_folds_by_location,
    save_fold_summary_csv,
    summarize_expanding_folds,
)


def _make_synthetic_train_df(
    n_timestamps: int = 80,
    cities: tuple[str, ...] = ("L01", "L02", "L03"),
    freq: str = "3h",
    tz: str | None = "UTC",
    include_split: bool = True,
) -> pd.DataFrame:
    timestamps = pd.date_range("2024-01-01 00:00:00", periods=n_timestamps, freq=freq, tz=tz)
    rows = []
    for loc_idx, loc_id in enumerate(cities):
        for ts_idx, ts in enumerate(timestamps):
            row = {
                "location_id": loc_id,
                "timestamp_utc": ts,
                "pm2_5": float(10 + loc_idx * 5 + ts_idx * 0.1),
                "pm25_t_plus24": float(12 + loc_idx * 5 + ts_idx * 0.1),
            }
            if include_split:
                row["split"] = "train"
            rows.append(row)
    return pd.DataFrame(rows)


def test_expanding_folds_order_no_overlap_and_purge_boundary() -> None:
    df = _make_synthetic_train_df(n_timestamps=80, cities=("L01", "L02", "L03", "L04", "L05"))
    folds = build_expanding_folds(df, n_splits=3, horizon_hours=24)

    assert len(folds) == 3

    timestamps = pd.to_datetime(df["timestamp_utc"], utc=True)
    prev_train_set: set[int] = set()
    prev_val_end = None
    all_val_indices: set[int] = set()

    for fold_idx, (train_idx, val_idx) in enumerate(folds):
        assert len(train_idx) > 0
        assert len(val_idx) > 0

        train_set = set(train_idx.tolist())
        val_set = set(val_idx.tolist())
        assert train_set.isdisjoint(val_set)
        assert prev_train_set.issubset(train_set)
        assert len(train_set) > len(prev_train_set)
        assert all_val_indices.isdisjoint(val_set)

        train_ts = timestamps.iloc[train_idx]
        val_ts = timestamps.iloc[val_idx]

        # No timestamp overlap between train and evaluation in the same fold
        assert set(train_ts.unique()).isdisjoint(set(val_ts.unique()))

        # Purge invariant: max(train_timestamp + 24h) < val_start
        val_start = val_ts.min()
        assert (train_ts.max() + timedelta(hours=24)) < val_start

        if prev_val_end is not None:
            assert prev_val_end < val_start
        prev_val_end = val_ts.max()
        prev_train_set = train_set
        all_val_indices.update(val_set)


def test_all_cities_at_same_timestamp_assigned_to_same_block() -> None:
    cities = ("L01", "L02", "L03", "L04", "L05")
    df = _make_synthetic_train_df(n_timestamps=80, cities=cities)
    folds = build_expanding_folds(df, n_splits=3, horizon_hours=24)

    for train_idx, val_idx in folds:
        for idx in (train_idx, val_idx):
            counts_per_ts = df.iloc[idx].groupby("timestamp_utc")["location_id"].nunique()
            assert (counts_per_ts == len(cities)).all()


def test_only_train_split_is_allowed() -> None:
    df = _make_synthetic_train_df(n_timestamps=60)
    df_with_val = df.copy()
    df_with_val.loc[df_with_val.index[-5:], "split"] = "val"
    with pytest.raises(ValueError, match="Train"):
        build_expanding_folds(df_with_val)

    df_with_test = df.copy()
    df_with_test.loc[df_with_test.index[-5:], "split"] = "test"
    with pytest.raises(ValueError, match="Train"):
        build_expanding_folds(df_with_test)


def test_row_order_and_index_invariance() -> None:
    df_by_loc = _make_synthetic_train_df(n_timestamps=80, cities=("L01", "L02", "L03"))
    df_by_ts = df_by_loc.sort_values(["timestamp_utc", "location_id"]).reset_index(drop=True)
    df_shuffled = df_by_loc.sample(frac=1.0, random_state=123)  # preserves non-contiguous Index

    folds_loc = build_expanding_folds(df_by_loc, n_splits=3, horizon_hours=24)
    folds_ts = build_expanding_folds(df_by_ts, n_splits=3, horizon_hours=24)
    folds_shuf = build_expanding_folds(df_shuffled, n_splits=3, horizon_hours=24)

    for f_loc, f_ts, f_shuf in zip(folds_loc, folds_ts, folds_shuf):
        for pos in (0, 1):
            keys_loc = set(
                zip(
                    df_by_loc.iloc[f_loc[pos]]["location_id"],
                    df_by_loc.iloc[f_loc[pos]]["timestamp_utc"],
                )
            )
            keys_ts = set(
                zip(
                    df_by_ts.iloc[f_ts[pos]]["location_id"],
                    df_by_ts.iloc[f_ts[pos]]["timestamp_utc"],
                )
            )
            keys_shuf = set(
                zip(
                    df_shuffled.iloc[f_shuf[pos]]["location_id"],
                    df_shuffled.iloc[f_shuf[pos]]["timestamp_utc"],
                )
            )
            assert keys_loc == keys_ts == keys_shuf


def test_utc_normalization_from_naive_and_offset_timestamps() -> None:
    df_naive = _make_synthetic_train_df(n_timestamps=80, tz=None)
    df_offset = df_naive.copy()
    df_offset["timestamp_utc"] = (
        pd.to_datetime(df_offset["timestamp_utc"], utc=True).dt.tz_convert("Asia/Ho_Chi_Minh")
    )

    folds_naive = build_expanding_folds(df_naive, n_splits=3, horizon_hours=24)
    folds_offset = build_expanding_folds(df_offset, n_splits=3, horizon_hours=24)

    for (tr_a, va_a), (tr_b, va_b) in zip(folds_naive, folds_offset):
        assert np.array_equal(tr_a, tr_b)
        assert np.array_equal(va_a, va_b)


def test_edge_cases_empty_and_insufficient_timestamps() -> None:
    empty_df = pd.DataFrame(columns=["location_id", "timestamp_utc", "split"])
    with pytest.raises(ValueError):
        build_expanding_folds(empty_df)

    tiny_df = _make_synthetic_train_df(n_timestamps=3)
    with pytest.raises(ValueError):
        build_expanding_folds(tiny_df, n_splits=3, horizon_hours=24)

    # Enough blocks (4 timestamps) but horizon=24h purges all train samples in Fold 1
    too_short_for_purge = _make_synthetic_train_df(n_timestamps=12, freq="3h")
    with pytest.raises(ValueError, match="rỗng"):
        build_expanding_folds(too_short_for_purge, n_splits=3, horizon_hours=24)

    valid_df = _make_synthetic_train_df(n_timestamps=80)
    with pytest.raises(ValueError):
        build_expanding_folds(valid_df, n_splits=0)
    with pytest.raises(ValueError):
        build_expanding_folds(valid_df, horizon_hours=-1)


def test_summarize_and_save_fold_summary_csv(tmp_path: Path) -> None:
    df = _make_synthetic_train_df(n_timestamps=80, cities=("L01", "L02", "L03"))
    folds = build_expanding_folds(df, n_splits=3, horizon_hours=24)
    summary = summarize_expanding_folds(df, folds=folds, horizon_hours=24)

    assert len(summary) == 3
    assert list(summary["fold"]) == [1, 2, 3]
    # 80 timestamps -> 20 per block, 3h freq -> 8 timestamps (24h) purged per fold * 3 cities = 24
    assert (summary["n_purged"] == 24).all()
    assert (summary["n_val"] == 60).all()
    assert (summary["n_cities_train"] == 3).all()
    assert (summary["n_cities_val"] == 3).all()
    assert (summary["train_max_target_time"] < summary["val_start"]).all()

    out_path = save_fold_summary_csv(summary, tmp_path / "cv_fold_summary.csv")
    loaded = pd.read_csv(out_path)
    assert len(loaded) == 3
    assert loaded["val_start"].iloc[0].endswith("Z")


def test_filter_folds_by_location_and_inner_temporal_split() -> None:
    df = _make_synthetic_train_df(n_timestamps=120, cities=("L01", "L02", "L03"))
    folds = build_expanding_folds(df, n_splits=3, horizon_hours=24)

    l01_folds = filter_folds_by_location(df, folds, "L01")
    assert len(l01_folds) == 3
    for (tr_all, va_all), (tr_city, va_city) in zip(folds, l01_folds):
        assert (df.iloc[tr_city]["location_id"] == "L01").all()
        assert (df.iloc[va_city]["location_id"] == "L01").all()
        assert set(tr_city).issubset(set(tr_all))
        assert set(va_city).issubset(set(va_all))

    # Inner temporal split on Fold 1's training DataFrame
    fold1_train_df = df.iloc[folds[0][0]]
    inner_tr, inner_va = build_inner_temporal_split(
        fold1_train_df, val_fraction=0.15, horizon_hours=24
    )
    assert len(inner_tr) > 0 and len(inner_va) > 0
    assert set(inner_tr.tolist()).isdisjoint(set(inner_va.tolist()))
    inner_ts = pd.to_datetime(fold1_train_df["timestamp_utc"], utc=True)
    assert (inner_ts.iloc[inner_tr].max() + timedelta(hours=24)) < inner_ts.iloc[inner_va].min()


def test_parameter_validation_and_zero_horizon_edge_cases() -> None:
    df = _make_synthetic_train_df(n_timestamps=40, cities=("L01", "L02"))

    # horizon_hours=0 is valid and purges zero rows while preserving strict separation
    folds_zero = build_expanding_folds(df, n_splits=1, horizon_hours=0)
    assert len(folds_zero) == 1
    summary_zero = summarize_expanding_folds(df, folds=folds_zero, horizon_hours=0)
    assert int(summary_zero["n_purged"].iloc[0]) == 0
    assert (summary_zero["train_end"] < summary_zero["val_start"]).all()

    # Reject bool/NaN horizon_hours, invalid val_fraction, NaT timestamps, unknown city
    with pytest.raises(ValueError):
        build_expanding_folds(df, horizon_hours=True)  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        build_expanding_folds(df, horizon_hours=float("nan"))  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        build_inner_temporal_split(df, val_fraction=0.0)
    with pytest.raises(ValueError):
        build_inner_temporal_split(df, val_fraction=1.0)
    with pytest.raises(ValueError):
        filter_folds_by_location(df, folds_zero, "L99")

    bad_ts_df = df.copy()
    bad_ts_df.loc[bad_ts_df.index[0], "timestamp_utc"] = pd.NaT
    with pytest.raises(ValueError):
        build_expanding_folds(bad_ts_df)

