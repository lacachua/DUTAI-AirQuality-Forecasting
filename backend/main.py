"""Minimal FastAPI application for the project skeleton."""

from datetime import timedelta

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.mock_data import MOCK_PREDICTIONS
from backend.schemas import PredictionRequest, PredictionResponse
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


@app.post("/predict", response_model=PredictionResponse)
def predict(request: PredictionRequest) -> PredictionResponse:
    """Return a deterministic mock prediction 24 hours after the input time."""

    return PredictionResponse(
        location_id=request.location_id,
        prediction_timestamp_utc=request.timestamp_utc + timedelta(hours=24),
        **MOCK_PREDICTIONS[request.location_id],
    )
