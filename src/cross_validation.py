"""Shared expanding-window time-based cross-validation utilities.

Provides leak-free temporal CV folds with forecast-horizon purging so Ridge,
Random Forest, and XGBoost (Global, Delta, PerCity) evaluate on identical
chronological folds using Train data exclusively.
"""

from __future__ import annotations

from datetime import timedelta
from pathlib import Path

import numpy as np
import pandas as pd

DEFAULT_N_SPLITS = 3
DEFAULT_HORIZON_HOURS = 24
TIMESTAMP_COL = "timestamp_utc"
LOCATION_COL = "location_id"

FOLD_SUMMARY_TIMESTAMP_COLS = (
    "train_start",
    "train_end",
    "train_cutoff",
    "train_max_target_time",
    "val_start",
    "val_end",
)


def _validate_and_extract_timestamps(
    df: pd.DataFrame,
    timestamp_col: str = TIMESTAMP_COL,
    require_train_split: bool = True,
) -> pd.Series:
    """Validate DataFrame inputs and return normalized UTC timestamp Series."""
    if not isinstance(df, pd.DataFrame) or df.empty:
        raise ValueError("train_df phải là DataFrame không rỗng.")
    if timestamp_col not in df.columns:
        raise ValueError(f"Thiếu cột timestamp bắt buộc: '{timestamp_col}'.")
    if require_train_split and "split" in df.columns:
        splits = set(df["split"].dropna().unique())
        if splits != {"train"} or df["split"].isna().any():
            raise ValueError(
                f"Cross-validation chỉ được phép dùng dữ liệu Train, nhận được split={sorted(splits)}."
            )

    timestamps = pd.to_datetime(df[timestamp_col], utc=True)
    if timestamps.isna().any():
        raise ValueError(f"Cột '{timestamp_col}' chứa giá trị thiếu hoặc không hợp lệ.")
    return timestamps


def build_expanding_folds(
    train_df: pd.DataFrame,
    n_splits: int = DEFAULT_N_SPLITS,
    horizon_hours: int = DEFAULT_HORIZON_HOURS,
    timestamp_col: str = TIMESTAMP_COL,
    location_col: str = LOCATION_COL,
) -> list[tuple[np.ndarray, np.ndarray]]:
    """Build expanding-window chronological CV folds with target-horizon purge.

    Unique UTC timestamps are partitioned into ``n_splits + 1`` consecutive
    blocks without shuffling. Fold ``k`` (1-indexed) trains on blocks ``1..k``
    and evaluates on block ``k + 1``. Every city at the same timestamp is
    assigned to the same block. Any training sample whose target timestamp
    ``timestamp_utc + horizon_hours`` exceeds the fold training cutoff is
    purged, guaranteeing ``max(train_timestamp + horizon_hours) < val_start``.

    Returns positional indices aligned to ``train_df`` regardless of row order
    or pandas Index labels.
    """
    if not isinstance(n_splits, int) or isinstance(n_splits, bool) or n_splits < 1:
        raise ValueError("n_splits phải là số nguyên dương (>= 1).")
    if (
        isinstance(horizon_hours, bool)
        or not isinstance(horizon_hours, (int, float))
        or not np.isfinite(horizon_hours)
        or horizon_hours < 0
    ):
        raise ValueError("horizon_hours phải là số hữu hạn không âm.")

    timestamps = _validate_and_extract_timestamps(
        train_df, timestamp_col=timestamp_col, require_train_split=True
    )
    unique_times = np.sort(timestamps.unique())
    n_blocks = n_splits + 1
    if len(unique_times) < n_blocks:
        raise ValueError(
            f"Không đủ mốc thời gian duy nhất ({len(unique_times)}) "
            f"để chia thành {n_blocks} khối cho {n_splits} expanding folds."
        )

    time_blocks = np.array_split(unique_times, n_blocks)
    if any(len(block) == 0 for block in time_blocks):
        raise ValueError("Có khối thời gian bị rỗng khi tạo expanding folds.")

    horizon_delta = timedelta(hours=horizon_hours)
    folds: list[tuple[np.ndarray, np.ndarray]] = []
    seen_val_indices: set[int] = set()
    prev_train_set: set[int] = set()

    for fold_idx in range(n_splits):
        train_times = np.concatenate(time_blocks[: fold_idx + 1])
        val_times = time_blocks[fold_idx + 1]

        train_cutoff = pd.Timestamp(train_times[-1])
        val_start = pd.Timestamp(val_times[0])
        if not train_cutoff < val_start:
            raise ValueError(
                f"Fold {fold_idx + 1}: mốc kết thúc Train ({train_cutoff}) "
                f"phải nhỏ hơn mốc bắt đầu Validation ({val_start})."
            )

        candidate_train_mask = timestamps.isin(train_times)
        purged_train_mask = candidate_train_mask & (
            (timestamps + horizon_delta) <= train_cutoff
        )
        val_mask = timestamps.isin(val_times)

        train_idx = np.flatnonzero(purged_train_mask.to_numpy())
        val_idx = np.flatnonzero(val_mask.to_numpy())

        if len(train_idx) == 0 or len(val_idx) == 0:
            raise ValueError(
                f"Fold {fold_idx + 1} bị rỗng sau khi purge {horizon_hours}h "
                f"(train={len(train_idx)}, val={len(val_idx)})."
            )

        train_max_target = timestamps.iloc[train_idx].max() + horizon_delta
        if not train_max_target < val_start:
            raise ValueError(
                f"Fold {fold_idx + 1}: max(train_timestamp + {horizon_hours}h) "
                f"({train_max_target}) phải nhỏ hơn val_start ({val_start})."
            )

        train_set = set(train_idx.tolist())
        val_set = set(val_idx.tolist())
        if not train_set.isdisjoint(val_set):
            raise ValueError(f"Fold {fold_idx + 1}: chồng lấp chỉ số giữa Train và Validation.")
        if not seen_val_indices.isdisjoint(val_set):
            raise ValueError(f"Fold {fold_idx + 1}: chồng lấp khối Validation giữa các fold.")
        if not prev_train_set.issubset(train_set):
            raise ValueError(f"Fold {fold_idx + 1}: tập Train không mở rộng đúng thứ tự.")

        seen_val_indices.update(val_set)
        prev_train_set = train_set
        folds.append((train_idx, val_idx))

    return folds


