
"""Tests for the history API."""

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_history_returns_records():
    response = client.get("/history", params={"location_id": "L02"})

    assert response.status_code == 200

    data = response.json()
    assert data["location_id"] == "L02"
    assert data["total"] == 3
    assert len(data["records"]) == 3

    # Records must be sorted by UTC timestamp.
    timestamps = [row["timestamp_utc"] for row in data["records"]]
    assert timestamps == sorted(timestamps)


def test_history_filters_by_time():
    response = client.get(
        "/history",
        params={
            "location_id": "L02",
            "start": "2025-01-01T03:00:00Z",
            "end": "2025-01-01T06:00:00Z",
        },
    )

    assert response.status_code == 200

    records = response.json()["records"]
    assert len(records) == 2

    assert [row["timestamp_utc"] for row in records] == [
        "2025-01-01T03:00:00Z",
        "2025-01-01T06:00:00Z",
    ]


def test_history_pagination():
    response = client.get(
        "/history",
        params={"location_id": "L02", "limit": 2, "offset": 1},
    )

    assert response.status_code == 200

    data = response.json()
    assert len(data["records"]) == 2
    assert data["total"] == 3
    assert data["limit"] == 2
    assert data["offset"] == 1


def test_history_unknown_location():
    response = client.get("/history", params={"location_id": "L99"})

    assert response.status_code == 404


def test_history_invalid_time_range():
    response = client.get(
        "/history",
        params={
            "location_id": "L02",
            "start": "2025-01-01T06:00:00Z",
            "end": "2025-01-01T00:00:00Z",
        },
    )

    assert response.status_code == 422


def test_history_invalid_timestamp():
    response = client.get(
        "/history",
        params={"location_id": "L02", "start": "not-a-date"},
    )

    assert response.status_code == 422


def test_history_rejects_non_utc_filter():
    response = client.get(
        "/history",
        params={
            "location_id": "L02",
            "start": "2025-01-01T00:00:00+07:00",
        },
    )

    assert response.status_code == 422
