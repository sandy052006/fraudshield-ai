"""
routers/alerts.py
=================
Alert feed — high-risk transactions surfaced by the ML model.

Endpoints
---------
GET  /alerts                — paginated alert feed (model-scored high-risk txs)
GET  /alerts/summary        — aggregate counts by severity
GET  /alerts/model-info     — model metadata (metrics, feature importances)
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from ml.predictor import (
    fraud_threshold,
    get_meta,
    is_model_ready,
    predict_proba_batch,
    score_to_risk,
)

router = APIRouter(prefix="/alerts", tags=["Alerts"])

# ── Data source (same JSON the transactions router uses) ─────────────────────
DATA_PATH = Path(__file__).parent.parent / "data" / "transactions.json"


@lru_cache(maxsize=1)
def _load_data() -> list[dict]:
    if not DATA_PATH.exists():
        raise RuntimeError("Transaction data not found. Run seed_transactions.py first.")
    with open(DATA_PATH, encoding="utf-8") as fh:
        return json.load(fh)


# ── Severity mapping ──────────────────────────────────────────────────────────
def _severity(prob: float) -> str:
    if prob >= 0.75:
        return "critical"
    if prob >= 0.55:
        return "high"
    if prob >= 0.40:
        return "medium"
    return "low"


# ── Pydantic models ───────────────────────────────────────────────────────────
class Alert(BaseModel):
    id: str
    transaction_id: str
    timestamp: str
    merchant_name: str
    merchant_category: str
    amount: float
    currency: str
    country: str
    city: str
    account_id: str
    card_brand: str
    card_last4: str
    fraud_prob: float          # 0–1 raw model probability
    risk_score: int            # 0–100 display score
    severity: str              # critical | high | medium | low
    is_fraud: bool             # ground-truth label
    status: str                # original transaction status


class AlertListResponse(BaseModel):
    items: list[Alert]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_prev: bool


class AlertSummary(BaseModel):
    total_alerts: int
    critical_count: int
    high_count: int
    medium_count: int
    model_ready: bool
    fraud_threshold: float


class ModelInfo(BaseModel):
    model_type: str
    trained_at: str
    train_samples: int
    test_samples: int
    feature_count: int
    metrics: dict
    top_features: list[dict]
    fraud_threshold: float


# ── Helpers ───────────────────────────────────────────────────────────────────
def _build_alerts(threshold: Optional[float] = None) -> list[Alert]:
    """
    Score all transactions with the ML model, return those above threshold
    sorted by fraud_prob descending.
    """
    if not is_model_ready():
        return []

    data = _load_data()
    thr = threshold if threshold is not None else fraud_threshold()

    probs = predict_proba_batch(data)

    alerts: list[Alert] = []
    for tx, prob in zip(data, probs):
        if prob < thr:
            continue
        alerts.append(
            Alert(
                id=f"ALT-{tx['id']}",
                transaction_id=tx["id"],
                timestamp=tx["timestamp"],
                merchant_name=tx["merchant_name"],
                merchant_category=tx["merchant_category"],
                amount=tx["amount"],
                currency=tx["currency"],
                country=tx["country"],
                city=tx["city"],
                account_id=tx["account_id"],
                card_brand=tx["card_brand"],
                card_last4=tx["card_last4"],
                fraud_prob=round(prob, 4),
                risk_score=score_to_risk(prob),
                severity=_severity(prob),
                is_fraud=tx["is_fraud"],
                status=tx["status"],
            )
        )

    alerts.sort(key=lambda a: a.fraud_prob, reverse=True)
    return alerts


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/summary", response_model=AlertSummary)
async def get_alert_summary(
    threshold: float = Query(0.40, ge=0.0, le=1.0, description="Fraud probability threshold"),
) -> AlertSummary:
    """Return aggregate alert counts by severity."""
    if not is_model_ready():
        return AlertSummary(
            total_alerts=0,
            critical_count=0,
            high_count=0,
            medium_count=0,
            model_ready=False,
            fraud_threshold=threshold,
        )

    alerts = _build_alerts(threshold)
    return AlertSummary(
        total_alerts=len(alerts),
        critical_count=sum(1 for a in alerts if a.severity == "critical"),
        high_count=sum(1 for a in alerts if a.severity == "high"),
        medium_count=sum(1 for a in alerts if a.severity == "medium"),
        model_ready=True,
        fraud_threshold=threshold,
    )


@router.get("/model-info", response_model=ModelInfo)
async def get_model_info() -> ModelInfo:
    """Return ML model metadata and evaluation metrics."""
    if not is_model_ready():
        raise HTTPException(status_code=503, detail="Model not yet trained. Run python ml/train.py")
    meta = get_meta()
    if not meta:
        raise HTTPException(status_code=503, detail="Model metadata unavailable.")
    return ModelInfo(
        model_type=meta.get("model_type", "RandomForestClassifier"),
        trained_at=meta.get("trained_at", "unknown"),
        train_samples=meta.get("train_samples", 0),
        test_samples=meta.get("test_samples", 0),
        feature_count=meta.get("feature_count", 0),
        metrics=meta.get("metrics", {}),
        top_features=meta.get("top_features", []),
        fraud_threshold=meta.get("fraud_threshold", 0.40),
    )


@router.get("", response_model=AlertListResponse)
async def list_alerts(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    severity: Optional[str] = Query(None, description="Filter: critical | high | medium | low"),
    threshold: float = Query(0.40, ge=0.0, le=1.0),
    sort_by: Literal["fraud_prob", "amount", "timestamp"] = Query("fraud_prob"),
    sort_dir: Literal["asc", "desc"] = Query("desc"),
) -> AlertListResponse:
    """Return a paginated, filtered list of ML-flagged alerts."""
    if not is_model_ready():
        return AlertListResponse(
            items=[],
            total=0,
            page=page,
            page_size=page_size,
            total_pages=1,
            has_next=False,
            has_prev=False,
        )

    alerts = _build_alerts(threshold)

    # Severity filter
    if severity:
        alerts = [a for a in alerts if a.severity == severity]

    # Sort
    reverse = sort_dir == "desc"
    if sort_by == "fraud_prob":
        alerts.sort(key=lambda a: a.fraud_prob, reverse=reverse)
    elif sort_by == "amount":
        alerts.sort(key=lambda a: a.amount, reverse=reverse)
    elif sort_by == "timestamp":
        alerts.sort(key=lambda a: a.timestamp, reverse=reverse)

    total = len(alerts)
    total_pages = max(1, (total + page_size - 1) // page_size)
    start = (page - 1) * page_size
    items = alerts[start: start + page_size]

    return AlertListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        has_next=page < total_pages,
        has_prev=page > 1,
    )
