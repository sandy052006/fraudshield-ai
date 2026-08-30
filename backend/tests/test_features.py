"""
tests/test_features.py
======================
Unit tests for feature extraction pipeline.
"""
import numpy as np
import pytest
from ml.features import extract_features, FEATURE_NAMES, country_risk_tier


BASE_TX = {
    "amount": 100.0, "currency": "USD", "merchant_category": "Grocery",
    "card_brand": "VISA", "country": "US",
    "timestamp": "2024-03-15T14:00:00Z",
    "merchant_name": "Market", "city": "New York",
    "account_id": "ACC-001", "card_last4": "1234", "status": "approved",
}


def test_feature_vector_length():
    features = extract_features(BASE_TX)
    assert len(features) == len(FEATURE_NAMES)


def test_feature_names_unique():
    assert len(FEATURE_NAMES) == len(set(FEATURE_NAMES))


def test_feature_vector_no_nan():
    features = extract_features(BASE_TX)
    assert not np.any(np.isnan(features))


def test_log_amount_positive():
    features = extract_features(BASE_TX)
    log_amt_idx = FEATURE_NAMES.index("log_amount")
    assert features[log_amt_idx] > 0


def test_us_country_risk_zero():
    tier = country_risk_tier("US")
    assert tier == 0


def test_nigeria_country_risk_high():
    tier = country_risk_tier("NG")
    assert tier >= 3


def test_hour_cyclical_encoding():
    features = extract_features(BASE_TX)
    sin_idx = FEATURE_NAMES.index("hour_sin")
    cos_idx = FEATURE_NAMES.index("hour_cos")
    # sin^2 + cos^2 should be close to 1
    assert abs(features[sin_idx]**2 + features[cos_idx]**2 - 1.0) < 0.001


def test_crypto_category_one_hot():
    tx = {**BASE_TX, "merchant_category": "Crypto Exchange"}
    features = extract_features(tx)
    cat_idx = FEATURE_NAMES.index("cat_Crypto_Exchange")
    assert features[cat_idx] == 1.0


def test_visa_card_brand_one_hot():
    features = extract_features(BASE_TX)
    visa_idx = FEATURE_NAMES.index("brand_VISA")
    assert features[visa_idx] == 1.0


def test_unknown_country_handled():
    tx = {**BASE_TX, "country": "ZZ"}
    features = extract_features(tx)
    # Should not raise, country_risk = 0
    assert not np.any(np.isnan(features))
