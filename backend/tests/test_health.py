"""
tests/test_health.py
====================
Health endpoint tests.
"""
import pytest
from fastapi.testclient import TestClient


def test_health_ok(client: TestClient):
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"


def test_health_has_version(client: TestClient):
    resp = client.get("/health")
    assert "version" in resp.json()


def test_root_ok(client: TestClient):
    resp = client.get("/")
    assert resp.status_code == 200
    data = resp.json()
    assert "FraudShield" in data.get("service", "")


def test_docs_available(client: TestClient):
    resp = client.get("/docs")
    assert resp.status_code == 200
