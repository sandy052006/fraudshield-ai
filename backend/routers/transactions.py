"""
routers/transactions.py
=======================
Transaction data endpoints backed by the pre-seeded JSON dataset.

Endpoints
---------
GET  /transactions                    — paginated, filterable, sortable list
GET  /transactions/stats/summary      — aggregate KPIs
GET  /transactions/{transaction_id}   — single transaction detail
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

router = APIRouter(prefix="/transactions", tags=["Transactions"])

# ── Data loading ────────────────────────────────────────────────────────────
DATA_PATH = Path(__file__).parent.parent / "data" / "transactions.json"


@lru_cache(maxsize=1)
def _load_data() -> list[dict]:
    """Load and cache the transaction dataset on first access."""
    if not DATA_PATH.exists():
        raise RuntimeError(
            f"Transaction data not found at {DATA_PATH}. "
            "Run: python data/seed_transactions.py"
        )
    with open(DATA_PATH, encoding="utf-8") as fh:
        return json.load(fh)


# ── Pydantic models ─────────────────────────────────────────────────────────
class Transaction(BaseModel):
    id: str
    timestamp: str
    amount: float
    currency: str
    merchant_name: str
    merchant_category: str
    card_last4: str
    card_brand: str
    country: str
    city: str
    status: str
    is_fraud: bool
    risk_score: int
    account_id: str


class TransactionListResponse(BaseModel):
    items: list[Transaction]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_prev: bool


class TransactionSummary(BaseModel):
    total_transactions: int
    fraud_count: int
    fraud_rate: float
    total_volume: float
    avg_risk_score: float
    flagged_count: int
    declined_count: int


# ── Helpers ──────────────────────────────────────────────────────────────────
SortField = Literal[
    "timestamp", "amount", "risk_score", "merchant_name", "country", "status"
]
SortDir = Literal["asc", "desc"]


def _apply_filters(
    data: list[dict],
    search: Optional[str],
    status: Optional[str],
    is_fraud: Optional[bool],
    min_amount: Optional[float],
    max_amount: Optional[float],
    merchant_category: Optional[str],
    country: Optional[str],
) -> list[dict]:
    result = data

    if search:
        q = search.lower()
        result = [
            t for t in result
            if q in t["merchant_name"].lower()
            or q in t["id"].lower()
            or q in t["account_id"].lower()
            or q in t["city"].lower()
            or q in t["card_last4"]
        ]

    if status:
        result = [t for t in result if t["status"] == status]

    if is_fraud is not None:
        result = [t for t in result if t["is_fraud"] == is_fraud]

    if min_amount is not None:
        result = [t for t in result if t["amount"] >= min_amount]

    if max_amount is not None:
        result = [t for t in result if t["amount"] <= max_amount]

    if merchant_category:
        result = [t for t in result if t["merchant_category"] == merchant_category]

    if country:
        result = [t for t in result if t["country"] == country]

    return result


def _sort(data: list[dict], sort_by: SortField, sort_dir: SortDir) -> list[dict]:
    reverse = sort_dir == "desc"
    return sorted(data, key=lambda t: (t[sort_by] is None, t[sort_by]), reverse=reverse)


# ── Endpoints ────────────────────────────────────────────────────────────────
@router.get("/stats/summary", response_model=TransactionSummary)
async def get_summary() -> TransactionSummary:
    """Return aggregate KPIs across all transactions."""
    data = _load_data()
    fraud = [t for t in data if t["is_fraud"]]
    flagged = [t for t in data if t["status"] == "flagged"]
    declined = [t for t in data if t["status"] == "declined"]
    total_vol = sum(t["amount"] for t in data)
    avg_risk = sum(t["risk_score"] for t in data) / len(data) if data else 0

    return TransactionSummary(
        total_transactions=len(data),
        fraud_count=len(fraud),
        fraud_rate=round(len(fraud) / len(data) * 100, 2) if data else 0,
        total_volume=round(total_vol, 2),
        avg_risk_score=round(avg_risk, 1),
        flagged_count=len(flagged),
        declined_count=len(declined),
    )


@router.get("", response_model=TransactionListResponse)
async def list_transactions(
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(25, ge=1, le=200, description="Items per page"),
    search: Optional[str] = Query(None, description="Full-text search on merchant, ID, city, account"),
    status: Optional[str] = Query(None, description="Filter by status: approved | declined | flagged"),
    is_fraud: Optional[bool] = Query(None, description="Filter by fraud label"),
    min_amount: Optional[float] = Query(None, ge=0),
    max_amount: Optional[float] = Query(None, ge=0),
    merchant_category: Optional[str] = Query(None),
    country: Optional[str] = Query(None, description="2-letter country code"),
    sort_by: SortField = Query("timestamp", description="Field to sort by"),
    sort_dir: SortDir = Query("desc", description="Sort direction"),
) -> TransactionListResponse:
    """Return a paginated, filtered, sorted list of transactions."""
    data = _load_data()

    filtered = _apply_filters(data, search, status, is_fraud, min_amount, max_amount, merchant_category, country)
    sorted_data = _sort(filtered, sort_by, sort_dir)

    total = len(sorted_data)
    total_pages = max(1, (total + page_size - 1) // page_size)
    start = (page - 1) * page_size
    end = start + page_size
    page_items = sorted_data[start:end]

    return TransactionListResponse(
        items=[Transaction(**t) for t in page_items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        has_next=page < total_pages,
        has_prev=page > 1,
    )


@router.get("/{transaction_id}", response_model=Transaction)
async def get_transaction(transaction_id: str) -> Transaction:
    """Return a single transaction by ID."""
    data = _load_data()
    for t in data:
        if t["id"] == transaction_id:
            return Transaction(**t)
    raise HTTPException(status_code=404, detail=f"Transaction {transaction_id!r} not found")
