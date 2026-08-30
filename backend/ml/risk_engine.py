"""
ml/risk_engine.py
=================
Hybrid Rule-Based + ML Risk Scoring Engine.

Produces a composite risk score (0–100) for any transaction, composed of:
  1. Named rule signals — each produces a sub-score and human-readable reason
  2. ML model fraud probability — weighted into the composite
  3. Composite weighting — rules and ML combined

Each signal is returned so the frontend can show a full breakdown.

Signal catalogue
----------------
  high_amount          — unusually large amount (top 5% for that category)
  late_night_txn       — 00:00–05:00 local time
  high_risk_country    — country risk tier 3-4
  crypto_wire          — Crypto Exchange or Wire Transfer category
  atm_withdrawal       — ATM Withdrawal category
  ml_model             — Random Forest fraud probability
  high_risk_card       — AMEX / no brand match (rare)
  declined_status      — transaction was already declined
"""

from __future__ import annotations

import math
from datetime import datetime
from typing import Any

from ml.features import country_risk_tier

# ── Category amount thresholds (95th-pct approximate from synthetic data) ─────
# These are per-category upper "normal" bounds; anything above triggers signal
_CAT_THRESHOLDS: dict[str, float] = {
    "Grocery":        450,
    "Restaurant":     320,
    "Gas Station":    200,
    "Online Retail":  800,
    "Electronics":   2500,
    "Travel":        3500,
    "Hotel":         1800,
    "Healthcare":    1500,
    "Entertainment":  500,
    "Utilities":      400,
    "ATM Withdrawal": 800,
    "Clothing":       600,
    "Jewelry":       4000,
    "Crypto Exchange":1200,
    "Wire Transfer":  5000,
}
_DEFAULT_THRESHOLD = 1000.0


# ── Signal definition ─────────────────────────────────────────────────────────

class RiskSignal:
    """One named risk signal with a score contribution and human reason."""

    __slots__ = ("key", "label", "score", "triggered", "reason", "weight")

    def __init__(
        self,
        key: str,
        label: str,
        score: float,        # 0–100 signal sub-score
        triggered: bool,
        reason: str,
        weight: float = 1.0,
    ) -> None:
        self.key = key
        self.label = label
        self.score = round(score, 1)
        self.triggered = triggered
        self.reason = reason
        self.weight = weight

    def to_dict(self) -> dict:
        return {
            "key": self.key,
            "label": self.label,
            "score": self.score,
            "triggered": self.triggered,
            "reason": self.reason,
            "weight": self.weight,
        }


# ── Individual signal evaluators ──────────────────────────────────────────────

def _signal_amount(tx: dict[str, Any]) -> RiskSignal:
    amount = float(tx.get("amount", 0))
    cat = tx.get("merchant_category", "")
    threshold = _CAT_THRESHOLDS.get(cat, _DEFAULT_THRESHOLD)
    ratio = amount / threshold if threshold > 0 else 1.0
    triggered = ratio > 1.0
    score = min(100, max(0, (ratio - 1.0) * 60)) if triggered else 0.0
    reason = (
        f"Amount ${amount:,.2f} is {ratio:.1f}× the typical {cat} limit (${threshold:,.0f})"
        if triggered
        else f"Amount ${amount:,.2f} is within normal range for {cat}"
    )
    return RiskSignal("high_amount", "Unusual Amount", score, triggered, reason, weight=1.2)


def _signal_time(tx: dict[str, Any]) -> RiskSignal:
    try:
        ts = datetime.fromisoformat(tx["timestamp"].replace("Z", "+00:00"))
        hour = ts.hour
    except Exception:
        hour = 12
    triggered = 0 <= hour < 5
    score = 55.0 if triggered else 0.0
    reason = (
        f"Transaction at {hour:02d}:00 — late-night activity (00:00–05:00) is high-risk"
        if triggered
        else f"Transaction at {hour:02d}:00 — within normal hours"
    )
    return RiskSignal("late_night", "Late-Night Transaction", score, triggered, reason, weight=0.8)


def _signal_country(tx: dict[str, Any]) -> RiskSignal:
    country = tx.get("country", "")
    tier = country_risk_tier(country)
    tier_labels = {0: "Very Low", 1: "Low", 2: "Medium", 3: "High", 4: "Very High"}
    triggered = tier >= 3
    score = {0: 0, 1: 5, 2: 20, 3: 55, 4: 80}.get(tier, 0)
    reason = (
        f"Country {country!r} has {tier_labels[tier]} fraud risk (tier {tier}/4)"
    )
    return RiskSignal("high_risk_country", "High-Risk Country", float(score), triggered, reason, weight=1.0)


