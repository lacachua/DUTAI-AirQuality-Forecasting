"""Minimal FastAPI application for the project skeleton."""

from typing import Annotated

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.mock_data import MOCK_HISTORY, MOCK_LOCATIONS
from backend.predict import predict_air_quality
from backend.schemas import (
    HistoryQuery,
    HistoryRecord,
    LocationResponse,
    PredictionRequest,
    PredictionResponse,
    StatisticsQuery,
    StatisticsResponse,
)
from configs.settings import FRONTEND_ORIGIN


app = FastAPI(title="Air Quality Forecasting API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    """Report whether the API process is available."""

    return {"status": "ok"}


@app.get("/locations", response_model=list[LocationResponse])
def locations() -> list[LocationResponse]:
    """Return metadata for all supported mock locations."""

    return [
        LocationResponse.model_validate(location)
        for location in MOCK_LOCATIONS
    ]


@app.get("/history", response_model=list[HistoryRecord])
def history(query: Annotated[HistoryQuery, Query()]) -> list[HistoryRecord]:
    """Return mock history records within an inclusive UTC time range."""

    return [
        HistoryRecord.model_validate(record)
        for record in MOCK_HISTORY
        if record["location_id"] == query.location_id
        and query.start <= record["timestamp_utc"] <= query.end
    ]


@app.get("/statistics", response_model=StatisticsResponse)
def statistics(query: Annotated[StatisticsQuery, Query()]) -> StatisticsResponse:
    """Return the mock PM2.5 value for the requested timestamp plus 24 hours."""

    prediction = predict_air_quality(query.location_id, query.timestamp_utc)
    return StatisticsResponse(
        location_id=query.location_id,
        timestamp_utc=query.timestamp_utc,
        prediction_timestamp_utc=prediction.prediction_timestamp_utc,
        pm25_t_plus24=prediction.pm2_5_ug_m3,
    )


@app.post("/predict", response_model=PredictionResponse)
def predict(request: PredictionRequest) -> PredictionResponse:
    """Return the service's mock prediction for the requested location."""

    return predict_air_quality(request.location_id, request.timestamp_utc)
