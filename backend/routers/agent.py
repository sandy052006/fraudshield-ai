"""
routers/agent.py
================
Agentic AI Risk Manager (Phase 10).
An autonomous agent that investigates fraud patterns and takes actions
using Gemini function calling (or rule-based fallback).

Endpoints
---------
POST /agent/run    — run a multi-step agentic task
GET  /agent/tools  — list available agent tools
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/agent", tags=["Agent"])

# ── Tool definitions ──────────────────────────────────────────────────────────

TOOL_DEFINITIONS = [
    {
        "name": "get_fraud_summary",
        "description": "Get a summary of fraud statistics from the current dataset",
        "parameters": {},
    },
    {
        "name": "get_top_alerts",
        "description": "Get the top N highest-risk fraud alerts",
        "parameters": {"limit": "number of alerts to retrieve (default 5)"},
    },
    {
        "name": "get_transactions_by_category",
        "description": "Get fraud statistics broken down by merchant category",
        "parameters": {},
    },
    {
        "name": "get_high_risk_countries",
        "description": "Get the top countries by fraud count",
        "parameters": {"top": "number of countries to return"},
    },
    {
        "name": "create_investigation",
        "description": "Create a new investigation case for a suspicious transaction",
        "parameters": {
            "title": "case title",
            "priority": "critical|high|medium|low",
            "notes": "initial investigation notes",
        },
    },
    {
        "name": "generate_fraud_report",
        "description": "Generate a structured fraud analysis report",
        "parameters": {"include_recommendations": "boolean"},
    },
]


# ── Tool implementations ───────────────────────────────────────────────────────

def _load_transactions() -> list[dict]:
    data_path = Path(__file__).parent.parent / "data" / "transactions.json"
    if not data_path.exists():
        return []
    with open(data_path) as f:
        return json.load(f)


def _tool_get_fraud_summary(_: dict) -> dict:
    txs = _load_transactions()
    if not txs:
        return {"error": "No data available"}
    total = len(txs)
    fraud = sum(1 for t in txs if t.get("is_fraud"))
    return {
        "total_transactions": total,
        "fraud_count": fraud,
        "fraud_rate": round(fraud / total * 100, 2),
        "total_volume": round(sum(t.get("amount", 0) for t in txs), 2),
        "avg_amount": round(sum(t.get("amount", 0) for t in txs) / total, 2),
    }


def _tool_get_top_alerts(params: dict) -> dict:
    from ml.predictor import is_model_ready, predict_proba_batch, fraud_threshold
    txs = _load_transactions()
    if not txs or not is_model_ready():
        return {"alerts": [], "model_ready": False}
    limit = int(params.get("limit", 5))
    probs = predict_proba_batch(txs)
    thr = fraud_threshold()
    alerts = [
        {
            "transaction_id": tx["id"],
            "merchant": tx["merchant_name"],
            "category": tx["merchant_category"],
            "amount": tx["amount"],
            "country": tx["country"],
            "fraud_prob": round(p, 4),
            "severity": "critical" if p >= 0.75 else "high" if p >= 0.55 else "medium",
        }
        for tx, p in zip(txs, probs) if p >= thr
    ]
    alerts.sort(key=lambda a: a["fraud_prob"], reverse=True)
    return {"alerts": alerts[:limit], "total_flagged": len(alerts)}


def _tool_get_transactions_by_category(_: dict) -> dict:
    from collections import defaultdict
    txs = _load_transactions()
    cats: dict = defaultdict(lambda: {"total": 0, "fraud": 0, "volume": 0.0})
    for tx in txs:
        cat = tx.get("merchant_category", "Unknown")
        cats[cat]["total"] += 1
        cats[cat]["volume"] += tx.get("amount", 0)
        if tx.get("is_fraud"):
            cats[cat]["fraud"] += 1
    result = [
        {
            "category": cat,
            "total": v["total"],
            "fraud": v["fraud"],
            "fraud_rate": round(v["fraud"] / v["total"] * 100, 1) if v["total"] else 0,
            "volume": round(v["volume"], 2),
        }
        for cat, v in cats.items()
    ]
    result.sort(key=lambda x: x["fraud_rate"], reverse=True)
    return {"categories": result}


def _tool_get_high_risk_countries(params: dict) -> dict:
    from collections import defaultdict
    txs = _load_transactions()
    top = int(params.get("top", 10))
    countries: dict = defaultdict(lambda: {"total": 0, "fraud": 0})
    for tx in txs:
        c = tx.get("country", "XX")
        countries[c]["total"] += 1
        if tx.get("is_fraud"):
            countries[c]["fraud"] += 1
    result = [
        {
            "country": c,
            "total": v["total"],
            "fraud": v["fraud"],
            "fraud_rate": round(v["fraud"] / v["total"] * 100, 1) if v["total"] else 0,
        }
        for c, v in countries.items()
    ]
    result.sort(key=lambda x: x["fraud"], reverse=True)
    return {"countries": result[:top]}


async def _tool_create_investigation(params: dict) -> dict:
    from db.investigations_repo import create_investigation
    case = await create_investigation(
        title=params.get("title", "Agent-Created Investigation"),
        priority=params.get("priority", "high"),
        notes=params.get("notes", "Created by Agentic AI Risk Manager"),
        assigned_to="AI Agent",
    )
    return {"created": True, "case_id": case["id"], "case": case}


def _tool_generate_report(params: dict) -> dict:
    summary = _tool_get_fraud_summary({})
    cats = _tool_get_transactions_by_category({})
    countries = _tool_get_high_risk_countries({"top": 5})

    top_cats = cats["categories"][:3]
    top_countries = countries["countries"][:3]

    report = {
        "title": "FraudShield AI — Automated Fraud Report",
        "summary": summary,
        "highest_risk_categories": top_cats,
        "highest_risk_countries": top_countries,
    }

    if params.get("include_recommendations", True):
        report["recommendations"] = [
            f"Focus investigation resources on {top_cats[0]['category']} transactions — highest fraud rate at {top_cats[0]['fraud_rate']}%",
            f"Apply enhanced monitoring for transactions from {top_countries[0]['country']} — {top_countries[0]['fraud']} fraud cases detected",
            f"Overall fraud rate of {summary['fraud_rate']}% warrants immediate review of thresholds",
            "Consider raising fraud threshold to 60% to reduce false positives while maintaining recall",
            "Implement velocity rules for accounts with >3 flagged transactions in 24 hours",
        ]
    return report


TOOL_MAP = {
    "get_fraud_summary": _tool_get_fraud_summary,
    "get_top_alerts": _tool_get_top_alerts,
    "get_transactions_by_category": _tool_get_transactions_by_category,
    "get_high_risk_countries": _tool_get_high_risk_countries,
    "generate_fraud_report": _tool_generate_report,
}

ASYNC_TOOLS = {"create_investigation": _tool_create_investigation}


# ── Rule-based agent planner ──────────────────────────────────────────────────

def _plan_steps(task: str) -> list[dict]:
    """Simple rule-based planner for when Gemini is unavailable."""
    t = task.lower()
    steps = []

    if any(w in t for w in ["summary", "overview", "how many", "fraud rate", "status"]):
        steps.append({"tool": "get_fraud_summary", "params": {}, "reason": "Getting fraud overview statistics"})

    if any(w in t for w in ["alert", "critical", "top", "highest", "worst"]):
        steps.append({"tool": "get_top_alerts", "params": {"limit": 5}, "reason": "Retrieving highest-risk alerts"})

    if any(w in t for w in ["category", "merchant", "crypto", "wire"]):
        steps.append({"tool": "get_transactions_by_category", "params": {}, "reason": "Analyzing fraud by merchant category"})

    if any(w in t for w in ["country", "geographic", "region", "nation"]):
        steps.append({"tool": "get_high_risk_countries", "params": {"top": 5}, "reason": "Identifying high-risk geographic regions"})

    if any(w in t for w in ["report", "analysis", "analyze", "generate"]):
        steps.append({"tool": "generate_fraud_report", "params": {"include_recommendations": True}, "reason": "Generating comprehensive fraud report"})

    if any(w in t for w in ["investigate", "create case", "open case"]):
        steps.append({
            "tool": "create_investigation",
            "params": {"title": f"Agent Investigation: {task[:60]}", "priority": "high", "notes": f"Auto-created by agent for task: {task}"},
            "reason": "Creating investigation case",
        })

    if not steps:
        steps = [
            {"tool": "get_fraud_summary", "params": {}, "reason": "Starting with fraud overview"},
            {"tool": "get_top_alerts", "params": {"limit": 3}, "reason": "Checking current alerts"},
        ]
    return steps


def _synthesize_answer(task: str, steps_taken: list[dict]) -> str:
    """Synthesize a natural language answer from tool results."""
    lines = [f"**Task completed:** {task}\n"]
    for step in steps_taken:
        tool = step.get("tool", "")
        result = step.get("result", {})
        reason = step.get("reason", "")
        lines.append(f"**🔧 {tool}** — {reason}")
        if tool == "get_fraud_summary":
            lines.append(
                f"- Total: {result.get('total_transactions', 0):,} transactions | "
                f"Fraud: {result.get('fraud_count', 0):,} ({result.get('fraud_rate', 0)}%) | "
                f"Volume: ${result.get('total_volume', 0):,.0f}"
            )
        elif tool == "get_top_alerts":
            alerts = result.get("alerts", [])
            lines.append(f"- {result.get('total_flagged', 0)} total flagged. Top alerts:")
            for a in alerts[:3]:
                lines.append(f"  • {a['merchant']} ({a['category']}) — ${a['amount']:,.2f} in {a['country']} — {a['fraud_prob']*100:.0f}% fraud prob [{a['severity'].upper()}]")
        elif tool == "get_transactions_by_category":
            cats = result.get("categories", [])[:3]
            lines.append("- Top fraud categories:")
            for c in cats:
                lines.append(f"  • {c['category']}: {c['fraud_rate']}% fraud rate ({c['fraud']} of {c['total']})")
        elif tool == "get_high_risk_countries":
            countries = result.get("countries", [])[:3]
            lines.append("- Top risk countries:")
            for c in countries:
                lines.append(f"  • {c['country']}: {c['fraud']} fraud transactions ({c['fraud_rate']}%)")
        elif tool == "create_investigation":
            lines.append(f"- ✅ Case {result.get('case_id', '?')} created successfully")
        elif tool == "generate_fraud_report":
            recs = result.get("recommendations", [])
            lines.append("- **Recommendations:**")
            for r in recs[:3]:
                lines.append(f"  • {r}")
        lines.append("")
    return "\n".join(lines)


# ── Pydantic models ───────────────────────────────────────────────────────────

class AgentRequest(BaseModel):
    task: str
    max_steps: int = 5


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/tools")
async def list_tools():
    return {"tools": TOOL_DEFINITIONS}


@router.post("/run")
async def run_agent(req: AgentRequest) -> dict:
    """Execute a multi-step agentic task."""
    steps_taken = []
    planned = _plan_steps(req.task)[: req.max_steps]

    for step in planned:
        tool_name = step["tool"]
        params = step.get("params", {})
        reason = step.get("reason", "")
        result: Any = {}

        try:
            if tool_name in ASYNC_TOOLS:
                result = await ASYNC_TOOLS[tool_name](params)
            elif tool_name in TOOL_MAP:
                result = TOOL_MAP[tool_name](params)
            else:
                result = {"error": f"Unknown tool: {tool_name}"}
        except Exception as e:
            result = {"error": str(e)}

        steps_taken.append({
            "tool": tool_name,
            "params": params,
            "reason": reason,
            "result": result,
        })

    final_answer = _synthesize_answer(req.task, steps_taken)

    return {
        "task": req.task,
        "steps_taken": len(steps_taken),
        "steps": steps_taken,
        "final_answer": final_answer,
        "mode": "rule_based_agent",
    }