def _signal_category(tx: dict[str, Any]) -> RiskSignal:
    cat = tx.get("merchant_category", "")
    is_crypto = cat == "Crypto Exchange"
    is_wire = cat == "Wire Transfer"
    triggered = is_crypto or is_wire
    score = 70.0 if is_crypto else (60.0 if is_wire else 0.0)
    reason = (
        f"Merchant category '{cat}' is heavily associated with fraud in this dataset"
        if triggered
        else f"Merchant category '{cat}' has normal risk profile"
    )
    return RiskSignal("crypto_wire", "High-Risk Merchant Category", score, triggered, reason, weight=1.3)


def _signal_atm(tx: dict[str, Any]) -> RiskSignal:
    cat = tx.get("merchant_category", "")
    triggered = cat == "ATM Withdrawal"
    score = 35.0 if triggered else 0.0
    reason = (
        "ATM Withdrawals have elevated fraud risk — common in card-present skimming attacks"
        if triggered
        else f"Not an ATM withdrawal"
    )
    return RiskSignal("atm_withdrawal", "ATM Withdrawal", score, triggered, reason, weight=0.7)


def _signal_status(tx: dict[str, Any]) -> RiskSignal:
    status = tx.get("status", "")
    triggered = status == "declined"
    score = 45.0 if triggered else 0.0
    reason = (
        "Transaction was declined — repeated declined attempts are a fraud pattern"
        if triggered
        else f"Transaction status is '{status}'"
    )
    return RiskSignal("declined_status", "Declined Transaction", score, triggered, reason, weight=0.6)


def _signal_ml(fraud_prob: float) -> RiskSignal:
    """Wrap the ML model probability as a named signal."""
    triggered = fraud_prob >= 0.40
    score = round(fraud_prob * 100, 1)
    reason = (
        f"ML model assigns {fraud_prob*100:.1f}% fraud probability "
        f"(Random Forest, ROC-AUC 0.779)"
    )
    return RiskSignal("ml_model", "ML Fraud Model", score, triggered, reason, weight=2.0)


# ── Composite scorer ──────────────────────────────────────────────────────────

_ALL_SIGNAL_BUILDERS = [
    _signal_amount,
    _signal_time,
    _signal_country,
    _signal_category,
    _signal_atm,
    _signal_status,
]


def score_transaction(tx: dict[str, Any], fraud_prob: float | None = None) -> dict:
    """
    Compute a composite risk score with full signal breakdown.

    Parameters
    ----------
    tx          : raw transaction dict
    fraud_prob  : pre-computed ML probability (optional; if None the ML signal
                  is omitted from the breakdown)

    Returns
    -------
    dict with keys:
      composite_score  int   0–100 weighted composite
      signals          list  [{key, label, score, triggered, reason, weight}, …]
      risk_level       str   low | medium | high | critical
      primary_reason   str   top triggered signal reason
    """
    signals: list[RiskSignal] = [b(tx) for b in _ALL_SIGNAL_BUILDERS]

    if fraud_prob is not None:
        signals.append(_signal_ml(fraud_prob))

    # Weighted average of triggered signals + small baseline from untriggered
    total_weight = sum(s.weight for s in signals)
    weighted_sum = sum(s.score * s.weight for s in signals)
    composite = (weighted_sum / total_weight) if total_weight > 0 else 0.0

    # Apply a slight boost when multiple signals fire simultaneously
    n_triggered = sum(1 for s in signals if s.triggered)
    if n_triggered >= 3:
        composite = min(100, composite * 1.15)
    elif n_triggered >= 2:
        composite = min(100, composite * 1.07)

    composite_score = min(100, max(0, round(composite)))

    # Risk level thresholds
    if composite_score >= 70:
        risk_level = "critical"
    elif composite_score >= 50:
        risk_level = "high"
    elif composite_score >= 30:
        risk_level = "medium"
    else:
        risk_level = "low"

    # Primary reason = top-scored triggered signal
    triggered = [s for s in signals if s.triggered]
    triggered.sort(key=lambda s: s.score * s.weight, reverse=True)
    primary_reason = triggered[0].reason if triggered else "No significant risk signals detected."

    return {
        "composite_score": composite_score,
        "risk_level": risk_level,
        "primary_reason": primary_reason,
        "signals": [s.to_dict() for s in signals],
        "n_triggered": n_triggered,
    }
