"""Minimal FastAPI application for the project skeleton."""
from backend.history import router as history_router
from backend.statistics import router as statistics_router

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.mock_data import MOCK_LOCATIONS
from backend.predict import predict_air_quality
from backend.schemas import (
    LocationResponse,
    PredictionRequest,
    PredictionResponse,
)
from configs.settings import FRONTEND_ORIGIN


app = FastAPI(title="Air Quality Forecasting API", version="0.1.0")
app.include_router(history_router)
app.include_router(statistics_router)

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


@app.post("/predict", response_model=PredictionResponse)
def predict(request: PredictionRequest) -> PredictionResponse:
    """Return the service's mock prediction for the requested location."""

    return predict_air_quality(request.location_id, request.timestamp_utc)
