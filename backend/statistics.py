"""Statistics API using the shared mock history dataset."""

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from backend.history import DATA_VARIABLES, filter_history
from backend.schemas import StatisticsResponse
router = APIRouter(tags=["Statistics"])

# Wind direction is raw directional data, not a variable for these statistics.
STATISTICS_VARIABLES = tuple(
    variable
    for variable in DATA_VARIABLES
    if variable != "wind_direction_10m"
)


@router.get("/statistics", response_model=StatisticsResponse)
def get_statistics(
    location_id: str = Query(..., description="Location ID, e.g. L02"),
    start: Optional[str] = Query(
        None,
        description="UTC start timestamp in ISO 8601 format",
    ),
    end: Optional[str] = Query(
        None,
        description="UTC end timestamp in ISO 8601 format",
    ),
    variables: Optional[list[str]] = Query(
        None,
        description="Variables to calculate, e.g. pm2_5 and pm10",
    ),
):
    """Calculate count, mean, min, max and sample standard deviation."""

    records = filter_history(location_id, start, end)

    if not records:
        raise HTTPException(
            status_code=404,
            detail="No records found for the selected filters.",
        )

    selected = variables if variables is not None else list(STATISTICS_VARIABLES)

    invalid = [
        name for name in selected
        if name not in STATISTICS_VARIABLES
    ]

    if invalid:
        raise HTTPException(
            status_code=422,
            detail=f"Unsupported variables: {invalid}",
        )

    result = {}

    for name in selected:
        values = [
            float(record[name])
            for record in records
            if record.get(name) is not None
        ]

        if not values:
            result[name] = {
                "count": 0,
                "mean": None,
                "min": None,
                "max": None,
                "std": None,
            }
            continue

        mean_value = sum(values) / len(values)

        if len(values) > 1:
            variance = sum(
                (value - mean_value) ** 2 for value in values
            ) / (len(values) - 1)
            std_value = variance ** 0.5
        else:
            std_value = None

        result[name] = {
            "count": len(values),
            "mean": round(mean_value, 4),
            "min": min(values),
            "max": max(values),
            "std": round(std_value, 4) if std_value is not None else None,
        }

    return {
        "location_id": location_id,
        "total_records": len(records),
        "start": records[0]["timestamp_utc"],
        "end": records[-1]["timestamp_utc"],
        "statistics": result,
    }
