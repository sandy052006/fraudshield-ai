"""
routers/predict.py
==================
Single-transaction fraud prediction with SHAP explainability (Phases 4 & 5).

Endpoint
--------
POST /predict   — score a single transaction with ML + SHAP breakdown
"""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ml.predictor import fraud_threshold, is_model_ready, predict_proba, score_to_risk
from ml.explainer import explain_transaction
from ml.risk_engine import score_transaction

router = APIRouter(prefix="/predict", tags=["Predict"])


# ── Models ────────────────────────────────────────────────────────────────────

class PredictRequest(BaseModel):
    amount: float = Field(..., ge=0, description="Transaction amount")
    currency: str = Field("USD", description="ISO 4217 currency code")
    merchant_category: str = Field(..., description="Merchant category string")
    card_brand: str = Field(..., description="VISA | MC | AMEX | DISC")
    country: str = Field(..., description="2-letter ISO country code")
    timestamp: str = Field(..., description="ISO-8601 timestamp")
    merchant_name: Optional[str] = None
    city: Optional[str] = None
    account_id: Optional[str] = None
    card_last4: Optional[str] = None
    status: Optional[str] = "approved"
    include_shap: bool = Field(True, description="Include SHAP feature attribution")
    include_risk_signals: bool = Field(True, description="Include rule-based risk signal breakdown")


class ShapFeature(BaseModel):
    feature: str
    shap_value: float
    feature_value: float
    direction: str  # "fraud" | "safe"


class RiskSignalDetail(BaseModel):
    key: str
    label: str
    score: float
    triggered: bool
    reason: str
    weight: float


class PredictResponse(BaseModel):
    fraud_prob: float
    risk_score: int
    fraud_flag: bool
    severity: str
    threshold_used: float
    composite_score: Optional[int] = None
    risk_level: Optional[str] = None
    primary_reason: Optional[str] = None
    shap_breakdown: Optional[list[ShapFeature]] = None
    risk_signals: Optional[list[RiskSignalDetail]] = None


# ── Helper ────────────────────────────────────────────────────────────────────

def _severity(prob: float) -> str:
    if prob >= 0.75: return "critical"
    if prob >= 0.55: return "high"
    if prob >= 0.40: return "medium"
    return "low"


# ── Endpoint ──────────────────────────────────────────────────────────────────

@router.post("", response_model=PredictResponse)
async def predict(req: PredictRequest) -> PredictResponse:
    """Score a single transaction with ML model, SHAP attribution, and risk signals."""
    if not is_model_ready():
        raise HTTPException(
            status_code=503,
            detail="Model not trained. Run: python ml/train.py (from backend/)",
        )

    tx_dict = req.model_dump(exclude={"include_shap", "include_risk_signals"})
    prob = predict_proba(tx_dict)
    threshold = fraud_threshold()

    # SHAP breakdown
    shap_data = None
    if req.include_shap:
        raw_shap = explain_transaction(tx_dict)
        shap_data = [ShapFeature(**s) for s in raw_shap]

    # Risk signal breakdown
    risk_data = None
    composite = None
    risk_level = None
    primary_reason = None
    if req.include_risk_signals:
        scored = score_transaction(tx_dict, fraud_prob=prob)
        composite = scored["composite_score"]
        risk_level = scored["risk_level"]
        primary_reason = scored["primary_reason"]
        risk_data = [RiskSignalDetail(**s) for s in scored["signals"]]

    return PredictResponse(
        fraud_prob=round(prob, 4),
        risk_score=score_to_risk(prob),
        fraud_flag=prob >= threshold,
        severity=_severity(prob),
        threshold_used=threshold,
        composite_score=composite,
        risk_level=risk_level,
        primary_reason=primary_reason,
        shap_breakdown=shap_data,
        risk_signals=risk_data,
    )
