"""Deterministic mock predictions for the project's five locations."""

from typing import TypedDict


class MockPrediction(TypedDict):
    pm2_5_ug_m3: float
    aqi: int
    pm10_ug_m3: float


MOCK_PREDICTIONS: dict[str, MockPrediction] = {
    "L01": {"pm2_5_ug_m3": 45.59, "aqi": 127, "pm10_ug_m3": 55.85},
    "L02": {"pm2_5_ug_m3": 21.10, "aqi": 72, "pm10_ug_m3": 32.10},
    "L03": {"pm2_5_ug_m3": 9.19, "aqi": 50, "pm10_ug_m3": 13.47},
    "L04": {"pm2_5_ug_m3": 24.71, "aqi": 79, "pm10_ug_m3": 44.63},
    "L05": {"pm2_5_ug_m3": 10.70, "aqi": 53, "pm10_ug_m3": 15.44},
}
