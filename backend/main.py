from __future__ import annotations

import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import health, transactions, alerts, predict, analytics, investigations
from routers import copilot, agent, auth

load_dotenv()

# ---------------------------------------------------------------------------
# CORS origins
# ---------------------------------------------------------------------------
_raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000")
ALLOWED_ORIGINS: list[str] = [o.strip() for o in _raw_origins.split(",") if o.strip()]


# ---------------------------------------------------------------------------
# App lifecycle — initialise DB on startup
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[FraudShield AI] Backend starting up...")
    # Phase 15 — init SQLite database tables
    try:
        from db.database import init_db
        await init_db()
        print("[FraudShield AI] SQLite database initialised.")
    except Exception as e:
        print(f"[FraudShield AI] DB init warning: {e}")

    # Phase 8/9 — pre-warm RAG index
    try:
        from rag.retriever import _build_index
        _build_index()
        print("[FraudShield AI] RAG knowledge base index built.")
    except Exception as e:
        print(f"[FraudShield AI] RAG init warning: {e}")

    yield
    print("[FraudShield AI] Backend shutting down...")


# ---------------------------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------------------------
app = FastAPI(
    title="FraudShield AI",
    description=(
        "Real-time fraud detection and investigation platform. "
        "Phases: ML scoring · SHAP explainability · AI Copilot · RAG · Agentic AI · JWT Auth · SQLite."
    ),
    version=os.getenv("API_VERSION", "2.0.0"),
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS — must be added before routers
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(health.router, tags=["Health"])
app.include_router(auth.router)            # Phase 11 — JWT Auth
app.include_router(transactions.router)
app.include_router(alerts.router)
app.include_router(predict.router)         # Phase 5 — SHAP
app.include_router(analytics.router)
app.include_router(investigations.router)  # Phase 15 — SQLite
app.include_router(copilot.router)         # Phase 8+9 — Copilot + RAG
app.include_router(agent.router)           # Phase 10 — Agentic AI

# ---------------------------------------------------------------------------
# Root
# ---------------------------------------------------------------------------
@app.get("/", include_in_schema=False)
async def root():
    return {
        "service": "FraudShield AI API",
        "version": os.getenv("API_VERSION", "2.0.0"),
        "docs": "/docs",
        "health": "/health",
        "features": [
            "ML fraud scoring (POST /predict)",
            "SHAP explainability",
            "AI Copilot with RAG (POST /copilot/chat)",
            "Agentic AI (POST /agent/run)",
            "JWT Auth (POST /auth/login)",
            "SQLite investigations",
        ],
    }
