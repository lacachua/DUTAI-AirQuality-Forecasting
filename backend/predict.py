"""Prediction service boundary; currently returns deterministic mock values."""

from datetime import datetime, timedelta

from backend.mock_data import MOCK_PREDICTIONS
from backend.schemas import LocationId, PredictionResponse


def predict_air_quality(
    location_id: LocationId,
    timestamp_utc: datetime,
) -> PredictionResponse:
    """Return a mock prediction 24 hours after the requested UTC timestamp."""

    return PredictionResponse(
        location_id=location_id,
        timestamp_utc=timestamp_utc,
        prediction_timestamp_utc=timestamp_utc + timedelta(hours=24),
        **MOCK_PREDICTIONS[location_id],
    )
