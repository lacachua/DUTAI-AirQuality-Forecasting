"""Deterministic mock data for the project's five locations."""

from datetime import datetime, timezone
from math import cos, pi, sin
from typing import TypedDict
from zoneinfo import ZoneInfo

from data.collection.config import LOCATIONS


class MockPrediction(TypedDict):
    pm2_5_ug_m3: float
    aqi: int
    pm10_ug_m3: float


class MockHistoryFeatures(TypedDict):
    """Source columns in dataset units.

    Concentrations use µg/m³, temperature °C, speed m/s, direction degrees,
    precipitation mm, and relative humidity percent.
    """

    pm2_5: float
    pm10: float
    carbon_monoxide: float
    nitrogen_dioxide: float
    sulphur_dioxide: float
    ozone: float
    temperature_2m: float
    relative_humidity_2m: float
    wind_speed_10m: float
    wind_direction_10m: float
    precipitation: float
    pm25_lag_24h: float
    pm25_rolling_mean_24h: float


class MockHistoryRecord(MockHistoryFeatures):
    timestamp_utc: datetime
    timestamp_local: datetime
    location_id: str
    month_sin: float
    month_cos: float
    hour_sin: float
    hour_cos: float
    wind_direction_sin: float
    wind_direction_cos: float


MOCK_LOCATIONS: list[dict[str, str | float]] = [
    {"location_id": location_id, **location}
    for location_id, location in LOCATIONS.items()
]

MOCK_PREDICTIONS: dict[str, MockPrediction] = {
    "L01": {"pm2_5_ug_m3": 45.59, "aqi": 127, "pm10_ug_m3": 55.85},
    "L02": {"pm2_5_ug_m3": 21.10, "aqi": 72, "pm10_ug_m3": 32.10},
    "L03": {"pm2_5_ug_m3": 9.19, "aqi": 50, "pm10_ug_m3": 13.47},
    "L04": {"pm2_5_ug_m3": 24.71, "aqi": 79, "pm10_ug_m3": 44.63},
    "L05": {"pm2_5_ug_m3": 10.70, "aqi": 53, "pm10_ug_m3": 15.44},
}

MOCK_HISTORY_FEATURES: dict[str, MockHistoryFeatures] = {
    "L01": {
        "pm2_5": 45.59,
        "pm10": 55.85,
        "carbon_monoxide": 712.87,
        "nitrogen_dioxide": 27.31,
        "sulphur_dioxide": 26.40,
        "ozone": 76.23,
        "temperature_2m": 24.48,
        "relative_humidity_2m": 78.91,
        "wind_speed_10m": 2.52,
        "wind_direction_10m": 135.88,
        "precipitation": 0.76,
        "pm25_lag_24h": 42.60,
        "pm25_rolling_mean_24h": 44.12,
    },
    "L02": {
        "pm2_5": 21.10,
        "pm10": 32.10,
        "carbon_monoxide": 350.00,
        "nitrogen_dioxide": 18.00,
        "sulphur_dioxide": 10.00,
        "ozone": 70.00,
        "temperature_2m": 26.00,
        "relative_humidity_2m": 80.00,
        "wind_speed_10m": 2.00,
        "wind_direction_10m": 158.34,
        "precipitation": 0.50,
        "pm25_lag_24h": 19.70,
        "pm25_rolling_mean_24h": 20.60,
    },
    "L03": {
        "pm2_5": 9.19,
        "pm10": 13.47,
        "carbon_monoxide": 187.50,
        "nitrogen_dioxide": 21.21,
        "sulphur_dioxide": 2.72,
        "ozone": 49.86,
        "temperature_2m": 12.25,
        "relative_humidity_2m": 76.43,
        "wind_speed_10m": 3.67,
        "wind_direction_10m": 215.86,
        "precipitation": 0.26,
        "pm25_lag_24h": 8.70,
        "pm25_rolling_mean_24h": 9.05,
    },
    "L04": {
        "pm2_5": 24.71,
        "pm10": 44.63,
        "carbon_monoxide": 277.23,
        "nitrogen_dioxide": 31.18,
        "sulphur_dioxide": 43.32,
        "ozone": 63.00,
        "temperature_2m": 23.97,
        "relative_humidity_2m": 48.66,
        "wind_speed_10m": 2.65,
        "wind_direction_10m": 241.13,
        "precipitation": 0.01,
        "pm25_lag_24h": 23.50,
        "pm25_rolling_mean_24h": 24.20,
    },
    "L05": {
        "pm2_5": 10.70,
        "pm10": 15.44,
        "carbon_monoxide": 123.48,
        "nitrogen_dioxide": 15.81,
        "sulphur_dioxide": 6.00,
        "ozone": 45.70,
        "temperature_2m": 17.85,
        "relative_humidity_2m": 73.34,
        "wind_speed_10m": 3.42,
        "wind_direction_10m": 190.58,
        "precipitation": 0.35,
        "pm25_lag_24h": 10.10,
        "pm25_rolling_mean_24h": 10.50,
    },
}

MOCK_HISTORY_TIMESTAMPS = tuple(
    datetime(2025, 1, 1, hour, tzinfo=timezone.utc) for hour in (0, 3, 6)
)


def _build_mock_history() -> list[MockHistoryRecord]:
    records: list[MockHistoryRecord] = []
    for location_id, features in MOCK_HISTORY_FEATURES.items():
        location_timezone = ZoneInfo(LOCATIONS[location_id]["timezone"])
        for timestamp in MOCK_HISTORY_TIMESTAMPS:
            timestamp_local = timestamp.astimezone(location_timezone)
            month_angle = 2 * pi * (timestamp_local.month - 1) / 12
            hour_angle = 2 * pi * timestamp_local.hour / 24
            wind_direction_angle = 2 * pi * features["wind_direction_10m"] / 360
            records.append(
                {
                    "timestamp_utc": timestamp,
                    "timestamp_local": timestamp_local.replace(tzinfo=None),
                    "location_id": location_id,
                    **features,
                    "month_sin": sin(month_angle),
                    "month_cos": cos(month_angle),
                    "hour_sin": sin(hour_angle),
                    "hour_cos": cos(hour_angle),
                    "wind_direction_sin": sin(wind_direction_angle),
                    "wind_direction_cos": cos(wind_direction_angle),
                }
            )
    return records


MOCK_HISTORY = _build_mock_history()
