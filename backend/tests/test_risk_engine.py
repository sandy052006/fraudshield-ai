"""
tests/test_risk_engine.py
=========================
Unit tests for the hybrid risk scoring engine.
"""
import pytest
from ml.risk_engine import score_transaction, RiskSignal


BASE_TX = {
    "amount": 150.0,
    "currency": "USD",
    "merchant_category": "Grocery",
    "card_brand": "VISA",
    "country": "US",
    "timestamp": "2024-03-15T14:00:00Z",
    "merchant_name": "Market",
    "city": "New York",
    "account_id": "ACC-001",
    "card_last4": "1234",
    "status": "approved",
}


def test_score_returns_required_keys():
    result = score_transaction(BASE_TX, fraud_prob=0.1)
    assert "composite_score" in result
    assert "risk_level" in result
    assert "signals" in result
    assert "primary_reason" in result


def test_low_risk_transaction():
    result = score_transaction(BASE_TX, fraud_prob=0.05)
    assert result["risk_level"] in ("low", "medium")
    assert result["composite_score"] < 50


def test_crypto_exchange_triggers_high_risk():
    tx = {**BASE_TX, "merchant_category": "Crypto Exchange", "amount": 2000.0}
    result = score_transaction(tx, fraud_prob=0.6)
    signals = {s["key"]: s for s in result["signals"]}
    assert signals.get("merchant_risk", {}).get("triggered") is True


def test_late_night_trigger():
    tx = {**BASE_TX, "timestamp": "2024-03-15T02:30:00Z"}
    result = score_transaction(tx, fraud_prob=0.1)
    signals = {s["key"]: s for s in result["signals"]}
    assert signals.get("late_night", {}).get("triggered") is True


def test_high_risk_country_trigger():
    tx = {**BASE_TX, "country": "NG"}
    result = score_transaction(tx, fraud_prob=0.1)
    signals = {s["key"]: s for s in result["signals"]}
    assert signals.get("country_risk", {}).get("triggered") is True


def test_declined_status_trigger():
    tx = {**BASE_TX, "status": "declined"}
    result = score_transaction(tx, fraud_prob=0.1)
    signals = {s["key"]: s for s in result["signals"]}
    assert signals.get("declined_tx", {}).get("triggered") is True


def test_composite_score_range():
    tx = {**BASE_TX, "merchant_category": "Crypto Exchange", "country": "NG",
          "timestamp": "2024-03-15T02:30:00Z", "amount": 5000.0}
    result = score_transaction(tx, fraud_prob=0.9)
    assert 0 <= result["composite_score"] <= 100


def test_wire_transfer_signal():
    tx = {**BASE_TX, "merchant_category": "Wire Transfer", "amount": 9500.0}
    result = score_transaction(tx, fraud_prob=0.3)
    assert result["composite_score"] > 30


def test_score_increases_with_fraud_prob():
    result_low = score_transaction(BASE_TX, fraud_prob=0.1)
    result_high = score_transaction(BASE_TX, fraud_prob=0.9)
    assert result_high["composite_score"] > result_low["composite_score"]
