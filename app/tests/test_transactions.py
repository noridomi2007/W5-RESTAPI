from fastapi.testclient import TestClient


def _get_category_id(client: TestClient, headers: dict[str, str], name: str) -> int:
    cats = client.get("/api/v1/categories", headers=headers).json()
    for cat in cats:
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} not found")


def test_transaction_crud_and_wallet_balance_updates(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    wallet = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Ví chính", "initial_balance": 1_000_000},
    ).json()
    food_id = _get_category_id(client, auth_headers, "Ăn uống")
    salary_id = _get_category_id(client, auth_headers, "Lương")

    # Income +5,000,000
    tx_in = client.post(
        "/api/v1/transactions",
        headers=auth_headers,
        json={
            "wallet_id": wallet["id"],
            "category_id": salary_id,
            "type": "income",
            "amount": 5_000_000,
            "note": "Lương tháng 11",
            "occurred_at": "2026-11-05T09:00:00Z",
        },
    )
    assert tx_in.status_code == 201
    in_id = tx_in.json()["id"]

    # Expense -150,000
    tx_out = client.post(
        "/api/v1/transactions",
        headers=auth_headers,
        json={
            "wallet_id": wallet["id"],
            "category_id": food_id,
            "type": "expense",
            "amount": 150_000,
            "note": "Cơm trưa văn phòng",
            "occurred_at": "2026-11-06T12:30:00Z",
        },
    )
    assert tx_out.status_code == 201
    out_id = tx_out.json()["id"]

    # Balance = 1,000,000 + 5,000,000 - 150,000 = 5,850,000
    w_detail = client.get(f"/api/v1/wallets/{wallet['id']}", headers=auth_headers).json()
    assert w_detail["balance"] == 5_850_000

    # Cannot delete wallet while it has transactions
    del_wallet_conflict = client.delete(f"/api/v1/wallets/{wallet['id']}", headers=auth_headers)
    assert del_wallet_conflict.status_code == 409
    assert del_wallet_conflict.json()["code"] == "WALLET_HAS_TRANSACTIONS"

    # Update expense amount to 250,000
    patch_res = client.patch(
        f"/api/v1/transactions/{out_id}",
        headers=auth_headers,
        json={"amount": 250_000, "note": "Cơm trưa + trà đá"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["amount"] == 250_000
    w_detail2 = client.get(f"/api/v1/wallets/{wallet['id']}", headers=auth_headers).json()
    assert w_detail2["balance"] == 5_750_000

    # Delete income transaction -> balance = 1,000,000 - 250,000 = 750,000
    del_tx = client.delete(f"/api/v1/transactions/{in_id}", headers=auth_headers)
    assert del_tx.status_code == 204
    w_detail3 = client.get(f"/api/v1/wallets/{wallet['id']}", headers=auth_headers).json()
    assert w_detail3["balance"] == 750_000


def test_transaction_validation_and_category_in_use(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    wallet = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Cash", "initial_balance": 500_000},
    ).json()
    custom_cat = client.post(
        "/api/v1/categories",
        headers=auth_headers,
        json={"name": "Thú cưng", "type": "expense", "icon": "dog", "color": "#F59E0B"},
    ).json()

    # Mismatched category type (income tx with expense category)
    mismatch = client.post(
        "/api/v1/transactions",
        headers=auth_headers,
        json={
            "wallet_id": wallet["id"],
            "category_id": custom_cat["id"],
            "type": "income",
            "amount": 100_000,
            "occurred_at": "2026-11-10T10:00:00Z",
        },
    )
    assert mismatch.status_code == 422
    assert mismatch.json()["code"] == "CATEGORY_TYPE_MISMATCH"

    # Reject float & zero & negative amounts
    for bad_amount in [0, -100, 12.5]:
        bad_res = client.post(
            "/api/v1/transactions",
            headers=auth_headers,
            json={
                "wallet_id": wallet["id"],
                "category_id": custom_cat["id"],
                "type": "expense",
                "amount": bad_amount,
                "occurred_at": "2026-11-10T10:00:00Z",
            },
        )
        assert bad_res.status_code == 422

    # Valid create locks custom category from deletion or type change
    created = client.post(
        "/api/v1/transactions",
        headers=auth_headers,
        json={
            "wallet_id": wallet["id"],
            "category_id": custom_cat["id"],
            "type": "expense",
            "amount": 200_000,
            "occurred_at": "2026-11-10T10:00:00Z",
        },
    )
    assert created.status_code == 201

    del_cat = client.delete(f"/api/v1/categories/{custom_cat['id']}", headers=auth_headers)
    assert del_cat.status_code == 409
    assert del_cat.json()["code"] == "CATEGORY_IN_USE"

    retype_cat = client.patch(
        f"/api/v1/categories/{custom_cat['id']}",
        headers=auth_headers,
        json={"type": "income"},
    )
    assert retype_cat.status_code == 409
    assert retype_cat.json()["code"] == "CATEGORY_TYPE_IN_USE"


def test_transaction_filters_sorting_and_pagination(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    w1 = client.post(
        "/api/v1/wallets", headers=auth_headers, json={"name": "W1", "initial_balance": 0}
    ).json()["id"]
    w2 = client.post(
        "/api/v1/wallets", headers=auth_headers, json={"name": "W2", "initial_balance": 0}
    ).json()["id"]
    food_id = _get_category_id(client, auth_headers, "Ăn uống")
    move_id = _get_category_id(client, auth_headers, "Di chuyển")
    salary_id = _get_category_id(client, auth_headers, "Lương")

    seed_rows = [
        (w1, salary_id, "income", 15_000_000, "Lương tháng 11", "2026-11-01T08:00:00Z"),
        (w1, food_id, "expense", 50_000, "Phở bò sáng", "2026-11-02T07:30:00Z"),
        (w1, food_id, "expense", 120_000, "Bún chả trưa 100%", "2026-11-05T12:00:00Z"),
        (w2, move_id, "expense", 80_000, "Grab đi làm", "2026-11-08T08:15:00Z"),
        (w2, food_id, "expense", 350_000, "Ăn tối cuối tuần", "2026-11-12T19:30:00Z"),
    ]
    for wid, cid, ttype, amt, note, occ in seed_rows:
        res = client.post(
            "/api/v1/transactions",
            headers=auth_headers,
            json={
                "wallet_id": wid,
                "category_id": cid,
                "type": ttype,
                "amount": amt,
                "note": note,
                "occurred_at": occ,
            },
        )
        assert res.status_code == 201

    # Filter by date range
    by_date = client.get(
        "/api/v1/transactions?date_from=2026-11-02&date_to=2026-11-08",
        headers=auth_headers,
    )
    assert by_date.status_code == 200
    assert by_date.json()["total"] == 3

    # Filter by type, category, wallet
    by_combo = client.get(
        f"/api/v1/transactions?type=expense&category_id={food_id}&wallet_id={w1}",
        headers=auth_headers,
    )
    assert by_combo.status_code == 200
    assert by_combo.json()["total"] == 2

    # Search by note including literal '%' character (tests LIKE wildcard escaping)
    by_search = client.get("/api/v1/transactions?search=100%", headers=auth_headers)
    assert by_search.status_code == 200
    assert by_search.json()["total"] == 1
    assert by_search.json()["items"][0]["amount"] == 120_000

    # Amount range
    by_amount = client.get(
        "/api/v1/transactions?min_amount=80000&max_amount=350000",
        headers=auth_headers,
    )
    assert by_amount.status_code == 200
    assert by_amount.json()["total"] == 3

    # Sorting by amount asc + pagination
    page1 = client.get(
        "/api/v1/transactions?sort_by=amount&sort_order=asc&page=1&page_size=2",
        headers=auth_headers,
    ).json()
    assert page1["total"] == 5
    assert page1["total_pages"] == 3
    assert [item["amount"] for item in page1["items"]] == [50_000, 80_000]

    page3 = client.get(
        "/api/v1/transactions?sort_by=amount&sort_order=asc&page=3&page_size=2",
        headers=auth_headers,
    ).json()
    assert [item["amount"] for item in page3["items"]] == [15_000_000]

    # Invalid date range -> 422
    bad_range = client.get(
        "/api/v1/transactions?date_from=2026-11-20&date_to=2026-11-01",
        headers=auth_headers,
    )
    assert bad_range.status_code == 422
    assert bad_range.json()["code"] == "INVALID_DATE_RANGE"
