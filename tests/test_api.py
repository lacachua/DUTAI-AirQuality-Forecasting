"""Smoke tests for the public API contract."""

import asyncio
from datetime import datetime
from math import cos, pi, sin
from typing import Any

import httpx
import pytest

from backend.mock_data import MOCK_HISTORY
from backend.main import app
from configs.settings import FRONTEND_ORIGIN


def send_request(method: str, path: str, **kwargs: Any) -> httpx.Response:
    """Send one request directly to the ASGI application."""

    async def request_app() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport,
            base_url="http://testserver",
        ) as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(request_app())


def test_health_reports_ok() -> None:
    response = send_request("GET", "/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_locations_returns_all_supported_locations() -> None:
    response = send_request("GET", "/locations")

    assert response.status_code == 200
    locations = response.json()
    assert [location["location_id"] for location in locations] == [
        "L01",
        "L02",
        "L03",
        "L04",
        "L05",
    ]
    assert locations[0] == {
        "location_id": "L01",
        "name": "Hanoi",
        "latitude": 21.0285,
        "longitude": 105.8542,
        "timezone": "Asia/Ho_Chi_Minh",
    }


@pytest.mark.parametrize("path", ["/history", "/statistics"])
def test_removed_endpoints_return_not_found(path: str) -> None:
    response = send_request("GET", path)

    assert response.status_code == 404


@pytest.mark.parametrize(
    ("location_id", "expected_local_hour"),
    [("L01", 7), ("L03", 0), ("L05", 11)],
)
def test_mock_history_calendar_features_use_location_local_time(
    location_id: str,
    expected_local_hour: int,
) -> None:
    record = next(
        record
        for record in MOCK_HISTORY
        if record["location_id"] == location_id
        and record["timestamp_utc"] == datetime.fromisoformat(
            "2025-01-01T00:00:00+00:00"
        )
    )

    assert record["timestamp_local"] == datetime(
        2025, 1, 1, expected_local_hour
    )
    expected_hour_angle = 2 * pi * expected_local_hour / 24
    assert record["hour_sin"] == pytest.approx(sin(expected_hour_angle))
    assert record["hour_cos"] == pytest.approx(cos(expected_hour_angle))


def test_mock_history_contains_source_and_cyclical_wind_direction() -> None:
    record = next(
        record
        for record in MOCK_HISTORY
        if record["location_id"] == "L01"
        and record["timestamp_utc"] == datetime.fromisoformat(
            "2025-01-01T00:00:00+00:00"
        )
    )

    direction_angle = 2 * pi * record["wind_direction_10m"] / 360
    assert record["wind_direction_sin"] == pytest.approx(sin(direction_angle))
    assert record["wind_direction_cos"] == pytest.approx(cos(direction_angle))


def test_predict_returns_mocked_24_hour_forecast() -> None:
    response = send_request(
        "POST",
        "/predict",
        json={
            "location_id": "L01",
            "timestamp_utc": "2026-12-05T03:00:00Z",
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "location_id": "L01",
        "timestamp_utc": "2026-12-05T03:00:00Z",
        "prediction_timestamp_utc": "2026-12-06T03:00:00Z",
        "pm2_5_ug_m3": 45.59,
        "confidence": None,
        "top_features": None,
    }


@pytest.mark.parametrize("location_id", ["L01", "L02", "L03", "L04", "L05"])
def test_predict_accepts_each_supported_location(location_id: str) -> None:
    response = send_request(
        "POST",
        "/predict",
        json={
            "location_id": location_id,
            "timestamp_utc": "2026-12-05T00:00:00Z",
        },
    )

    assert response.status_code == 200
    assert response.json()["location_id"] == location_id


@pytest.mark.parametrize("location_id", ["", "L06", "hanoi"])
def test_predict_rejects_unsupported_location(location_id: str) -> None:
    response = send_request(
        "POST",
        "/predict",
        json={
            "location_id": location_id,
            "timestamp_utc": "2026-12-05T00:00:00Z",
        },
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "timestamp_utc",
    ["2026-12-05T00:00:00", "2026-12-05T07:00:00+07:00", "not-a-timestamp"],
)
def test_predict_rejects_non_utc_or_invalid_timestamp(timestamp_utc: str) -> None:
    response = send_request(
        "POST",
        "/predict",
        json={"location_id": "L01", "timestamp_utc": timestamp_utc},
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "timestamp_utc",
    [
        "2026-12-05T01:00:00Z",
        "2026-12-05T03:01:00Z",
        "2026-12-05T03:00:01Z",
        "2026-12-05T03:00:00.000001Z",
    ],
)
def test_predict_rejects_timestamp_off_three_hour_grid(
    timestamp_utc: str,
) -> None:
    response = send_request(
        "POST",
        "/predict",
        json={"location_id": "L01", "timestamp_utc": timestamp_utc},
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "hour",
    ["00", "03", "06", "09", "12", "15", "18", "21"],
)
def test_predict_accepts_each_three_hour_utc_grid_point(hour: str) -> None:
    response = send_request(
        "POST",
        "/predict",
        json={
            "location_id": "L01",
            "timestamp_utc": f"2026-12-05T{hour}:00:00Z",
        },
    )

    assert response.status_code == 200


def test_predict_requires_timestamp() -> None:
    response = send_request("POST", "/predict", json={"location_id": "L01"})

    assert response.status_code == 422


def test_predict_preflight_allows_configured_frontend_origin() -> None:
    response = send_request(
        "OPTIONS",
        "/predict",
        headers={
            "Origin": FRONTEND_ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == FRONTEND_ORIGIN
    assert response.headers["access-control-allow-credentials"] == "true"
