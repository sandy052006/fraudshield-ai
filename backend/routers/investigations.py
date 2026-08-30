"""
routers/investigations.py
==========================
Investigation (case) management backed by SQLite (Phase 15).
Data now persists across server restarts.

Endpoints
---------
GET    /investigations                — list all cases (paginated, filterable)
POST   /investigations                — create a new case
GET    /investigations/{id}           — get single case
PATCH  /investigations/{id}           — update status / priority / notes
DELETE /investigations/{id}           — delete case
"""
from __future__ import annotations

from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from db.investigations_repo import (
    create_investigation,
    delete_investigation,
    get_investigation,
    list_investigations,
    update_investigation,
)

router = APIRouter(prefix="/investigations", tags=["Investigations"])

Status   = Literal["open", "in_progress", "escalated", "resolved", "closed"]
Priority = Literal["critical", "high", "medium", "low"]


# ── Pydantic models ───────────────────────────────────────────────────────────

class CaseCreate(BaseModel):
    title: str
    transaction_id: Optional[str] = None
    account_id: Optional[str] = None
    priority: Priority = "medium"
    notes: str = ""
    assigned_to: str = "Unassigned"


class CaseUpdate(BaseModel):
    status: Optional[Status] = None
    priority: Optional[Priority] = None
    notes: Optional[str] = None
    assigned_to: Optional[str] = None
    resolution: Optional[str] = None


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("")
async def list_cases(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
) -> dict:
    """List investigation cases with pagination and optional filters."""
    return await list_investigations(
        page=page, page_size=page_size,
        status=status, priority=priority, search=search,
    )


@router.post("", status_code=201)
async def create_case(body: CaseCreate) -> dict:
    """Open a new investigation case."""
    return await create_investigation(
        title=body.title,
        transaction_id=body.transaction_id,
        account_id=body.account_id,
        priority=body.priority,
        notes=body.notes,
        assigned_to=body.assigned_to,
    )


@router.get("/{case_id}")
async def get_case(case_id: str) -> dict:
    """Retrieve a single investigation case by ID."""
    case = await get_investigation(case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Investigation {case_id!r} not found")
    return case


@router.patch("/{case_id}")
async def update_case(case_id: str, body: CaseUpdate) -> dict:
    """Update status, priority, notes, assignee, or resolution."""
    case = await get_investigation(case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Investigation {case_id!r} not found")
    updated = await update_investigation(case_id, **body.model_dump(exclude_none=True))
    return updated or case


@router.delete("/{case_id}", status_code=204)
async def delete_case(case_id: str) -> None:
    """Permanently delete an investigation case."""
    deleted = await delete_investigation(case_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Investigation {case_id!r} not found")
