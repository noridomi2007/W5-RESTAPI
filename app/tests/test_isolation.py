from fastapi.testclient import TestClient


def _cat_id(client: TestClient, headers: dict[str, str], name: str) -> int:
    for cat in client.get("/api/v1/categories", headers=headers).json():
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} not found")


def test_strict_user_data_isolation(
    client: TestClient,
    auth_headers: dict[str, str],
    second_user_headers: dict[str, str],
) -> None:
    # Alice creates wallet, custom category, transaction, and budget
    alice_wallet = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Alice Secret Wallet", "initial_balance": 5_000_000},
    ).json()
    alice_cat = client.post(
        "/api/v1/categories",
        headers=auth_headers,
        json={"name": "Alice Hobby", "type": "expense", "icon": "star", "color": "#112233"},
    ).json()
    food_id = _cat_id(client, auth_headers, "Ăn uống")
    alice_tx = client.post(
        "/api/v1/transactions",
        headers=auth_headers,
        json={
            "wallet_id": alice_wallet["id"],
            "category_id": alice_cat["id"],
            "type": "expense",
            "amount": 500_000,
            "note": "Alice private note",
            "occurred_at": "2026-11-10T10:00:00Z",
        },
    ).json()
    alice_budget = client.post(
        "/api/v1/budgets",
        headers=auth_headers,
        json={"category_id": food_id, "month": "2026-11", "limit_amount": 2_000_000},
    ).json()

    # Bob has his own wallet
    bob_wallet = client.post(
        "/api/v1/wallets",
        headers=second_user_headers,
        json={"name": "Bob Wallet", "initial_balance": 100_000},
    ).json()

    # Bob cannot see Alice's data in list endpoints
    assert len(client.get("/api/v1/wallets", headers=second_user_headers).json()) == 1
    bob_cats = client.get("/api/v1/categories", headers=second_user_headers).json()
    assert all(c["id"] != alice_cat["id"] for c in bob_cats)
    assert client.get("/api/v1/transactions", headers=second_user_headers).json()["total"] == 0
    assert client.get("/api/v1/budgets", headers=second_user_headers).json() == []

    # Bob cannot read, modify, or delete Alice's resources (all return 404)
    for method, url, payload in [
        ("get", f"/api/v1/wallets/{alice_wallet['id']}", None),
        ("patch", f"/api/v1/wallets/{alice_wallet['id']}", {"name": "Stolen"}),
        ("delete", f"/api/v1/wallets/{alice_wallet['id']}", None),
        ("get", f"/api/v1/categories/{alice_cat['id']}", None),
        ("patch", f"/api/v1/categories/{alice_cat['id']}", {"name": "Stolen"}),
        ("delete", f"/api/v1/categories/{alice_cat['id']}", None),
        ("get", f"/api/v1/transactions/{alice_tx['id']}", None),
        ("patch", f"/api/v1/transactions/{alice_tx['id']}", {"amount": 1}),
        ("delete", f"/api/v1/transactions/{alice_tx['id']}", None),
        ("get", f"/api/v1/budgets/{alice_budget['id']}", None),
        ("patch", f"/api/v1/budgets/{alice_budget['id']}", {"limit_amount": 1}),
        ("delete", f"/api/v1/budgets/{alice_budget['id']}", None),
    ]:
        req_fn = getattr(client, method)
        res = (
            req_fn(url, headers=second_user_headers, json=payload)
            if payload
            else req_fn(url, headers=second_user_headers)
        )
        assert res.status_code == 404, (
            f"Expected 404 for {method.upper()} {url}, got {res.status_code}"
        )

    # Bob cannot reference Alice's wallet or custom category when creating transactions/budgets
    bad_tx_wallet = client.post(
        "/api/v1/transactions",
        headers=second_user_headers,
        json={
            "wallet_id": alice_wallet["id"],
            "category_id": food_id,
            "type": "expense",
            "amount": 50_000,
            "occurred_at": "2026-11-11T10:00:00Z",
        },
    )
    assert bad_tx_wallet.status_code == 404

    bad_tx_cat = client.post(
        "/api/v1/transactions",
        headers=second_user_headers,
        json={
            "wallet_id": bob_wallet["id"],
            "category_id": alice_cat["id"],
            "type": "expense",
            "amount": 50_000,
            "occurred_at": "2026-11-11T10:00:00Z",
        },
    )
    assert bad_tx_cat.status_code == 404

    bad_budget_cat = client.post(
        "/api/v1/budgets",
        headers=second_user_headers,
        json={"category_id": alice_cat["id"], "month": "2026-11", "limit_amount": 500_000},
    )
    assert bad_budget_cat.status_code == 404

    # Bob's reports & budget status must remain completely isolated from Alice's numbers
    bob_budget_status = client.get(
        "/api/v1/budgets/status?month=2026-11", headers=second_user_headers
    ).json()
    assert bob_budget_status["items"] == []
    assert bob_budget_status["total_spent"] == 0

    bob_summary = client.get(
        "/api/v1/reports/summary?month=2026-11", headers=second_user_headers
    ).json()
    assert bob_summary["total_expense"] == 0
    assert bob_summary["total_income"] == 0

    bob_by_cat = client.get(
        "/api/v1/reports/by-category?date_from=2026-11-01&date_to=2026-11-30",
        headers=second_user_headers,
    ).json()
    assert bob_by_cat["total_amount"] == 0
    assert bob_by_cat["items"] == []

    bob_trend = client.get(
        "/api/v1/reports/monthly-trend?year=2026", headers=second_user_headers
    ).json()
    assert all(m["income"] == 0 and m["expense"] == 0 for m in bob_trend["items"])

    bob_csv = client.get("/api/v1/reports/export.csv", headers=second_user_headers).content.decode(
        "utf-8-sig"
    )
    assert "Alice private note" not in bob_csv
