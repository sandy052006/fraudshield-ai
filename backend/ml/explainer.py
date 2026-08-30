"""
ml/explainer.py
===============
SHAP TreeExplainer wrapper for the FraudShield Random Forest model.
Provides per-transaction feature attribution breakdown (Phase 5).
"""
from __future__ import annotations

from typing import Any

_explainer = None
_shap_available = None


def _check_shap() -> bool:
    global _shap_available
    if _shap_available is None:
        try:
            import shap  # noqa: F401
            _shap_available = True
        except ImportError:
            _shap_available = False
    return _shap_available


def _get_explainer():
    global _explainer
    if _explainer is not None:
        return _explainer
    if not _check_shap():
        return None
    try:
        import shap
        from ml.predictor import _load, _pipeline
        _load()
        rf = _pipeline.named_steps["clf"]
        _explainer = shap.TreeExplainer(rf)
    except Exception as e:
        print(f"[SHAP] Could not initialize explainer: {e}")
        _explainer = None
    return _explainer


def explain_transaction(tx: dict[str, Any]) -> list[dict]:
    """
    Returns top SHAP feature contributions for a transaction.

    Returns
    -------
    list of dicts with keys: feature, shap_value, feature_value, direction
    Sorted by |shap_value| descending (most impactful first).
    Empty list if SHAP is unavailable or fails.
    """
    try:
        from ml.predictor import _load, _pipeline
        from ml.features import extract_features, FEATURE_NAMES

        _load()
        explainer = _get_explainer()
        if explainer is None:
            return _rule_fallback(tx)

        features = extract_features(tx).reshape(1, -1)
        scaled = _pipeline.named_steps["scaler"].transform(features)
        shap_values = explainer.shap_values(scaled)

        # Binary classification: shap_values is [legit_shap, fraud_shap]
        fraud_shap = (
            shap_values[1][0] if isinstance(shap_values, list) else shap_values[0]
        )

        result = []
        for name, sv, fv in zip(FEATURE_NAMES, fraud_shap, features[0]):
            result.append({
                "feature": name,
                "shap_value": round(float(sv), 4),
                "feature_value": round(float(fv), 4),
                "direction": "fraud" if sv > 0 else "safe",
            })

        result.sort(key=lambda x: abs(x["shap_value"]), reverse=True)
        return result[:12]

    except Exception as e:
        print(f"[SHAP] explain_transaction failed: {e}")
        return _rule_fallback(tx)


def _rule_fallback(tx: dict[str, Any]) -> list[dict]:
    """
    Rule-based attribution when SHAP is unavailable.
    Mirrors the risk engine signal logic as approximate attributions.
    """
    import math
    from ml.features import country_risk_tier

    results = []

    # Amount signal
    amount = float(tx.get("amount", 0))
    log_amt = math.log1p(amount)
    amt_sv = round((log_amt - 5.0) * 0.05, 4)  # approx centered on median
    results.append({"feature": "log_amount", "shap_value": amt_sv, "feature_value": round(log_amt, 4), "direction": "fraud" if amt_sv > 0 else "safe"})

    # Country risk
    cr = float(country_risk_tier(tx.get("country", "")))
    cr_sv = round(cr * 0.03, 4)
    results.append({"feature": "country_risk", "shap_value": cr_sv, "feature_value": cr, "direction": "fraud" if cr_sv > 0 else "safe"})

    # Category signals
    cat = tx.get("merchant_category", "")
    cat_scores = {"Crypto Exchange": 0.25, "Wire Transfer": 0.20, "ATM Withdrawal": 0.10}
    for cat_name, score in cat_scores.items():
        sv = score if cat == cat_name else -0.01
        results.append({"feature": f"cat_{cat_name.replace(' ', '_')}", "shap_value": round(sv, 4), "feature_value": 1.0 if cat == cat_name else 0.0, "direction": "fraud" if sv > 0 else "safe"})

    results.sort(key=lambda x: abs(x["shap_value"]), reverse=True)
    return results[:10]