def summarize_expanding_folds(
    train_df: pd.DataFrame,
    folds: list[tuple[np.ndarray, np.ndarray]] | None = None,
    n_splits: int = DEFAULT_N_SPLITS,
    horizon_hours: int = DEFAULT_HORIZON_HOURS,
    timestamp_col: str = TIMESTAMP_COL,
    location_col: str = LOCATION_COL,
) -> pd.DataFrame:
    """Summarize chronological boundaries, sample counts, purge counts, and cities."""
    timestamps = _validate_and_extract_timestamps(
        train_df, timestamp_col=timestamp_col, require_train_split=True
    )
    if folds is None:
        folds = build_expanding_folds(
            train_df,
            n_splits=n_splits,
            horizon_hours=horizon_hours,
            timestamp_col=timestamp_col,
            location_col=location_col,
        )

    horizon_delta = timedelta(hours=horizon_hours)
    has_location = location_col in train_df.columns
    rows = []

    for fold_num, (train_idx, val_idx) in enumerate(folds, start=1):
        train_ts = timestamps.iloc[train_idx]
        val_ts = timestamps.iloc[val_idx]
        val_start = val_ts.min()
        val_end = val_ts.max()

        candidate_mask = timestamps < val_start
        train_cutoff = timestamps[candidate_mask].max()
        n_train_before_purge = int(candidate_mask.sum())
        n_train = int(len(train_idx))
        n_purged = n_train_before_purge - n_train

        n_cities_train = (
            int(train_df.iloc[train_idx][location_col].nunique())
            if has_location
            else 0
        )
        n_cities_val = (
            int(train_df.iloc[val_idx][location_col].nunique())
            if has_location
            else 0
        )

        rows.append(
            {
                "fold": fold_num,
                "train_start": train_ts.min(),
                "train_end": train_ts.max(),
                "train_cutoff": train_cutoff,
                "train_max_target_time": train_ts.max() + horizon_delta,
                "val_start": val_start,
                "val_end": val_end,
                "n_train_before_purge": n_train_before_purge,
                "n_train": n_train,
                "n_purged": n_purged,
                "n_val": int(len(val_idx)),
                "n_cities_train": n_cities_train,
                "n_cities_val": n_cities_val,
            }
        )

    return pd.DataFrame(rows)


def save_fold_summary_csv(summary_df: pd.DataFrame, path: Path) -> Path:
    """Save fold summary DataFrame to CSV with ISO-8601 UTC timestamps."""
    out = summary_df.copy()
    for col in FOLD_SUMMARY_TIMESTAMP_COLS:
        if col in out.columns:
            out[col] = pd.to_datetime(out[col], utc=True).dt.strftime(
                "%Y-%m-%dT%H:%M:%SZ"
            )
    path.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(path, index=False, lineterminator="\n")
    return path


