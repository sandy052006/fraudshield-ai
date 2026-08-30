"""
routers/copilot.py
==================
AI Copilot powered by Google Gemini + RAG knowledge base (Phases 8 & 9).

Endpoints
---------
POST /copilot/chat    — multi-turn chat with streaming response
GET  /copilot/status  — check Gemini availability
GET  /copilot/kb      — search knowledge base directly
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Optional

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from rag.retriever import retrieve, format_context

router = APIRouter(prefix="/copilot", tags=["Copilot"])

# ── Gemini setup ──────────────────────────────────────────────────────────────

_gemini_model = None
_gemini_tried = False


def _get_gemini_model():
    global _gemini_model, _gemini_tried
    if _gemini_tried:
        return _gemini_model
    _gemini_tried = True
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        import google.generativeai as genai
        genai.configure(api_key=api_key)
        _gemini_model = genai.GenerativeModel(
            "gemini-1.5-flash",
            generation_config={"temperature": 0.7, "max_output_tokens": 1200},
        )
        print("[Copilot] Gemini initialized successfully.")
    except Exception as e:
        print(f"[Copilot] Gemini init failed: {e}")
        _gemini_model = None
    return _gemini_model


# ── Live platform context ─────────────────────────────────────────────────────

def _get_live_context() -> str:
    try:
        data_path = Path(__file__).parent.parent / "data" / "transactions.json"
        if not data_path.exists():
            return "Dataset not loaded."
        with open(data_path) as f:
            txs = json.load(f)
        total = len(txs)
        fraud_count = sum(1 for t in txs if t.get("is_fraud"))
        fraud_rate = round(fraud_count / total * 100, 2) if total else 0
        ctx = f"Dataset: {total:,} transactions, {fraud_count:,} fraud ({fraud_rate}%)."

        from ml.predictor import is_model_ready, predict_proba_batch, fraud_threshold
        if is_model_ready():
            probs = predict_proba_batch(txs)
            thr = fraud_threshold()
            flagged = sum(1 for p in probs if p >= thr)
            critical = sum(1 for p in probs if p >= 0.75)
            high = sum(1 for p in probs if 0.55 <= p < 0.75)
            avg_risk = round(sum(p * 100 for p in probs) / len(probs), 1)
            ctx += (
                f" ML alerts: {flagged:,} flagged (threshold {thr:.0%}). "
                f"Critical: {critical}, High: {high}. Avg risk score: {avg_risk}/100."
            )
        return ctx
    except Exception as e:
        return f"[Context unavailable: {e}]"


# ── Enhanced pattern-match fallback ──────────────────────────────────────────

def _pattern_response(query: str, ctx: str, rag_docs: list[dict]) -> str:
    q = query.lower()

    # Use RAG content if available
    rag_ctx = format_context(rag_docs) if rag_docs else ""

    if any(w in q for w in ["fraud rate", "how much fraud", "fraud percent"]):
        return (
            f"**Fraud Rate Analysis**\n\n📊 {ctx}\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "The industry average for card fraud is **0.1–0.15%**. Our dataset contains enriched fraud examples for model training. "
            "A production system would have a much lower fraud rate."
        )

    if any(w in q for w in ["risk score", "average score", "avg score", "scoring"]):
        return (
            f"**Risk Score System**\n\n{ctx}\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "**Score tiers:**\n- 🔴 70–100: Critical → immediate investigation\n"
            "- 🟠 50–69: High → review within 1 hour\n"
            "- 🟡 30–49: Medium → next-day review\n"
            "- 🟢 0–29: Low → approve with monitoring\n\n"
            "**Signal weights:** ML model 2.0× | Crypto/Wire 1.3× | Amount 1.2× | Country 1.0× | Late-night 0.8×"
        )

    if any(w in q for w in ["alert", "critical", "high risk", "flagged"]):
        return (
            f"**Alert Queue Status**\n\n{ctx}\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "**Playbook for critical alerts:**\n1. Open investigation case immediately\n"
            "2. Check SHAP breakdown for triggered signals\n"
            "3. Escalate if crypto + high-risk country + late-night all fired\n"
            "4. Contact cardholder if amount >$500\n"
            "5. Document in investigation notes"
        )

    if any(w in q for w in ["model", "ml", "accuracy", "performance", "roc", "precision", "recall"]):
        return (
            "**ML Model Performance**\n\n"
            "Active model: **Random Forest Classifier** (150 estimators, max_depth=12)\n\n"
            "| Metric | Value |\n|--------|-------|\n"
            "| ROC-AUC | **0.779** |\n| Accuracy | 80.6% |\n"
            "| Precision | 19.4% |\n| Recall | **60.9%** |\n| F1 Score | 0.294 |\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "Low precision is intentional — we prioritize catching fraud (recall) over reducing false positives. "
            "See **Analytics → Model Performance** for the full breakdown."
        )

    if any(w in q for w in ["crypto", "wire transfer", "merchant", "category"]):
        return (
            "**High-Risk Merchant Categories**\n\n"
            "| Category | Base Signal | Weight |\n|----------|------------|--------|\n"
            "| Crypto Exchange | 70 pts | 1.3× |\n"
            "| Wire Transfer | 60 pts | 1.3× |\n"
            "| ATM Withdrawal | 35 pts | 0.7× |\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "Filter the **Transactions** page by merchant category to investigate specific patterns."
        )

    if any(w in q for w in ["country", "geographic", "location", "region", "nation"]):
        return (
            "**Country Risk Tier System**\n\n"
            "| Tier | Risk | Score | Countries |\n|------|------|-------|-----------|\n"
            "| 4 | Very High | 80 pts | NG, RO, UA, PK, BD, VN, GH, PH |\n"
            "| 3 | High | 55 pts | BR, MX, AR, ZA, KE, IN |\n"
            "| 2 | Medium | 20 pts | PL, IT, ES, PT, GR |\n"
            "| 1 | Low | 5 pts | DE, FR, JP, AU, SG |\n"
            "| 0 | Very Low | 0 pts | US, CA, GB |\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
        )

    if any(w in q for w in ["late night", "time", "hour", "midnight", "timing", "night"]):
        return (
            "**Late-Night Transaction Pattern**\n\n"
            "Transactions between **00:00–05:00 UTC** trigger a 55-point signal (weight 0.8×).\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "See **Analytics → Fraud by Hour** for the temporal fraud distribution."
        )

    if any(w in q for w in ["investigate", "case", "open case", "create case", "investigation"]):
        return (
            "**Investigation Workflow**\n\n"
            "Status lifecycle: `open` → `in_progress` → `escalated` → `resolved` → `closed`\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "Navigate to the **Investigations** page to create and manage cases."
        )

    if any(w in q for w in ["shap", "explain", "feature", "why", "reason", "attribution", "breakdown"]):
        return (
            "**SHAP Feature Attribution**\n\n"
            "Click the **🔍 Explain** button on any transaction row to see SHAP values:\n"
            "- 🔴 **Red bars** = feature pushed score toward fraud\n"
            "- 🟢 **Green bars** = feature pushed score toward legitimate\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "SHAP values reveal *why* the ML model scored a transaction the way it did."
        )

    if any(w in q for w in ["aml", "money laundering", "fatf", "sar", "compliance", "pci"]):
        return (
            "**Compliance & AML**\n\n"
            + (rag_ctx + "\n\n" if rag_ctx else "")
            + "FraudShield investigations support PCI-DSS audit trail requirements. "
            "SAR (Suspicious Activity Report) filing is required for suspicious activity over $5,000."
        )

    # Generic response with RAG context
    return (
        f"I'm the FraudShield AI Copilot. Current platform: **{ctx}**\n\n"
        + (rag_ctx + "\n\n" if rag_ctx else "")
        + "I can help with: fraud rates, risk scores, alert management, ML performance, "
        "SHAP explanations, country risk, merchant categories, AML/compliance, and investigation workflows.\n\n"
        "Try asking: *'Why is Crypto Exchange high risk?'* or *'What's the current fraud rate?'*"
    )


# ── Pydantic models ───────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/status")
async def copilot_status():
    has_key = bool(os.getenv("GEMINI_API_KEY", "").strip())
    return {
        "gemini_available": has_key,
        "mode": "gemini-1.5-flash" if has_key else "enhanced_pattern_match",
        "rag_enabled": True,
        "kb_documents": 20,
    }


@router.get("/kb")
async def search_kb(q: str, top_k: int = 5):
    """Search the fraud knowledge base directly."""
    docs = retrieve(q, top_k=top_k)
    return {"query": q, "results": docs}


@router.post("/chat")
async def chat(req: ChatRequest):
    """Stream chat response from Gemini or enhanced fallback."""
    ctx = _get_live_context()
    rag_docs = retrieve(req.message, top_k=3)
    rag_ctx_str = format_context(rag_docs)

    model = _get_gemini_model()

    if model is not None:
        system_prompt = (
            "You are FraudShield AI, an expert fraud analyst assistant for a real-time fraud detection platform. "
            f"\n\nLive platform stats: {ctx}"
            "\n\nYou help fraud analysts interpret risk scores, investigate alerts, understand ML model "
            "predictions (Random Forest, ROC-AUC 0.779), SHAP feature attributions, country risk tiers, "
            "merchant category risks, AML/PCI-DSS compliance, and investigation workflows. "
            "Be concise, professional, and data-driven. Use markdown. Reference specific numbers when available."
        )
        if rag_ctx_str:
            system_prompt += f"\n\nRelevant knowledge base context:\n{rag_ctx_str}"

        try:
            history_for_gemini = []
            for msg in req.history[-10:]:
                history_for_gemini.append({
                    "role": "user" if msg.role == "user" else "model",
                    "parts": [msg.content],
                })

            async def _stream_gemini():
                chat_session = model.start_chat(history=history_for_gemini)
                # Inject system prompt into first user message if no history
                user_msg = req.message
                if not history_for_gemini:
                    user_msg = f"[System context: {system_prompt}]\n\nUser: {req.message}"
                response = await chat_session.send_message_async(user_msg, stream=True)
                async for chunk in response:
                    if chunk.text:
                        yield chunk.text

            return StreamingResponse(_stream_gemini(), media_type="text/plain")
        except Exception as e:
            print(f"[Copilot] Gemini streaming error: {e}")
            # Fall through to pattern match

    # Enhanced pattern-match fallback (works without API key)
    response_text = _pattern_response(req.message, ctx, rag_docs)

    async def _stream_fallback():
        # Word-by-word streaming for realistic UX
        words = response_text.split(" ")
        for i, word in enumerate(words):
            yield word + (" " if i < len(words) - 1 else "")

    return StreamingResponse(_stream_fallback(), media_type="text/plain")
