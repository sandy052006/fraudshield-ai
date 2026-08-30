"""
ml/train.py
===========
Train a Random Forest fraud classifier on the synthetic transaction dataset.

Usage (from the backend/ directory):
    python ml/train.py

Outputs
-------
  ml/model.joblib      — serialised sklearn Pipeline (scaler + RF)
  ml/model_meta.json   — evaluation metrics + metadata
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

# ── Adjust path so we can import ml.features from anywhere ──────────────────
ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from ml.features import FEATURE_NAMES, extract_features_batch

# ── Paths ────────────────────────────────────────────────────────────────────
DATA_PATH  = ROOT / "data" / "transactions.json"
MODEL_PATH = ROOT / "ml" / "model.joblib"
META_PATH  = ROOT / "ml" / "model_meta.json"


def main() -> None:
    print("Loading data...")
    with open(DATA_PATH, encoding="utf-8") as fh:
        transactions = json.load(fh)

    print(f"  {len(transactions):,} transactions loaded")

    # ── Feature extraction ───────────────────────────────────────────────────
    print("Extracting features...")
    X = extract_features_batch(transactions)
    y = np.array([1 if t["is_fraud"] else 0 for t in transactions], dtype=np.int8)

    fraud_count = int(y.sum())
    print(f"  Features shape: {X.shape}")
    print(f"  Fraud: {fraud_count:,} ({fraud_count/len(y)*100:.1f}%)")

    # ── Train / test split ───────────────────────────────────────────────────
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )
    print(f"  Train: {len(X_train):,}  |  Test: {len(X_test):,}")

    # ── Model ────────────────────────────────────────────────────────────────
    print("\nTraining Random Forest...")
    pipeline = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", RandomForestClassifier(
            n_estimators=150,
            max_depth=12,
            min_samples_leaf=4,
            class_weight="balanced",   # handles 6.7% fraud minority
            n_jobs=-1,
            random_state=42,
        )),
    ])

    pipeline.fit(X_train, y_train)
    print("  Training complete.")

    # ── Evaluation ───────────────────────────────────────────────────────────
    print("\nEvaluating on test set...")
    y_pred      = pipeline.predict(X_test)
    y_prob      = pipeline.predict_proba(X_test)[:, 1]

    accuracy  = float((y_pred == y_test).mean())
    precision = float(precision_score(y_test, y_pred, zero_division=0))
    recall    = float(recall_score(y_test, y_pred, zero_division=0))
    f1        = float(f1_score(y_test, y_pred, zero_division=0))
    roc_auc   = float(roc_auc_score(y_test, y_prob))
    cm        = confusion_matrix(y_test, y_pred).tolist()

    print(f"\n  Accuracy : {accuracy:.4f}")
    print(f"  Precision: {precision:.4f}")
    print(f"  Recall   : {recall:.4f}")
    print(f"  F1 Score : {f1:.4f}")
    print(f"  ROC-AUC  : {roc_auc:.4f}")
    print(f"\n  Confusion matrix:\n  {cm}")
    print("\n" + classification_report(y_test, y_pred, target_names=["Legit", "Fraud"]))

    # ── Feature importances ──────────────────────────────────────────────────
    importances = pipeline.named_steps["clf"].feature_importances_
    feat_imp = sorted(
        zip(FEATURE_NAMES, importances.tolist()),
        key=lambda x: x[1], reverse=True,
    )[:10]

    print("Top-10 feature importances:")
    for name, imp in feat_imp:
        bar = "#" * int(imp * 100)
        print(f"  {name:<30} {imp:.4f}  {bar}")

    # ── Save model ───────────────────────────────────────────────────────────
    joblib.dump(pipeline, MODEL_PATH)
    print(f"\nModel saved -> {MODEL_PATH}")

    # ── Save metadata ────────────────────────────────────────────────────────
    meta = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "model_type": "RandomForestClassifier",
        "n_estimators": 150,
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "feature_count": len(FEATURE_NAMES),
        "feature_names": FEATURE_NAMES,
        "metrics": {
            "accuracy":  round(accuracy, 4),
            "precision": round(precision, 4),
            "recall":    round(recall, 4),
            "f1_score":  round(f1, 4),
            "roc_auc":   round(roc_auc, 4),
        },
        "confusion_matrix": cm,
        "top_features": [{"name": n, "importance": round(i, 4)} for n, i in feat_imp],
        "fraud_threshold": 0.40,
    }

    with open(META_PATH, "w", encoding="utf-8") as fh:
        json.dump(meta, fh, indent=2)
    print(f"Metadata saved -> {META_PATH}")


if __name__ == "__main__":
    main()
