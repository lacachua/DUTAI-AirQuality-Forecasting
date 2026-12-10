"""Smoke tests for the public API contract."""

import asyncio
from typing import Any

import httpx
import pytest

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


def test_history_returns_mock_records_in_requested_window() -> None:
    response = send_request(
        "GET",
        "/history",
        params={
            "location_id": "L01",
            "start": "2025-01-01T00:00:00Z",
            "end": "2025-01-01T06:00:00Z",
        },
    )

    assert response.status_code == 200
    records = response.json()
    assert [record["timestamp_utc"] for record in records] == [
        "2025-01-01T00:00:00Z",
        "2025-01-01T03:00:00Z",
        "2025-01-01T06:00:00Z",
    ]
    assert records[0]["location_id"] == "L01"
    assert set(records[0]) == {
        "timestamp_utc",
        "location_id",
        "pm2_5",
        "pm10",
        "carbon_monoxide",
        "nitrogen_dioxide",
        "sulphur_dioxide",
        "ozone",
        "temperature_2m",
        "relative_humidity_2m",
        "wind_speed_10m",
        "precipitation",
        "month_sin",
        "month_cos",
        "hour_sin",
        "hour_cos",
        "pm25_lag_24h",
        "pm25_rolling_mean_24h",
    }


@pytest.mark.parametrize("location_id", ["L02", "L03", "L04", "L05"])
def test_history_has_three_mock_points_for_each_other_location(
    location_id: str,
) -> None:
    response = send_request(
        "GET",
        "/history",
        params={
            "location_id": location_id,
            "start": "2025-01-01T00:00:00Z",
            "end": "2025-01-01T06:00:00Z",
        },
    )

    assert response.status_code == 200
    records = response.json()
    assert len(records) == 3
    assert {record["location_id"] for record in records} == {location_id}


def test_history_returns_empty_list_when_window_has_no_mock_records() -> None:
    response = send_request(
        "GET",
        "/history",
        params={
            "location_id": "L01",
            "start": "2025-01-02T00:00:00Z",
            "end": "2025-01-02T06:00:00Z",
        },
    )

    assert response.status_code == 200
    assert response.json() == []


def test_history_rejects_reversed_time_window() -> None:
    response = send_request(
        "GET",
        "/history",
        params={
            "location_id": "L01",
            "start": "2025-01-01T06:00:00Z",
            "end": "2025-01-01T00:00:00Z",
        },
    )

    assert response.status_code == 422


def test_statistics_returns_mock_pm25_at_24_hours() -> None:
    response = send_request(
        "GET",
        "/statistics",
        params={
            "location_id": "L01",
            "timestamp_utc": "2026-12-05T01:30:00Z",
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "location_id": "L01",
        "timestamp_utc": "2026-12-05T01:30:00Z",
        "prediction_timestamp_utc": "2026-12-06T01:30:00Z",
        "pm25_t_plus24": 45.59,
    }


def test_statistics_rejects_non_utc_timestamp() -> None:
    response = send_request(
        "GET",
        "/statistics",
        params={
            "location_id": "L01",
            "timestamp_utc": "2026-12-05T08:30:00+07:00",
        },
    )

    assert response.status_code == 422


def test_predict_returns_mocked_24_hour_forecast() -> None:
    response = send_request(
        "POST",
        "/predict",
        json={
            "location_id": "L01",
            "timestamp_utc": "2026-12-05T01:30:00Z",
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "location_id": "L01",
        "prediction_timestamp_utc": "2026-12-06T01:30:00Z",
        "pm2_5_ug_m3": 45.59,
        "aqi": 127,
        "pm10_ug_m3": 55.85,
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
