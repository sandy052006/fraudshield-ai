"""
ml/features.py
==============
Feature engineering shared between training and inference.
Converts a raw transaction dict into a numeric feature vector.
"""

from __future__ import annotations

import math
from typing import Any

import numpy as np

# ── Categorical vocabularies (must match the training data) ──────────────────

MERCHANT_CATEGORIES = [
    "Grocery", "Restaurant", "Gas Station", "Online Retail", "Electronics",
    "Travel", "Hotel", "Healthcare", "Entertainment", "Utilities",
    "ATM Withdrawal", "Clothing", "Jewelry", "Crypto Exchange", "Wire Transfer",
]

CARD_BRANDS = ["VISA", "MC", "AMEX", "DISC"]

# Country risk tiers (0 = lowest risk, 4 = highest risk)
_HIGH_RISK = {"NG", "RO", "UA", "PK", "BD", "VN", "GH", "PH"}
_MED_HIGH   = {"BR", "MX", "AR", "ZA", "KE", "IN"}
_MEDIUM     = {"PL", "IT", "ES", "PT", "GR"}
_LOW_MED    = {"DE", "FR", "NL", "SE", "NO", "CH", "JP", "SG", "AU", "CA", "GB"}
# Everything else (including US) maps to 0


def country_risk_tier(country: str) -> int:
    if country in _HIGH_RISK:  return 4
    if country in _MED_HIGH:   return 3
    if country in _MEDIUM:     return 2
    if country in _LOW_MED:    return 1
    return 0


# ── Feature extraction ────────────────────────────────────────────────────────

FEATURE_NAMES: list[str] = (
    ["log_amount", "hour_sin", "hour_cos", "country_risk"]
    + [f"cat_{c.replace(' ', '_')}" for c in MERCHANT_CATEGORIES]
    + [f"brand_{b}" for b in CARD_BRANDS]
)


def extract_features(tx: dict[str, Any]) -> np.ndarray:
    """
    Convert a transaction dict into a 1-D numpy feature array.

    Parameters
    ----------
    tx : dict
        Must contain: amount, timestamp (ISO), merchant_category,
        card_brand, country.

    Returns
    -------
    np.ndarray of shape (len(FEATURE_NAMES),)
    """
    # Continuous
    log_amount = math.log1p(max(float(tx.get("amount", 1)), 0))

    # Cyclical hour encoding
    from datetime import datetime
    try:
        ts = datetime.fromisoformat(tx["timestamp"].replace("Z", "+00:00"))
        hour = ts.hour
    except Exception:
        hour = 12
    hour_sin = math.sin(2 * math.pi * hour / 24)
    hour_cos = math.cos(2 * math.pi * hour / 24)

    country_risk = country_risk_tier(tx.get("country", ""))

    # One-hot: merchant category
    cat_ohe = [
        1.0 if tx.get("merchant_category") == c else 0.0
        for c in MERCHANT_CATEGORIES
    ]

    # One-hot: card brand
    brand_ohe = [
        1.0 if tx.get("card_brand") == b else 0.0
        for b in CARD_BRANDS
    ]

    return np.array(
        [log_amount, hour_sin, hour_cos, float(country_risk)]
        + cat_ohe
        + brand_ohe,
        dtype=np.float32,
    )


def extract_features_batch(txs: list[dict[str, Any]]) -> np.ndarray:
    """Extract features for a batch of transactions. Returns shape (N, F)."""
    return np.vstack([extract_features(t) for t in txs])
