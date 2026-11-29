from fastapi.testclient import TestClient


def _cat_id(client: TestClient, headers: dict[str, str], name: str) -> int:
    for cat in client.get("/api/v1/categories", headers=headers).json():
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} not found")


def test_budget_crud_and_validation(client: TestClient, auth_headers: dict[str, str]) -> None:
    food_id = _cat_id(client, auth_headers, "Ăn uống")
    salary_id = _cat_id(client, auth_headers, "Lương")

    # Income category rejected
    income_budget = client.post(
        "/api/v1/budgets",
        headers=auth_headers,
        json={"category_id": salary_id, "month": "2026-11", "limit_amount": 5_000_000},
    )
    assert income_budget.status_code == 422
    assert income_budget.json()["code"] == "BUDGET_CATEGORY_MUST_BE_EXPENSE"

    # Invalid month format rejected
    bad_month = client.post(
        "/api/v1/budgets",
        headers=auth_headers,
        json={"category_id": food_id, "month": "2026-13", "limit_amount": 5_000_000},
    )
    assert bad_month.status_code == 422

    # Valid create
    created = client.post(
        "/api/v1/budgets",
        headers=auth_headers,
        json={"category_id": food_id, "month": "2026-11", "limit_amount": 3_000_000},
    )
    assert created.status_code == 201
    budget = created.json()
    assert budget["limit_amount"] == 3_000_000

    # Duplicate (category, month) -> 409
    dup = client.post(
        "/api/v1/budgets",
        headers=auth_headers,
        json={"category_id": food_id, "month": "2026-11", "limit_amount": 4_000_000},
    )
    assert dup.status_code == 409
    assert dup.json()["code"] == "BUDGET_ALREADY_EXISTS"

    # Update
    updated = client.patch(
        f"/api/v1/budgets/{budget['id']}",
        headers=auth_headers,
        json={"limit_amount": 3_500_000},
    )
    assert updated.status_code == 200
    assert updated.json()["limit_amount"] == 3_500_000

    # Get & Delete
    fetched = client.get(f"/api/v1/budgets/{budget['id']}", headers=auth_headers)
    assert fetched.status_code == 200

    deleted = client.delete(f"/api/v1/budgets/{budget['id']}", headers=auth_headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/budgets/{budget['id']}", headers=auth_headers).status_code == 404


def test_budget_status_calculations(client: TestClient, auth_headers: dict[str, str]) -> None:
    wallet_id = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Main", "initial_balance": 10_000_000},
    ).json()["id"]
    food_id = _cat_id(client, auth_headers, "Ăn uống")
    move_id = _cat_id(client, auth_headers, "Di chuyển")
    shop_id = _cat_id(client, auth_headers, "Mua sắm")
    bills_id = _cat_id(client, auth_headers, "Hóa đơn")

    # Budgets for 2026-11:
    # Food: 2,000,000 (partial spend 500,000 -> 25%)
    # Move: 1,000,000 (exact 100% -> 1,000,000)
    # Shop: 1,000,000 (overspend 1,250,000 -> 125%, remaining -250,000)
    # Bills: 500,000 (zero spend -> 0%)
    for cid, limit in [
        (food_id, 2_000_000),
        (move_id, 1_000_000),
        (shop_id, 1_000_000),
        (bills_id, 500_000),
    ]:
        res = client.post(
            "/api/v1/budgets",
            headers=auth_headers,
            json={"category_id": cid, "month": "2026-11", "limit_amount": limit},
        )
        assert res.status_code == 201

    txs = [
        (food_id, 300_000, "2026-11-03T10:00:00Z"),
        (food_id, 200_000, "2026-11-15T12:00:00Z"),
        (move_id, 1_000_000, "2026-11-10T08:00:00Z"),
        (shop_id, 1_250_000, "2026-11-20T18:00:00Z"),
        # Outside 2026-11 (must not be counted)
        (food_id, 999_000, "2026-10-31T23:59:59Z"),
        (food_id, 999_000, "2026-12-01T00:00:00Z"),
    ]
    for cid, amt, occ in txs:
        res = client.post(
            "/api/v1/transactions",
            headers=auth_headers,
            json={
                "wallet_id": wallet_id,
                "category_id": cid,
                "type": "expense",
                "amount": amt,
                "occurred_at": occ,
            },
        )
        assert res.status_code == 201

    status_res = client.get("/api/v1/budgets/status?month=2026-11", headers=auth_headers)
    assert status_res.status_code == 200
    body = status_res.json()
    assert body["month"] == "2026-11"
    assert body["total_limit"] == 4_500_000
    assert body["total_spent"] == 2_750_000
    assert body["total_remaining"] == 1_750_000
    assert body["overall_percent"] == 61.11

    by_cat = {item["category_id"]: item for item in body["items"]}
    assert by_cat[food_id]["spent"] == 500_000
    assert by_cat[food_id]["remaining"] == 1_500_000
    assert by_cat[food_id]["percent"] == 25.0
    assert by_cat[food_id]["is_over_budget"] is False

    assert by_cat[move_id]["spent"] == 1_000_000
    assert by_cat[move_id]["remaining"] == 0
    assert by_cat[move_id]["percent"] == 100.0
    assert by_cat[move_id]["is_over_budget"] is False

    assert by_cat[shop_id]["spent"] == 1_250_000
    assert by_cat[shop_id]["remaining"] == -250_000
    assert by_cat[shop_id]["percent"] == 125.0
    assert by_cat[shop_id]["is_over_budget"] is True

    assert by_cat[bills_id]["spent"] == 0
    assert by_cat[bills_id]["remaining"] == 500_000
    assert by_cat[bills_id]["percent"] == 0.0
    assert by_cat[bills_id]["is_over_budget"] is False