def filter_folds_by_location(
    train_df: pd.DataFrame,
    folds: list[tuple[np.ndarray, np.ndarray]],
    location_id: str,
    location_col: str = LOCATION_COL,
) -> list[tuple[np.ndarray, np.ndarray]]:
    """Filter shared expanding-window folds to a single city's rows."""
    if location_col not in train_df.columns:
        raise ValueError(f"Thiếu cột location bắt buộc: '{location_col}'.")

    locations = train_df[location_col].to_numpy()
    city_folds: list[tuple[np.ndarray, np.ndarray]] = []
    for fold_num, (train_idx, val_idx) in enumerate(folds, start=1):
        city_train_idx = train_idx[locations[train_idx] == location_id]
        city_val_idx = val_idx[locations[val_idx] == location_id]
        if len(city_train_idx) == 0 or len(city_val_idx) == 0:
            raise ValueError(
                f"Thành phố '{location_id}' bị rỗng ở fold {fold_num} "
                f"(train={len(city_train_idx)}, val={len(city_val_idx)})."
            )
        city_folds.append((city_train_idx, city_val_idx))
    return city_folds


def build_inner_temporal_split(
    fold_train_df: pd.DataFrame,
    val_fraction: float = 0.15,
    horizon_hours: int = DEFAULT_HORIZON_HOURS,
    timestamp_col: str = TIMESTAMP_COL,
) -> tuple[np.ndarray, np.ndarray]:
    """Create a leak-free inner chronological split inside a fold's train data.

    Reserves the final ``val_fraction`` of unique UTC timestamps as an internal
    early-stopping evaluation block and purges ``horizon_hours`` at the inner
    boundary so ``max(inner_train_timestamp + horizon_hours) < inner_val_start``.
    """
    if not (0.0 < val_fraction < 1.0):
        raise ValueError("val_fraction phải nằm trong khoảng (0, 1).")
    if (
        isinstance(horizon_hours, bool)
        or not isinstance(horizon_hours, (int, float))
        or not np.isfinite(horizon_hours)
        or horizon_hours < 0
    ):
        raise ValueError("horizon_hours phải là số hữu hạn không âm.")

    timestamps = _validate_and_extract_timestamps(
        fold_train_df, timestamp_col=timestamp_col, require_train_split=True
    )
    unique_times = np.sort(timestamps.unique())
    if len(unique_times) < 2:
        raise ValueError("Không đủ mốc thời gian để tạo inner temporal split.")

    n_val_times = max(1, int(round(len(unique_times) * val_fraction)))
    if n_val_times >= len(unique_times):
        raise ValueError("val_fraction quá lớn so với số mốc thời gian hiện có.")

    inner_train_times = unique_times[:-n_val_times]
    inner_val_times = unique_times[-n_val_times:]

    inner_train_cutoff = pd.Timestamp(inner_train_times[-1])
    inner_val_start = pd.Timestamp(inner_val_times[0])
    horizon_delta = timedelta(hours=horizon_hours)

    inner_train_mask = timestamps.isin(inner_train_times) & (
        (timestamps + horizon_delta) <= inner_train_cutoff
    )
    inner_val_mask = timestamps.isin(inner_val_times)

    inner_train_idx = np.flatnonzero(inner_train_mask.to_numpy())
    inner_val_idx = np.flatnonzero(inner_val_mask.to_numpy())

    if len(inner_train_idx) == 0 or len(inner_val_idx) == 0:
        raise ValueError(
            "Inner temporal split bị rỗng sau khi purge "
            f"{horizon_hours}h (inner_train={len(inner_train_idx)}, inner_val={len(inner_val_idx)})."
        )

    inner_max_target = timestamps.iloc[inner_train_idx].max() + horizon_delta
    if not inner_max_target < inner_val_start:
        raise ValueError(
            "Inner temporal split vi phạm điều kiện purge horizon."
        )

    return inner_train_idx, inner_val_idx


__all__ = [
    "DEFAULT_HORIZON_HOURS",
    "DEFAULT_N_SPLITS",
    "FOLD_SUMMARY_TIMESTAMP_COLS",
    "LOCATION_COL",
    "TIMESTAMP_COL",
    "build_expanding_folds",
    "build_inner_temporal_split",
    "filter_folds_by_location",
    "save_fold_summary_csv",
    "summarize_expanding_folds",
]
