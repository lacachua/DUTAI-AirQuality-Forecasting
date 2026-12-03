"""History API using sample data for the initial backend stage."""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

router = APIRouter(tags=["History"])

LOCATION_IDS = ("L01", "L02", "L03", "L04", "L05")

DATA_VARIABLES = (
    "pm2_5",
    "pm10",
    "carbon_monoxide",
    "nitrogen_dioxide",
    "sulphur_dioxide",
    "ozone",
    "temperature_2m",
    "relative_humidity_2m",
    "wind_speed_10m",
    "wind_direction_10m",
    "precipitation",
)


def _make_sample_history() -> list[dict]:
    """Create 24 deterministic 3-hourly records for each location."""
    rows = []
    first_timestamp = datetime(2026, 1, 1, 0, 0, 0)

    for location_index, location_id in enumerate(LOCATION_IDS):
        for index in range(24):
            timestamp = first_timestamp + timedelta(hours=3 * index)
            rows.append(
                {
                    "location_id": location_id,
                    "timestamp_local": timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                    "timestamp_utc": (
                        timestamp - timedelta(hours=7)
                    ).strftime("%Y-%m-%d %H:%M:%S"),
                    "pm2_5": round(15 + location_index * 5 + index * 0.5, 2),
                    "pm10": round(25 + location_index * 5 + index * 0.7, 2),
                    "carbon_monoxide": round(300 + location_index * 20 + index, 2),
                    "nitrogen_dioxide": round(10 + location_index * 2 + index * 0.2, 2),
                    "sulphur_dioxide": round(5 + location_index + index * 0.1, 2),
                    "ozone": round(30 + location_index * 3 + index * 0.4, 2),
                    "temperature_2m": round(20 + location_index + index * 0.1, 2),
                    "relative_humidity_2m": round(60 + index * 0.3, 2),
                    "wind_speed_10m": round(3 + index * 0.1, 2),
                    "wind_direction_10m": float(180 + index),
                    "precipitation": round(0.1 * (index % 5), 2),
                }
            )
    return rows


# Shared sample records. After D03, this data source can be replaced by the real panel.
SAMPLE_HISTORY = _make_sample_history()


def _parse_local_time(value: Optional[str], field_name: str):
    if value is None:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid {field_name} timestamp. Use YYYY-MM-DD HH:MM:SS.",
        ) from exc

    if parsed.tzinfo is not None:
        raise HTTPException(
            status_code=422,
            detail=f"{field_name} must be a local timestamp without timezone offset.",
        )
    return parsed


def filter_history(
    location_id: str,
    start: Optional[str] = None,
    end: Optional[str] = None,
) -> list[dict]:
    """Return sample records filtered by location and local time range."""
    if location_id not in LOCATION_IDS:
        raise HTTPException(
            status_code=404,
            detail=f"Unknown location_id: {location_id}",
        )

    start_time = _parse_local_time(start, "start")
    end_time = _parse_local_time(end, "end")

    if start_time is not None and end_time is not None and start_time > end_time:
        raise HTTPException(
            status_code=422,
            detail="start must be earlier than or equal to end.",
        )

    filtered = []
    for record in SAMPLE_HISTORY:
        if record["location_id"] != location_id:
            continue

        record_time = datetime.fromisoformat(record["timestamp_local"])
        if start_time is not None and record_time < start_time:
            continue
        if end_time is not None and record_time > end_time:
            continue
        filtered.append(record)

    return filtered


@router.get("/history")
def get_history(
    location_id: str = Query(..., description="Location ID, e.g. L02"),
    start: Optional[str] = Query(None, description="Local start time"),
    end: Optional[str] = Query(None, description="Local end time"),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
):
    """Get history records with time filtering and pagination."""
    records = filter_history(location_id, start, end)
    return {
        "location_id": location_id,
        "total": len(records),
        "limit": limit,
        "offset": offset,
        "records": records[offset : offset + limit],
    }
