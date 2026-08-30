"""
db/investigations_repo.py
=========================
SQLite-backed CRUD for investigation cases (Phase 15).
Replaces the in-memory _STORE dict — data now persists across restarts.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

import aiosqlite

from db.database import DB_PATH


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_dict(row: aiosqlite.Row) -> dict:
    return dict(row)


# ── CRUD ──────────────────────────────────────────────────────────────────────

async def create_investigation(
    title: str,
    transaction_id: Optional[str] = None,
    account_id: Optional[str] = None,
    priority: str = "medium",
    notes: str = "",
    assigned_to: str = "Unassigned",
) -> dict:
    case_id = str(uuid.uuid4())[:8].upper()
    now = _now()
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """INSERT INTO investigations
               (id, title, transaction_id, account_id, status, priority,
                notes, assigned_to, resolution, created_at, updated_at)
               VALUES (?, ?, ?, ?, 'open', ?, ?, ?, NULL, ?, ?)""",
            (case_id, title, transaction_id, account_id, priority, notes, assigned_to, now, now),
        )
        await db.commit()
    result = await get_investigation(case_id)
    assert result is not None
    return result


async def get_investigation(case_id: str) -> Optional[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM investigations WHERE id = ?", (case_id,)
        ) as cursor:
            row = await cursor.fetchone()
            return _row_to_dict(row) if row else None


async def list_investigations(
    page: int = 1,
    page_size: int = 25,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    search: Optional[str] = None,
) -> dict:
    conditions: list[str] = []
    params: list = []

    if status:
        conditions.append("status = ?")
        params.append(status)
    if priority:
        conditions.append("priority = ?")
        params.append(priority)
    if search:
        conditions.append("(title LIKE ? OR notes LIKE ? OR id LIKE ?)")
        params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])

    where = ("WHERE " + " AND ".join(conditions)) if conditions else ""

    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row

        async with db.execute(
            f"SELECT COUNT(*) FROM investigations {where}", params
        ) as cursor:
            total = (await cursor.fetchone())[0]

        offset = (page - 1) * page_size
        async with db.execute(
            f"SELECT * FROM investigations {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
            params + [page_size, offset],
        ) as cursor:
            rows = await cursor.fetchall()

    items = [_row_to_dict(r) for r in rows]
    total_pages = max(1, (total + page_size - 1) // page_size)
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_prev": page > 1,
    }


async def update_investigation(case_id: str, **kwargs) -> Optional[dict]:
    allowed = {"status", "priority", "notes", "assigned_to", "resolution"}
    updates = {k: v for k, v in kwargs.items() if k in allowed and v is not None}
    if not updates:
        return await get_investigation(case_id)

    updates["updated_at"] = _now()
    set_clause = ", ".join(f"{k} = ?" for k in updates)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            f"UPDATE investigations SET {set_clause} WHERE id = ?",
            list(updates.values()) + [case_id],
        )
        await db.commit()
    return await get_investigation(case_id)


async def delete_investigation(case_id: str) -> bool:
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute(
            "DELETE FROM investigations WHERE id = ?", (case_id,)
        )
        await db.commit()
        return (cursor.rowcount or 0) > 0
