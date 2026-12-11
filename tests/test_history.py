"""Tests for the history API."""

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_history_returns_records():
    response = client.get("/history", params={"location_id": "L02"})
    assert response.status_code == 200
    data = response.json()
    assert data["location_id"] == "L02"
    assert data["total"] == 24
    assert len(data["records"]) == 24


def test_history_filters_by_time():
    response = client.get(
        "/history",
        params={
            "location_id": "L02",
            "start": "2026-01-01 06:00:00",
            "end": "2026-01-01 12:00:00",
        },
    )
    assert response.status_code == 200
    records = response.json()["records"]
    assert len(records) == 3
    assert [row["timestamp_local"] for row in records] == [
        "2026-01-01 06:00:00",
        "2026-01-01 09:00:00",
        "2026-01-01 12:00:00",
    ]


def test_history_pagination():
    response = client.get(
        "/history",
        params={"location_id": "L02", "limit": 5, "offset": 2},
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data["records"]) == 5
    assert data["total"] == 24
    assert data["limit"] == 5
    assert data["offset"] == 2


def test_history_unknown_location():
    response = client.get("/history", params={"location_id": "L99"})
    assert response.status_code == 404


def test_history_invalid_time_range():
    response = client.get(
        "/history",
        params={
            "location_id": "L02",
            "start": "2026-01-02 12:00:00",
            "end": "2026-01-01 12:00:00",
        },
    )
    assert response.status_code == 422


def test_history_invalid_timestamp():
    response = client.get(
        "/history",
        params={"location_id": "L02", "start": "not-a-date"},
    )
    assert response.status_code == 422


def test_history_rejects_timezone_aware_filter():
    response = client.get(
        "/history",
        params={"location_id": "L02", "start": "2026-01-01T00:00:00+07:00"},
    )
    assert response.status_code == 422
