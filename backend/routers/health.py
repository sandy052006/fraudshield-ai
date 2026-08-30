from datetime import datetime, timezone

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()


class HealthResponse(BaseModel):
    status: str
    version: str
    timestamp: str
    environment: str


@router.get("/health", response_model=HealthResponse)
async def health_check():
    """Returns the current health status of the FraudShield AI API."""
    import os

    return HealthResponse(
        status="ok",
        version=os.getenv("API_VERSION", "1.0.0"),
        timestamp=datetime.now(timezone.utc).isoformat(),
        environment=os.getenv("APP_ENV", "development"),
    )
