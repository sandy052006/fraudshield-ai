"""
tests/conftest.py
=================
Shared test fixtures for FraudShield AI backend tests (Phase 12).
"""
import asyncio
import pytest
from fastapi.testclient import TestClient
from httpx import AsyncClient, ASGITransport

from main import app


@pytest.fixture(scope="session")
def client():
    """Synchronous test client."""
    with TestClient(app) as c:
        yield c


@pytest.fixture
async def async_client():
    """Async HTTPX client."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac


@pytest.fixture
def sample_transaction():
    """A complete valid transaction dict for prediction tests."""
    return {
        "amount": 1200.00,
        "currency": "USD",
        "merchant_category": "Crypto Exchange",
        "card_brand": "VISA",
        "country": "NG",
        "timestamp": "2024-03-15T02:30:00Z",
        "merchant_name": "CryptoPro Exchange",
        "city": "Lagos",
        "account_id": "ACC-TEST-001",
        "card_last4": "9999",
        "status": "approved",
    }


@pytest.fixture
def low_risk_transaction():
    """A typical low-risk transaction."""
    return {
        "amount": 45.00,
        "currency": "USD",
        "merchant_category": "Grocery",
        "card_brand": "VISA",
        "country": "US",
        "timestamp": "2024-03-15T13:00:00Z",
        "merchant_name": "Whole Foods Market",
        "city": "New York",
        "account_id": "ACC-TEST-002",
        "card_last4": "1234",
        "status": "approved",
    }
