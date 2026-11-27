"""Smoke tests for the public API contract."""

import asyncio
from typing import Any

import httpx

from backend.main import app


def send_request(method: str, path: str, **kwargs: Any) -> httpx.Response:
    """Send one request directly to the ASGI application."""

    async def request_app() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport,
            base_url="http://testserver",
        ) as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(request_app())


def test_health_reports_ok() -> None:
    response = send_request("GET", "/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_predict_reports_not_implemented() -> None:
    response = send_request("POST", "/predict", json={"location_id": "L01"})

    assert response.status_code == 501
    assert response.json() == {"detail": "Prediction is not implemented yet."}


def test_predict_rejects_empty_location_id() -> None:
    response = send_request("POST", "/predict", json={"location_id": ""})

    assert response.status_code == 422
