"""
routers/analytics.py
====================
Analytics endpoints — time-series and aggregate data for the Analytics dashboard.

Endpoints
---------
GET  /analytics/trends          — daily fraud/legitimate counts for the last N days
GET  /analytics/by-category     — fraud + volume breakdown by merchant category
GET  /analytics/by-country      — top countries by fraud count
GET  /analytics/hourly          — transaction volume by hour of day
GET  /analytics/model-performance — model evaluation metrics (ROC, PR) curve points
"""

from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Query

router = APIRouter(prefix="/analytics", tags=["Analytics"])

DATA_PATH = Path(__file__).parent.parent / "data" / "transactions.json"
META_PATH = Path(__file__).parent.parent / "ml" / "model_meta.json"


@lru_cache(maxsize=1)
def _load_data() -> list[dict]:
    if not DATA_PATH.exists():
        return []
    with open(DATA_PATH, encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=1)
def _load_meta() -> dict:
    if not META_PATH.exists():
        return {}
    with open(META_PATH, encoding="utf-8") as fh:
        return json.load(fh)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _parse_date(ts: str) -> str:
    """Return YYYY-MM-DD from an ISO timestamp string."""
    try:
        return ts[:10]
    except Exception:
        return "unknown"


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/trends")
async def get_trends(days: int = Query(30, ge=7, le=90)) -> dict:
    """
    Return daily fraud vs. legitimate transaction counts for the last `days` days.
    """
    data = _load_data()

    # Group by date
    by_date: dict[str, dict] = defaultdict(lambda: {"date": "", "fraud": 0, "legitimate": 0, "total": 0, "volume": 0.0})

    for tx in data:
        date_key = _parse_date(tx.get("timestamp", ""))
        if date_key == "unknown":
            continue
        entry = by_date[date_key]
        entry["date"] = date_key
        entry["total"] += 1
        entry["volume"] += tx.get("amount", 0)
        if tx.get("is_fraud"):
            entry["fraud"] += 1
        else:
            entry["legitimate"] += 1

    # Sort dates and take the last N
    sorted_dates = sorted(by_date.keys())[-days:]
    result = []
    for d in sorted_dates:
        e = by_date[d]
        result.append({
            "date": d,
            "fraud": e["fraud"],
            "legitimate": e["legitimate"],
            "total": e["total"],
            "volume": round(e["volume"], 2),
            "fraud_rate": round(e["fraud"] / e["total"] * 100, 2) if e["total"] > 0 else 0,
        })

    return {"data": result, "days": days}


@router.get("/by-category")
async def get_by_category() -> dict:
    """
    Return fraud count, total count, fraud rate, and total volume per merchant category.
    """
    data = _load_data()
    cats: dict[str, dict] = defaultdict(lambda: {"category": "", "total": 0, "fraud": 0, "volume": 0.0})

    for tx in data:
        cat = tx.get("merchant_category", "Unknown")
        cats[cat]["category"] = cat
        cats[cat]["total"] += 1
        cats[cat]["volume"] += tx.get("amount", 0)
        if tx.get("is_fraud"):
            cats[cat]["fraud"] += 1

    result = []
    for cat, e in cats.items():
        result.append({
            "category": cat,
            "total": e["total"],
            "fraud": e["fraud"],
            "fraud_rate": round(e["fraud"] / e["total"] * 100, 2) if e["total"] > 0 else 0,
            "volume": round(e["volume"], 2),
        })

    result.sort(key=lambda x: x["fraud"], reverse=True)
    return {"data": result}


@router.get("/by-country")
async def get_by_country(top: int = Query(15, ge=5, le=50)) -> dict:
    """Return top countries by fraud count."""
    data = _load_data()
    countries: dict[str, dict] = defaultdict(lambda: {"country": "", "total": 0, "fraud": 0})

    for tx in data:
        c = tx.get("country", "XX")
        countries[c]["country"] = c
        countries[c]["total"] += 1
        if tx.get("is_fraud"):
            countries[c]["fraud"] += 1

    result = []
    for c, e in countries.items():
        result.append({
            "country": c,
            "total": e["total"],
            "fraud": e["fraud"],
            "fraud_rate": round(e["fraud"] / e["total"] * 100, 2) if e["total"] > 0 else 0,
        })

    result.sort(key=lambda x: x["fraud"], reverse=True)
    return {"data": result[:top]}


@router.get("/hourly")
async def get_hourly() -> dict:
    """Return transaction volume and fraud count by hour of day (0–23)."""
    data = _load_data()
    hours: dict[int, dict] = {h: {"hour": h, "total": 0, "fraud": 0} for h in range(24)}

    for tx in data:
        ts = tx.get("timestamp", "")
        try:
            hour = int(ts[11:13])
        except Exception:
            continue
        hours[hour]["total"] += 1
        if tx.get("is_fraud"):
            hours[hour]["fraud"] += 1

    result = list(hours.values())
    return {"data": result}


@router.get("/model-performance")
async def get_model_performance() -> dict:
    """Return model metrics and feature importances from model_meta.json."""
    meta = _load_meta()
    if not meta:
        return {"available": False}

    return {
        "available": True,
        "metrics": meta.get("metrics", {}),
        "top_features": meta.get("top_features", [])[:15],
        "model_type": meta.get("model_type", "RandomForestClassifier"),
        "trained_at": meta.get("trained_at", ""),
        "train_samples": meta.get("train_samples", 0),
        "test_samples": meta.get("test_samples", 0),
    }
