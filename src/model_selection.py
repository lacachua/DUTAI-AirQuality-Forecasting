"""Shared deterministic model selection helpers for Task M04.

Implements the agreed Validation-only selection rule:
- Primary metric: unrounded MAE on Validation (lower is better).
- Must beat the Persistence baseline; otherwise Persistence is selected.
- Tie-breaking: lower RMSE, then higher R2, then deterministic name ordering.
- Strictly rejects Test split rows and non-finite metrics.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

REQUIRED_SELECTION_COLUMNS = (
    "model",
    "feature_set",
    "split",
    "mae",
    "rmse",
    "r2",
)


def clip_negative_predictions(y_pred) -> tuple[np.ndarray, int]:
    """Clip negative PM2.5 predictions to 0.0 and return (clipped_array, n_clipped)."""
    arr = np.asarray(y_pred, dtype=float)
    if arr.ndim != 1 or len(arr) == 0:
        raise ValueError("y_pred phải là mảng 1 chiều không rỗng.")
    if not np.all(np.isfinite(arr)):
        raise ValueError("y_pred chứa giá trị NaN hoặc Inf.")

    n_clipped = int((arr < 0.0).sum())
    if n_clipped == 0:
        return arr.copy(), 0
    return np.clip(arr, 0.0, None), n_clipped


def select_best_model(
    metrics_df: pd.DataFrame,
    baseline_model: str = "Persistence",
    selection_split: str = "val",
    mae_atol: float = 1e-12,
) -> dict[str, Any]:
    """Select the single final model strictly from Validation metrics.

    Rules:
    1. Reject empty input, missing required columns, non-finite metrics, or any
       row belonging to the ``test`` split (or any split other than
       ``selection_split``).
    2. Require exactly one ``baseline_model`` row on ``selection_split``.
    3. Compare unrounded MAE of all valid ML candidates against ``baseline_model``.
       If no ML candidate strictly improves MAE over ``baseline_model``, select
       ``baseline_model``.
    4. Otherwise select the ML candidate with lowest unrounded MAE; if multiple
       candidates are within ``mae_atol`` of the best MAE, tie-break by lowest
       RMSE, then highest R2, then deterministic ``(model, feature_set)`` order.
    """
    if selection_split.lower() == "test":
        raise ValueError("Không được phép sử dụng tập Test để lựa chọn mô hình.")
    if not isinstance(metrics_df, pd.DataFrame) or metrics_df.empty:
        raise ValueError("metrics_df phải là DataFrame không rỗng.")

    missing = [col for col in REQUIRED_SELECTION_COLUMNS if col not in metrics_df.columns]
    if missing:
        raise ValueError(f"metrics_df thiếu các cột bắt buộc: {missing}")

    df = metrics_df.copy()
    df["feature_set"] = df["feature_set"].fillna("None").astype(str)
    df["model"] = df["model"].astype(str)
    df["split"] = df["split"].astype(str).str.strip().str.lower()

    if (df["split"] == "test").any():
        raise ValueError("Phát hiện dòng từ tập Test trong metrics_df; từ chối lựa chọn mô hình.")
    if (df["split"] != selection_split.lower()).any():
        bad_splits = sorted(set(df["split"]) - {selection_split.lower()})
        raise ValueError(
            f"Chỉ chấp nhận split='{selection_split}' khi lựa chọn mô hình, nhận được {bad_splits}."
        )

    for metric_col in ("mae", "rmse", "r2"):
        vals = pd.to_numeric(df[metric_col], errors="coerce").to_numpy(dtype=float)
        if not np.all(np.isfinite(vals)):
            raise ValueError(f"Cột '{metric_col}' chứa giá trị NaN hoặc Inf.")
        df[metric_col] = vals

    if "n_samples" in df.columns:
        unique_counts = df["n_samples"].dropna().unique()
        if df["n_samples"].isna().any() or len(unique_counts) != 1 or int(unique_counts[0]) <= 0:
            raise ValueError("Tất cả ứng viên phải được đánh giá trên cùng số lượng mẫu n_samples > 0.")

    base_mask = df["model"] == baseline_model
    base_rows = df.loc[base_mask]
    if len(base_rows) != 1:
        raise ValueError(
            f"Cần đúng 1 dòng baseline '{baseline_model}' trên split='{selection_split}', nhận được {len(base_rows)}."
        )
    base_row = base_rows.iloc[0]
    base_mae = float(base_row["mae"])
    if base_mae <= 0.0:
        raise ValueError("MAE của baseline phải lớn hơn 0.")

    df["mae_improvement_vs_persistence_ug_m3"] = base_mae - df["mae"]
    df["mae_improvement_vs_persistence_pct"] = (base_mae - df["mae"]) / base_mae * 100.0

    # Rank all candidates deterministically using unrounded metrics with mae_atol tie grouping
    min_all_mae = float(df["mae"].min())
    ranked = df.copy()
    ranked["_is_tie_best"] = np.isclose(ranked["mae"], min_all_mae, rtol=0.0, atol=mae_atol)
    ranked = ranked.sort_values(
        by=["_is_tie_best", "mae", "rmse", "r2", "model", "feature_set"],
        ascending=[False, True, True, False, True, True],
        kind="mergesort",
    ).drop(columns=["_is_tie_best"]).reset_index(drop=True)
    ranked.insert(0, "rank_val_mae", np.arange(1, len(ranked) + 1))

    ml_df = df.loc[~base_mask].copy()
    if ml_df.empty:
        selected_row = base_row.to_dict()
        selected_row["mae_improvement_vs_persistence_ug_m3"] = 0.0
        selected_row["mae_improvement_vs_persistence_pct"] = 0.0
        return {
            "selected": selected_row,
            "selected_beats_persistence": False,
            "reason": "Không có ứng viên ML nào ngoài Persistence.",
            "ranked_table": ranked,
        }

    min_ml_mae = float(ml_df["mae"].min())
    # Must strictly improve MAE over Persistence
    if min_ml_mae >= base_mae - mae_atol:
        selected_row = base_row.to_dict()
        selected_row["mae_improvement_vs_persistence_ug_m3"] = 0.0
        selected_row["mae_improvement_vs_persistence_pct"] = 0.0
        return {
            "selected": selected_row,
            "selected_beats_persistence": False,
            "reason": (
                f"Không có mô hình ML nào cải thiện MAE so với {baseline_model} "
                f"(best ML MAE={min_ml_mae:.4f} >= {baseline_model} MAE={base_mae:.4f})."
            ),
            "ranked_table": ranked,
        }

    near_best = ml_df.loc[
        np.isclose(ml_df["mae"], min_ml_mae, rtol=0.0, atol=mae_atol)
    ].sort_values(
        by=["rmse", "r2", "mae", "model", "feature_set"],
        ascending=[True, False, True, True, True],
        kind="mergesort",
    )
    winner = near_best.iloc[0]
    imp_ug = base_mae - float(winner["mae"])
    imp_pct = imp_ug / base_mae * 100.0
    selected_dict = winner.to_dict()
    selected_dict["mae_improvement_vs_persistence_ug_m3"] = imp_ug
    selected_dict["mae_improvement_vs_persistence_pct"] = imp_pct

    return {
        "selected": selected_dict,
        "selected_beats_persistence": True,
        "reason": (
            f"Chọn {winner['model']} ({winner['feature_set']}) vì đạt Validation MAE thấp nhất "
            f"({float(winner['mae']):.4f} µg/m³), giảm {imp_ug:.4f} µg/m³ ({imp_pct:.2f}%) "
            f"so với {baseline_model} ({base_mae:.4f} µg/m³)."
        ),
        "ranked_table": ranked,
    }


__all__ = [
    "REQUIRED_SELECTION_COLUMNS",
    "clip_negative_predictions",
    "select_best_model",
]
