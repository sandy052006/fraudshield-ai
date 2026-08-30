"""
tests/test_transactions.py
==========================
Transaction list and summary endpoint tests.
"""
import pytest
from fastapi.testclient import TestClient


def test_transactions_list_ok(client: TestClient):
    resp = client.get("/transactions")
    assert resp.status_code == 200
    data = resp.json()
    assert "items" in data
    assert "total" in data
    assert isinstance(data["items"], list)


def test_transactions_pagination(client: TestClient):
    resp = client.get("/transactions?page=1&page_size=10")
    data = resp.json()
    assert len(data["items"]) <= 10
    assert data["page"] == 1


def test_transactions_filter_fraud(client: TestClient):
    resp = client.get("/transactions?is_fraud=true&page_size=50")
    data = resp.json()
    for tx in data["items"]:
        assert tx["is_fraud"] is True


def test_transactions_filter_status(client: TestClient):
    for status in ("approved", "declined", "flagged"):
        resp = client.get(f"/transactions?status={status}&page_size=20")
        assert resp.status_code == 200
        data = resp.json()
        for tx in data["items"]:
            assert tx["status"] == status


def test_transactions_sort_amount(client: TestClient):
    resp = client.get("/transactions?sort_by=amount&sort_dir=desc&page_size=10")
    data = resp.json()
    amounts = [tx["amount"] for tx in data["items"]]
    assert amounts == sorted(amounts, reverse=True)


def test_transactions_summary(client: TestClient):
    resp = client.get("/transactions/summary")
    assert resp.status_code == 200
    data = resp.json()
    assert "total_transactions" in data
    assert "fraud_count" in data
    assert "fraud_rate" in data
    assert data["total_transactions"] > 0


def test_transactions_amount_filter(client: TestClient):
    resp = client.get("/transactions?min_amount=1000&page_size=20")
    data = resp.json()
    for tx in data["items"]:
        assert tx["amount"] >= 1000


def test_transactions_invalid_page(client: TestClient):
    resp = client.get("/transactions?page=0")
    assert resp.status_code == 422  # Validation error
