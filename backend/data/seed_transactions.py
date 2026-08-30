"""
seed_transactions.py
====================
Generates 10,000 synthetic financial transactions with realistic attributes
and writes them to data/transactions.json.

Usage (from the backend/ directory):
    python data/seed_transactions.py
"""

from __future__ import annotations

import json
import os
import random
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from faker import Faker

fake = Faker()
random.seed(42)
Faker.seed(42)

# ── Config ─────────────────────────────────────────────────────────────────
N = 10_000
FRAUD_RATE = 0.06          # 6 % of transactions are fraud
OUT_PATH = Path(__file__).parent / "transactions.json"

# ── Reference data ──────────────────────────────────────────────────────────
MERCHANT_CATEGORIES = [
    "Grocery", "Restaurant", "Gas Station", "Online Retail", "Electronics",
    "Travel", "Hotel", "Healthcare", "Entertainment", "Utilities",
    "ATM Withdrawal", "Clothing", "Jewelry", "Crypto Exchange", "Wire Transfer",
]

CATEGORY_FRAUD_WEIGHT = {
    "Crypto Exchange":  0.40,
    "Wire Transfer":    0.35,
    "Jewelry":          0.25,
    "ATM Withdrawal":   0.20,
    "Electronics":      0.15,
    "Online Retail":    0.10,
    "Travel":           0.08,
    "Hotel":            0.07,
    "Entertainment":    0.05,
    "Gas Station":      0.04,
    "Grocery":          0.02,
    "Restaurant":       0.02,
    "Clothing":         0.03,
    "Healthcare":       0.02,
    "Utilities":        0.01,
}

CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "SGD", "CHF"]
CURRENCY_WEIGHT = [0.55, 0.18, 0.10, 0.06, 0.04, 0.03, 0.02, 0.02]

HIGH_RISK_COUNTRIES = {"NG", "RO", "UA", "PK", "BD", "VN", "GH", "PH"}
COMMON_COUNTRIES = ["US", "GB", "CA", "DE", "FR", "AU", "NL", "SG", "JP", "IN",
                    "BR", "MX", "IT", "ES", "SE", "NO", "CH", "PL", "NG", "RO",
                    "UA", "PK", "BD", "VN", "GH", "PH", "ZA", "KE", "AR"]

CARD_BRANDS = ["VISA", "MC", "AMEX", "DISC"]


def fraud_risk_score(is_fraud: bool, category: str, country: str, amount: float) -> int:
    """Compute a 0-100 risk score that correlates with fraud but isn't deterministic."""
    base = random.gauss(70, 15) if is_fraud else random.gauss(25, 18)
    if category in ("Crypto Exchange", "Wire Transfer", "Jewelry"):
        base += random.uniform(5, 15)
    if country in HIGH_RISK_COUNTRIES:
        base += random.uniform(3, 12)
    if amount > 5000:
        base += random.uniform(3, 10)
    return int(max(0, min(100, base)))


def generate_transaction(idx: int, start_dt: datetime) -> dict:
    category = random.choices(
        MERCHANT_CATEGORIES,
        weights=[1 / len(MERCHANT_CATEGORIES)] * len(MERCHANT_CATEGORIES),
    )[0]

    # Fraud probability skewed by category
    fraud_threshold = FRAUD_RATE * (CATEGORY_FRAUD_WEIGHT[category] / 0.10)
    is_fraud = random.random() < min(fraud_threshold, 0.60)

    currency = random.choices(CURRENCIES, weights=CURRENCY_WEIGHT)[0]

    # Amount distribution: most small, long tail of large
    if category in ("Wire Transfer", "Jewelry", "Electronics"):
        amount = round(random.lognormvariate(7.5, 1.2), 2)
    else:
        amount = round(random.lognormvariate(4.8, 1.0), 2)
    amount = max(1.00, min(amount, 99_999.99))

    country = random.choices(
        COMMON_COUNTRIES,
        weights=[
            15, 8, 6, 5, 4, 4, 3, 3, 3, 4,
            3, 3, 2, 2, 1, 1, 1, 1, 2, 2,
            2, 2, 2, 2, 1, 1, 1, 1, 2,
        ],
    )[0]

    # Fraud tends to get declined or flagged; normal mostly approved
    if is_fraud:
        status = random.choices(["approved", "declined", "flagged"], weights=[25, 30, 45])[0]
    else:
        status = random.choices(["approved", "declined", "flagged"], weights=[88, 8, 4])[0]

    ts = start_dt + timedelta(
        seconds=random.randint(0, 30 * 24 * 3600)
    )

    risk_score = fraud_risk_score(is_fraud, category, country, amount)

    return {
        "id": str(uuid.uuid4()),
        "timestamp": ts.isoformat(),
        "amount": amount,
        "currency": currency,
        "merchant_name": fake.company(),
        "merchant_category": category,
        "card_last4": f"{random.randint(1000, 9999)}",
        "card_brand": random.choice(CARD_BRANDS),
        "country": country,
        "city": fake.city(),
        "status": status,
        "is_fraud": is_fraud,
        "risk_score": risk_score,
        "account_id": f"ACC-{random.randint(10000, 99999)}",
    }


def main() -> None:
    start_dt = datetime.now(timezone.utc) - timedelta(days=30)
    transactions = [generate_transaction(i, start_dt) for i in range(N)]

    # Sort by timestamp descending (newest first)
    transactions.sort(key=lambda t: t["timestamp"], reverse=True)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as fh:
        json.dump(transactions, fh, indent=2)

    fraud_count = sum(1 for t in transactions if t["is_fraud"])
    print(f"[OK] Generated {N:,} transactions -> {OUT_PATH}")
    print(f"     Fraud: {fraud_count:,} ({fraud_count/N*100:.1f}%)")
    print(f"     File size: {OUT_PATH.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
