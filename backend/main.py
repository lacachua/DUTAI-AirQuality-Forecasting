"""Minimal FastAPI application for the project skeleton."""
from backend.history import router as history_router
from backend.statistics import router as statistics_router

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from backend.schemas import PredictionRequest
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


@app.post("/predict", status_code=status.HTTP_501_NOT_IMPLEMENTED)
def predict(_: PredictionRequest) -> None:
    """Reserve the prediction route until a trained model is available."""

    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Prediction is not implemented yet.",
    )
