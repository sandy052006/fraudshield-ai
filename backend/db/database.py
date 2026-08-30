"""
db/database.py
==============
Async SQLite setup for FraudShield AI (Phase 15).
"""
from __future__ import annotations

import aiosqlite
from pathlib import Path

DB_PATH = Path(__file__).parent.parent / "data" / "fraudshield.db"

_CREATE_INVESTIGATIONS = """
CREATE TABLE IF NOT EXISTS investigations (
    id            TEXT PRIMARY KEY,
    title         TEXT NOT NULL,
    transaction_id TEXT,
    account_id    TEXT,
    status        TEXT NOT NULL DEFAULT 'open',
    priority      TEXT NOT NULL DEFAULT 'medium',
    notes         TEXT DEFAULT '',
    assigned_to   TEXT DEFAULT 'Unassigned',
    resolution    TEXT,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
)
"""


async def init_db() -> None:
    """Create all tables on startup."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(_CREATE_INVESTIGATIONS)
        await db.commit()
