"""
ml/predictor.py
===============
Singleton model loader + inference helpers.

Loaded lazily on first call so the FastAPI process only pays the
deserialization cost once.  Thread-safe (Python GIL protects the
module-level flag check).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np

from ml.features import extract_features, extract_features_batch

# ── Paths ─────────────────────────────────────────────────────────────────────
_ML_DIR    = Path(__file__).parent
MODEL_PATH = _ML_DIR / "model.joblib"
META_PATH  = _ML_DIR / "model_meta.json"

# ── Module-level singletons ───────────────────────────────────────────────────
_pipeline = None
_meta: dict | None = None


def _load() -> None:
    """Load model and metadata into module globals (lazy, once)."""
    global _pipeline, _meta
    if _pipeline is not None:
        return
    if not MODEL_PATH.exists():
        raise RuntimeError(
            "Model not found. Run: python ml/train.py  (from the backend/ directory)"
        )
    _pipeline = joblib.load(MODEL_PATH)
    if META_PATH.exists():
        with open(META_PATH, encoding="utf-8") as fh:
            _meta = json.load(fh)


# ── Public API ────────────────────────────────────────────────────────────────

def is_model_ready() -> bool:
    """Return True if model.joblib exists on disk."""
    return MODEL_PATH.exists()


def get_meta() -> dict | None:
    """Return model metadata dict, or None if model not yet trained."""
    if not is_model_ready():
        return None
    _load()
    return _meta


def predict_proba(tx: dict[str, Any]) -> float:
    """
    Return the fraud probability (0–1) for a single transaction dict.
    Raises RuntimeError if the model has not been trained yet.
    """
    _load()
    features = extract_features(tx).reshape(1, -1)
    prob: float = _pipeline.predict_proba(features)[0, 1]
    return float(prob)


def predict_proba_batch(txs: list[dict[str, Any]]) -> list[float]:
    """
    Return fraud probabilities for a list of transaction dicts.
    """
    _load()
    X = extract_features_batch(txs)
    probs: np.ndarray = _pipeline.predict_proba(X)[:, 1]
    return probs.tolist()


def score_to_risk(prob: float) -> int:
    """
    Map a fraud probability (0–1) to a 0–100 risk score integer,
    applying a slight emphasis on the high-probability tail.
    """
    # Slightly boost the upper tail so high-prob fraud stands out more
    boosted = prob ** 0.85
    return min(100, max(0, round(boosted * 100)))


def fraud_threshold() -> float:
    """Return the fraud decision threshold used at training time."""
    _load()
    if _meta and "fraud_threshold" in _meta:
        return float(_meta["fraud_threshold"])
    return 0.40
