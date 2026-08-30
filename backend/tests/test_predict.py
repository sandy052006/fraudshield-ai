"""
tests/test_predict.py
=====================
Tests for the /predict endpoint with SHAP (Phase 5 + Phase 12).
"""
import pytest
from fastapi.testclient import TestClient


def test_predict_requires_model(client: TestClient, sample_transaction):
    """Predict should either succeed or 503 if model not trained."""
    resp = client.post("/predict", json=sample_transaction)
    assert resp.status_code in (200, 503)


def test_predict_response_shape(client: TestClient, sample_transaction):
    resp = client.post("/predict", json=sample_transaction)
    if resp.status_code == 503:
        pytest.skip("Model not trained — run python ml/train.py")
    data = resp.json()
    assert "fraud_prob" in data
    assert "risk_score" in data
    assert "fraud_flag" in data
    assert "severity" in data
    assert 0.0 <= data["fraud_prob"] <= 1.0
    assert 0 <= data["risk_score"] <= 100


def test_predict_shap_included(client: TestClient, sample_transaction):
    resp = client.post("/predict", json={**sample_transaction, "include_shap": True})
    if resp.status_code == 503:
        pytest.skip("Model not trained")
    data = resp.json()
    # shap_breakdown may be empty list if SHAP not installed, but field should exist
    assert "shap_breakdown" in data


def test_predict_risk_signals_included(client: TestClient, sample_transaction):
    resp = client.post("/predict", json={**sample_transaction, "include_risk_signals": True})
    if resp.status_code == 503:
        pytest.skip("Model not trained")
    data = resp.json()
    assert "risk_signals" in data


def test_predict_low_risk(client: TestClient, low_risk_transaction):
    resp = client.post("/predict", json=low_risk_transaction)
    if resp.status_code == 503:
        pytest.skip("Model not trained")
    data = resp.json()
    # Grocery in US during daytime should be low-medium risk
    assert data["severity"] in ("low", "medium")


def test_predict_high_risk_crypto_nigeria(client: TestClient, sample_transaction):
    """Crypto Exchange in Nigeria at 2am should be high/critical risk."""
    resp = client.post("/predict", json=sample_transaction)
    if resp.status_code == 503:
        pytest.skip("Model not trained")
    data = resp.json()
    assert data["severity"] in ("high", "critical")
    assert data["risk_score"] >= 40


def test_predict_missing_field(client: TestClient):
    resp = client.post("/predict", json={"amount": 100})
    assert resp.status_code == 422


def test_predict_negative_amount(client: TestClient, sample_transaction):
    bad = {**sample_transaction, "amount": -10}
    resp = client.post("/predict", json=bad)
    assert resp.status_code == 422
