"""Unit tests for Task M04 model selection logic in src/model_selection.py."""

import numpy as np
import pandas as pd
import pytest

from src.model_selection import clip_negative_predictions, select_best_model


def _make_metrics_df(rows: list[dict]) -> pd.DataFrame:
    return pd.DataFrame(rows)


def test_select_best_model_picks_lowest_unrounded_val_mae() -> None:
    df = _make_metrics_df(
        [
            {"model": "Persistence", "feature_set": "None", "split": "val", "n_samples": 7320, "mae": 7.7912, "rmse": 14.1148, "r2": 0.5083},
            {"model": "Random Forest Tuned", "feature_set": "F2", "split": "val", "n_samples": 7320, "mae": 6.9348, "rmse": 12.2767, "r2": 0.6280},
            {"model": "XGBoost Delta", "feature_set": "F2", "split": "val", "n_samples": 7320, "mae": 6.8629, "rmse": 12.3606, "r2": 0.6229},
            {"model": "XGBoost Global Tuned", "feature_set": "F2", "split": "val", "n_samples": 7320, "mae": 6.8128, "rmse": 12.8463, "r2": 0.5927},
        ]
    )
    res = select_best_model(df)

    assert res["selected_beats_persistence"] is True
    assert res["selected"]["model"] == "XGBoost Global Tuned"
    assert res["selected"]["feature_set"] == "F2"
    assert res["selected"]["mae"] == pytest.approx(6.8128)
    assert res["selected"]["mae_improvement_vs_persistence_pct"] == pytest.approx(
        (7.7912 - 6.8128) / 7.7912 * 100.0
    )
    assert res["ranked_table"].iloc[0]["model"] == "XGBoost Global Tuned"


def test_select_best_model_falls_back_to_persistence_when_no_ml_improves() -> None:
    df = _make_metrics_df(
        [
            {"model": "Persistence", "feature_set": "None", "split": "val", "n_samples": 100, "mae": 5.0, "rmse": 8.0, "r2": 0.60},
            {"model": "Ridge Tuned", "feature_set": "F2", "split": "val", "n_samples": 100, "mae": 5.0, "rmse": 7.5, "r2": 0.65},
            {"model": "XGBoost Tuned", "feature_set": "F2", "split": "val", "n_samples": 100, "mae": 5.2, "rmse": 7.4, "r2": 0.66},
        ]
    )
    res = select_best_model(df)

    assert res["selected_beats_persistence"] is False
    assert res["selected"]["model"] == "Persistence"
    assert res["selected"]["mae_improvement_vs_persistence_ug_m3"] == 0.0


def test_select_best_model_tie_breaks_by_rmse_then_r2() -> None:
    # Tie on MAE -> lower RMSE wins
    df_rmse_tie = _make_metrics_df(
        [
            {"model": "Persistence", "feature_set": "None", "split": "val", "n_samples": 100, "mae": 8.0, "rmse": 14.0, "r2": 0.50},
            {"model": "ModelA", "feature_set": "F2", "split": "val", "n_samples": 100, "mae": 6.5, "rmse": 12.5, "r2": 0.61},
            {"model": "ModelB", "feature_set": "F2", "split": "val", "n_samples": 100, "mae": 6.5, "rmse": 12.1, "r2": 0.60},
        ]
    )
    res1 = select_best_model(df_rmse_tie)
    assert res1["selected"]["model"] == "ModelB"

    # Tie on MAE and RMSE -> higher R2 wins
    df_r2_tie = _make_metrics_df(
        [
            {"model": "Persistence", "feature_set": "None", "split": "val", "n_samples": 100, "mae": 8.0, "rmse": 14.0, "r2": 0.50},
            {"model": "ModelA", "feature_set": "F2", "split": "val", "n_samples": 100, "mae": 6.5, "rmse": 12.1, "r2": 0.61},
            {"model": "ModelB", "feature_set": "F2", "split": "val", "n_samples": 100, "mae": 6.5, "rmse": 12.1, "r2": 0.63},
        ]
    )
    res2 = select_best_model(df_r2_tie)
    assert res2["selected"]["model"] == "ModelB"


def test_select_best_model_rejects_nan_inf_and_test_split() -> None:
    df_nan = _make_metrics_df(
        [
            {"model": "Persistence", "feature_set": "None", "split": "val", "mae": 7.5, "rmse": 14.0, "r2": 0.50},
            {"model": "ModelA", "feature_set": "F2", "split": "val", "mae": np.nan, "rmse": 12.0, "r2": 0.60},
        ]
    )
    with pytest.raises(ValueError, match="NaN|Inf"):
        select_best_model(df_nan)

    df_inf = _make_metrics_df(
        [
            {"model": "Persistence", "feature_set": "None", "split": "val", "mae": 7.5, "rmse": 14.0, "r2": 0.50},
            {"model": "ModelA", "feature_set": "F2", "split": "val", "mae": 6.8, "rmse": np.inf, "r2": 0.60},
        ]
    )
    with pytest.raises(ValueError, match="NaN|Inf"):
        select_best_model(df_inf)

    df_test = _make_metrics_df(
        [
            {"model": "Persistence", "feature_set": "None", "split": "val", "mae": 7.5, "rmse": 14.0, "r2": 0.50},
            {"model": "ModelA", "feature_set": "F2", "split": "test", "mae": 6.5, "rmse": 12.0, "r2": 0.62},
        ]
    )
    with pytest.raises(ValueError, match="Test"):
        select_best_model(df_test)

    with pytest.raises(ValueError, match="Test"):
        select_best_model(df_test, selection_split="test")


def test_clip_negative_predictions() -> None:
    clipped, n_neg = clip_negative_predictions([-2.5, 0.0, 3.4, -0.1])
    assert n_neg == 2
    assert np.allclose(clipped, [0.0, 0.0, 3.4, 0.0])

    clean, n_neg_clean = clip_negative_predictions([0.6, 5.2, 12.0])
    assert n_neg_clean == 0
    assert np.allclose(clean, [0.6, 5.2, 12.0])

    with pytest.raises(ValueError):
        clip_negative_predictions([1.0, np.nan])
