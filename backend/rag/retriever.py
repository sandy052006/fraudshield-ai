"""
rag/retriever.py
================
TF-IDF based retriever for the fraud knowledge base (Phase 9).
Uses scikit-learn (already a dependency) for lightweight semantic search.
No external vector database needed.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Optional

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

from rag.knowledge_base import FRAUD_KNOWLEDGE


# ── Singleton index ────────────────────────────────────────────────────────────

@lru_cache(maxsize=1)
def _build_index():
    """Build TF-IDF index once and cache it."""
    corpus = [f"{doc['title']} {doc['content']}" for doc in FRAUD_KNOWLEDGE]
    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2),
        max_features=5000,
        sublinear_tf=True,
    )
    matrix = vectorizer.fit_transform(corpus)
    return vectorizer, matrix


# ── Public API ────────────────────────────────────────────────────────────────

def retrieve(query: str, top_k: int = 3) -> list[dict]:
    """
    Retrieve top-k most relevant knowledge base documents for a query.

    Parameters
    ----------
    query   : analyst's question or chat message
    top_k   : number of documents to return

    Returns
    -------
    list of dicts with keys: id, title, category, content, score
    """
    try:
        vectorizer, matrix = _build_index()
        query_vec = vectorizer.transform([query])
        scores = cosine_similarity(query_vec, matrix).flatten()
        top_indices = np.argsort(scores)[::-1][:top_k]

        results = []
        for idx in top_indices:
            if scores[idx] < 0.01:  # Skip near-zero relevance
                continue
            doc = FRAUD_KNOWLEDGE[idx]
            results.append({
                "id": doc["id"],
                "title": doc["title"],
                "category": doc["category"],
                "content": doc["content"],
                "score": round(float(scores[idx]), 3),
            })
        return results
    except Exception as e:
        print(f"[RAG] Retrieval failed: {e}")
        return []


def format_context(docs: list[dict]) -> str:
    """Format retrieved documents as a context string for LLM injection."""
    if not docs:
        return ""
    lines = ["**Relevant knowledge base context:**\n"]
    for doc in docs:
        lines.append(f"📚 **{doc['title']}** (relevance: {doc['score']:.2f})")
        lines.append(doc["content"][:400] + ("..." if len(doc["content"]) > 400 else ""))
        lines.append("")
    return "\n".join(lines)
