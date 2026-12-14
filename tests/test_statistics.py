
"""Tests for the statistics API."""

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_statistics_calculates_values():
    response = client.get(
        "/statistics",
        params={
            "location_id": "L02",
            "variables": ["pm2_5", "pm10"],
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["location_id"] == "L02"
    assert data["total_records"] == 3

    pm25 = data["statistics"]["pm2_5"]
    assert pm25["count"] == 3
    assert pm25["mean"] == 21.1
    assert pm25["min"] == 21.1
    assert pm25["max"] == 21.1
    assert pm25["std"] == 0.0

    pm10 = data["statistics"]["pm10"]
    assert pm10["count"] == 3
    assert pm10["mean"] == 32.1
    assert pm10["min"] == 32.1
    assert pm10["max"] == 32.1
    assert pm10["std"] == 0.0


def test_statistics_filters_by_time():
    response = client.get(
        "/statistics",
        params={
            "location_id": "L02",
            "start": "2025-01-01T03:00:00Z",
            "end": "2025-01-01T03:00:00Z",
            "variables": ["pm2_5"],
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_records"] == 1
    assert data["start"] == "2025-01-01T03:00:00Z"
    assert data["end"] == "2025-01-01T03:00:00Z"


def test_statistics_rejects_invalid_variable():
    response = client.get(
        "/statistics",
        params={
            "location_id": "L02",
            "variables": ["wind_direction_10m"],
        },
    )

    assert response.status_code == 422


def test_statistics_returns_404_when_no_data():
    response = client.get(
        "/statistics",
        params={
            "location_id": "L02",
            "start": "2025-01-02T00:00:00Z",
            "end": "2025-01-02T03:00:00Z",
        },
    )

    assert response.status_code == 404
