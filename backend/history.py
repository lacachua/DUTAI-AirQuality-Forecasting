
"""History API using the shared mock dataset."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Query

from backend.mock_data import MOCK_HISTORY
from data.collection.config import LOCATIONS
from backend.schemas import HistoryResponse

router = APIRouter(tags=["History"])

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


def _parse_utc_time(value: str | None, field_name: str):
    """Parse an optional timezone-aware UTC timestamp."""
    if value is None:
        return None

    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid {field_name} timestamp. Use ISO 8601 format.",
        ) from exc

    if parsed.tzinfo is None or parsed.utcoffset() != timedelta(0):
        raise HTTPException(
            status_code=422,
            detail=f"{field_name} must be a timezone-aware UTC timestamp.",
        )

    return parsed.astimezone(timezone.utc)


def filter_history(
    location_id: str,
    start: str | None = None,
    end: str | None = None,
) -> list[dict]:
    """Filter shared mock history by location and UTC time range."""

    if location_id not in LOCATIONS:
        raise HTTPException(
            status_code=404,
            detail=f"Unknown location_id: {location_id}",
        )

    start_time = _parse_utc_time(start, "start")
    end_time = _parse_utc_time(end, "end")

    if start_time is not None and end_time is not None and start_time > end_time:
        raise HTTPException(
            status_code=422,
            detail="start must be earlier than or equal to end.",
        )

    filtered = []

    for record in MOCK_HISTORY:
        if record["location_id"] != location_id:
            continue

        record_time = record["timestamp_utc"]

        if start_time is not None and record_time < start_time:
            continue

        if end_time is not None and record_time > end_time:
            continue

        filtered.append(record)

    return sorted(filtered, key=lambda record: record["timestamp_utc"])


@router.get("/history", response_model=HistoryResponse)
def get_history(
    location_id: str = Query(..., description="Location ID, e.g. L02"),
    start: str | None = Query(
        None,
        description="UTC start timestamp in ISO 8601 format",
    ),
    end: str | None = Query(
        None,
        description="UTC end timestamp in ISO 8601 format",
    ),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
):
    """Get history records with UTC time filtering and pagination."""

    records = filter_history(location_id, start, end)

    return {
        "location_id": location_id,
        "total": len(records),
        "limit": limit,
        "offset": offset,
        "records": records[offset: offset + limit],
    }
