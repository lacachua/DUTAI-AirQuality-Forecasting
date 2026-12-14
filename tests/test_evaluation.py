"""Unit tests cho module src/evaluation.py."""

from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from src.evaluation import (
    METRIC_COLUMNS,
    PREDICTION_COLUMNS,
    build_prediction_frame,
    compute_mae_improvement,
    compute_regression_metrics,
    evaluate_by_location,
    evaluate_model,
    save_metrics_csv,
    save_predictions_csv,
    validate_predictions,
)


def test_validate_predictions_rejects_invalid_inputs():
    with pytest.raises(ValueError):
        validate_predictions([], [])
    with pytest.raises(ValueError):
        validate_predictions([1.0, 2.0], [1.0])
    with pytest.raises(ValueError):
        validate_predictions([[1.0, 2.0]], [[1.0, 2.0]])
    with pytest.raises(ValueError):
        validate_predictions([1.0, np.nan], [1.0, 2.0])
    with pytest.raises(ValueError):
        validate_predictions([1.0, 2.0], [1.0, np.inf])


def test_compute_regression_metrics_exact_unrounded():
    y_true = [10.0, 20.0, 30.0]
    y_pred = [11.0, 19.0, 32.0]
    metrics = compute_regression_metrics(y_true, y_pred)

    expected_mae = (1.0 + 1.0 + 2.0) / 3.0
    expected_rmse = np.sqrt((1.0 + 1.0 + 4.0) / 3.0)
    assert metrics["n_samples"] == 3
    assert metrics["mae"] == pytest.approx(expected_mae)
    assert metrics["rmse"] == pytest.approx(expected_rmse)
    assert metrics["mae"] != round(expected_mae, 4)
    assert metrics["r2"] == pytest.approx(1.0 - 6.0 / 200.0)


def test_evaluate_by_location_and_mae_improvement():
    timestamps = pd.date_range("2025-05-01", periods=4, freq="3h", tz="UTC")
    df_meta = pd.DataFrame(
        {
            "location_id": ["L01", "L01", "L02", "L02"],
            "timestamp_utc": timestamps,
        }
    )
    y_true = np.array([10.0, 20.0, 30.0, 40.0])
    pred_pers = np.array([14.0, 24.0, 34.0, 44.0])
    pred_ridge = np.array([11.0, 19.0, 32.0, 38.0])

    pred_frames = [
        build_prediction_frame(df_meta, y_true, pred_pers, "Persistence", "None"),
        build_prediction_frame(df_meta, y_true, pred_ridge, "Ridge Regression", "F2"),
    ]
    df_pred = pd.concat(pred_frames, ignore_index=True)
    assert list(df_pred.columns) == PREDICTION_COLUMNS

    loc_df = evaluate_by_location(df_pred, split="val")
    loc_df = compute_mae_improvement(loc_df)
    assert len(loc_df) == 4

    is_ridge_l01 = (
        (loc_df["model"] == "Ridge Regression")
        & (loc_df["location_id"] == "L01")
    )
    ridge_l01 = loc_df[is_ridge_l01].iloc[0]
    assert ridge_l01["n_samples"] == 2
    assert ridge_l01["mae"] == pytest.approx(1.0)
    assert ridge_l01["mae_improvement_ug_m3"] == pytest.approx(3.0)
    assert ridge_l01["mae_improvement_pct"] == pytest.approx(75.0)

    summary = pd.DataFrame(
        [
            evaluate_model("Persistence", "None", "val", y_true, pred_pers),
            evaluate_model("Ridge Regression", "F2", "val", y_true, pred_ridge),
        ]
    )
    improved = compute_mae_improvement(summary)
    ridge_row = improved[improved["model"] == "Ridge Regression"].iloc[0]
    assert ridge_row["mae_improvement_ug_m3"] == pytest.approx(2.5)
    assert ridge_row["mae_improvement_pct"] == pytest.approx(62.5)


def test_csv_roundtrip_handles_persistence_none_as_nan(tmp_path: Path):
    timestamps = pd.date_range("2025-05-01", periods=4, freq="3h", tz="UTC")
    df_meta = pd.DataFrame(
        {
            "location_id": ["L01", "L01", "L02", "L02"],
            "timestamp_utc": timestamps,
        }
    )
    y_true = [10.0, 20.0, 30.0, 40.0]
    pred_pers = [14.0, 24.0, 34.0, 44.0]
    pred_ridge = [12.0, 18.0, 31.0, 39.0]

    metrics_df = pd.DataFrame(
        [
            evaluate_model("Persistence", "None", "val", y_true, pred_pers),
            evaluate_model("Ridge Regression", "F2", "val", y_true, pred_ridge),
        ]
    )
    pred_df = pd.concat(
        [
            build_prediction_frame(df_meta, y_true, pred_pers, "Persistence", "None"),
            build_prediction_frame(df_meta, y_true, pred_ridge, "Ridge Regression", "F2"),
        ],
        ignore_index=True,
    )

    metrics_path = save_metrics_csv(metrics_df, tmp_path / "metrics.csv")
    pred_path = save_predictions_csv(pred_df, tmp_path / "preds.csv")

    loaded_metrics = pd.read_csv(metrics_path)
    loaded_preds = pd.read_csv(pred_path)
    assert list(loaded_metrics.columns) == METRIC_COLUMNS
    assert list(loaded_preds.columns) == PREDICTION_COLUMNS
    assert loaded_preds["timestamp_utc"].iloc[0] == "2025-05-01T00:00:00Z"

    # pd.read_csv chuyển chuỗi "None" thành NaN, cần đảm bảo không làm rơi Persistence.
    loc_from_csv = evaluate_by_location(loaded_preds, split="val")
    loc_from_csv = compute_mae_improvement(loc_from_csv)
    assert len(loc_from_csv) == 4
    assert set(loc_from_csv["feature_set"]) == {"None", "F2"}

    improved_from_csv = compute_mae_improvement(loaded_metrics)
    assert len(improved_from_csv) == 2
    assert set(improved_from_csv["feature_set"]) == {"None", "F2"}


def test_validation_guards_for_metadata_and_baseline():
    timestamps = pd.date_range("2025-05-01", periods=2, freq="3h", tz="UTC")
    bad_meta = pd.DataFrame({"location_id": ["L01", "L02"]})
    with pytest.raises(ValueError):
        build_prediction_frame(bad_meta, [1.0, 2.0], [1.0, 2.0], "Ridge", "F2")

    short_meta = pd.DataFrame({"location_id": ["L01"], "timestamp_utc": timestamps[:1]})
    with pytest.raises(ValueError):
        build_prediction_frame(short_meta, [1.0, 2.0], [1.0, 2.0], "Ridge", "F2")

    no_baseline = pd.DataFrame(
        [evaluate_model("Ridge Regression", "F2", "val", [10.0, 20.0], [11.0, 19.0])]
    )
    with pytest.raises(ValueError):
        compute_mae_improvement(no_baseline)

    zero_baseline = pd.DataFrame(
        [
            evaluate_model("Persistence", "None", "val", [10.0, 20.0], [10.0, 20.0]),
            evaluate_model("Ridge Regression", "F2", "val", [10.0, 20.0], [11.0, 19.0]),
        ]
    )
    with pytest.raises(ValueError):
        compute_mae_improvement(zero_baseline)
