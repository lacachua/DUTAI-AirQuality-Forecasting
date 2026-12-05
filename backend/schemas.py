"""Pydantic schemas for the API contract."""

from datetime import datetime, timedelta, timezone
from typing import Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    Field,
    field_validator,
    model_validator,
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
        description="UTC reference timestamp; any hour is accepted."
    )

    @field_validator("timestamp_utc")
    @classmethod
    def require_utc_timestamp(cls, value: datetime) -> datetime:
        return validate_utc_timestamp(value)


class PredictionResponse(BaseModel):
    """Mock prediction values and the timestamp they apply to."""

    location_id: LocationId
    prediction_timestamp_utc: AwareDatetime
    pm2_5_ug_m3: float = Field(ge=0, description="Predicted PM2.5 in µg/m³.")
    aqi: int = Field(ge=0, description="Mock AQI index.")
    pm10_ug_m3: float = Field(ge=0, description="Predicted PM10 in µg/m³.")


class LocationResponse(BaseModel):
    """Public location metadata used by clients to select a forecast location."""

    location_id: LocationId
    name: str
    latitude: float
    longitude: float
    timezone: str


class HistoryQuery(BaseModel):
    """Query parameters for filtering mock history."""

    location_id: LocationId
    start: AwareDatetime
    end: AwareDatetime

    @field_validator("start", "end")
    @classmethod
    def require_utc_range_timestamps(cls, value: datetime) -> datetime:
        return validate_utc_timestamp(value)

    @model_validator(mode="after")
    def require_ordered_range(self) -> "HistoryQuery":
        if self.start > self.end:
            raise ValueError("start must be earlier than or equal to end.")
        return self


class HistoryRecord(BaseModel):
    """One three-hour observation and its model features."""

    timestamp_utc: AwareDatetime
    location_id: LocationId
    pm2_5: float = Field(ge=0)
    pm10: float = Field(ge=0)
    carbon_monoxide: float = Field(ge=0)
    nitrogen_dioxide: float = Field(ge=0)
    sulphur_dioxide: float = Field(ge=0)
    ozone: float = Field(ge=0)
    temperature_2m: float
    relative_humidity_2m: float = Field(ge=0, le=100)
    wind_speed_10m: float = Field(ge=0)
    precipitation: float = Field(ge=0)
    month_sin: float = Field(ge=-1, le=1)
    month_cos: float = Field(ge=-1, le=1)
    hour_sin: float = Field(ge=-1, le=1)
    hour_cos: float = Field(ge=-1, le=1)
    pm25_lag_24h: float = Field(ge=0)
    pm25_rolling_mean_24h: float = Field(ge=0)

    @field_validator("timestamp_utc")
    @classmethod
    def require_utc_record_timestamp(cls, value: datetime) -> datetime:
        return validate_utc_timestamp(value)


class StatisticsQuery(BaseModel):
    """Query parameters for a mock 24-hour PM2.5 value."""

    location_id: LocationId
    timestamp_utc: AwareDatetime

    @field_validator("timestamp_utc")
    @classmethod
    def require_utc_timestamp(cls, value: datetime) -> datetime:
        return validate_utc_timestamp(value)


class StatisticsResponse(BaseModel):
    """Mock PM2.5 result at the requested timestamp plus 24 hours."""

    location_id: LocationId
    timestamp_utc: AwareDatetime
    prediction_timestamp_utc: AwareDatetime
    pm25_t_plus24: float = Field(ge=0)
