"""Pydantic schemas for the API contract."""

from pydantic import BaseModel, Field


class PredictionRequest(BaseModel):
    """Minimal placeholder input for the future prediction endpoint."""

    location_id: str = Field(min_length=1, examples=["L01"])
