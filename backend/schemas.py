"""Pydantic schemas for the API contract."""

from datetime import datetime, timedelta, timezone
from typing import Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    Field,
    field_validator,
)


LocationId = Literal["L01", "L02", "L03", "L04", "L05"]


def validate_utc_timestamp(value: datetime) -> datetime:
    if value.utcoffset() != timedelta(0):
        raise ValueError("timestamp must use the UTC offset.")
    return value.astimezone(timezone.utc)


class PredictionRequest(BaseModel):
    """Input contract for a 24-hour air-quality prediction."""

    location_id: LocationId = Field(description="Supported location identifier.")
    timestamp_utc: AwareDatetime = Field(
        description="UTC reference timestamp on the three-hour grid."
    )

    @field_validator("timestamp_utc")
    @classmethod
    def require_utc_timestamp(cls, value: datetime) -> datetime:
        value = validate_utc_timestamp(value)
        if value.hour % 3 != 0 or value.minute or value.second or value.microsecond:
            raise ValueError(
                "timestamp must be on the three-hour UTC grid with zero "
                "minutes, seconds, and microseconds."
            )
        return value


class SHAPFeature(BaseModel):
    """One feature's contribution to a prediction."""

    feature: str
    shap_value: float


class PredictionResponse(BaseModel):
    """Mock prediction values and the timestamp they apply to."""

    location_id: LocationId
    timestamp_utc: AwareDatetime
    prediction_timestamp_utc: AwareDatetime
    pm2_5_ug_m3: float = Field(ge=0, description="Predicted PM2.5 in µg/m³.")
    confidence: float | None = Field(default=None, ge=0, le=1)
    top_features: list[SHAPFeature] | None = None


class LocationResponse(BaseModel):
    """Public location metadata used by clients to select a forecast location."""

    location_id: LocationId
    name: str
    latitude: float
    longitude: float
    timezone: str
