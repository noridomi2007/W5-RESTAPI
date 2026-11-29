import csv
import io

from fastapi.testclient import TestClient


def _cat_id(client: TestClient, headers: dict[str, str], name: str) -> int:
    for cat in client.get("/api/v1/categories", headers=headers).json():
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} not found")


def _seed_sample_ledger(client: TestClient, headers: dict[str, str]) -> dict[str, int]:
    wallet_id = client.post(
        "/api/v1/wallets",
        headers=headers,
        json={"name": "Ví VCB", "initial_balance": 1_000_000},
    ).json()["id"]
    food_id = _cat_id(client, headers, "Ăn uống")
    move_id = _cat_id(client, headers, "Di chuyển")
    salary_id = _cat_id(client, headers, "Lương")

    txs = [
        (salary_id, "income", 20_000_000, "Lương T11", "2026-11-05T08:00:00Z"),
        (food_id, "expense", 3_000_000, "Ăn uống T11", "2026-11-10T12:00:00Z"),
        (move_id, "expense", 1_000_000, "Xăng xe T11", "2026-11-15T18:00:00Z"),
        (salary_id, "income", 18_000_000, "Lương T10", "2026-10-05T08:00:00Z"),
        (food_id, "expense", 2_000_000, "Ăn uống T10", "2026-10-20T12:00:00Z"),
        (salary_id, "income", 10_000_000, "Thưởng cuối năm 2025", "2025-12-28T08:00:00Z"),
    ]
    for cid, ttype, amt, note, occ in txs:
        res = client.post(
            "/api/v1/transactions",
            headers=headers,
            json={
                "wallet_id": wallet_id,
                "category_id": cid,
                "type": ttype,
                "amount": amt,
                "note": note,
                "occurred_at": occ,
            },
        )
        assert res.status_code == 201

    return {"wallet_id": wallet_id, "food_id": food_id, "move_id": move_id, "salary_id": salary_id}


def test_monthly_summary_and_by_category_reports(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    ids = _seed_sample_ledger(client, auth_headers)

    summary_res = client.get("/api/v1/reports/summary?month=2026-11", headers=auth_headers)
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["month"] == "2026-11"
    assert summary["total_income"] == 20_000_000
    assert summary["total_expense"] == 4_000_000
    assert summary["balance"] == 16_000_000

    empty_summary = client.get("/api/v1/reports/summary?month=2026-01", headers=auth_headers).json()
    assert empty_summary["total_income"] == 0
    assert empty_summary["total_expense"] == 0
    assert empty_summary["balance"] == 0

    cat_res = client.get(
        "/api/v1/reports/by-category?date_from=2026-11-01&date_to=2026-11-30&type=expense",
        headers=auth_headers,
    )
    assert cat_res.status_code == 200
    breakdown = cat_res.json()
    assert breakdown["total_amount"] == 4_000_000
    assert len(breakdown["items"]) == 2
    assert breakdown["items"][0]["category_id"] == ids["food_id"]
    assert breakdown["items"][0]["total_amount"] == 3_000_000
    assert breakdown["items"][0]["percent"] == 75.0
    assert breakdown["items"][1]["category_id"] == ids["move_id"]
    assert breakdown["items"][1]["total_amount"] == 1_000_000
    assert breakdown["items"][1]["percent"] == 25.0

    bad_dates = client.get(
        "/api/v1/reports/by-category?date_from=2026-11-30&date_to=2026-11-01",
        headers=auth_headers,
    )
    assert bad_dates.status_code == 422
    assert bad_dates.json()["code"] == "INVALID_DATE_RANGE"


def test_monthly_trend_and_csv_export(client: TestClient, auth_headers: dict[str, str]) -> None:
    _seed_sample_ledger(client, auth_headers)

    trend_res = client.get("/api/v1/reports/monthly-trend?year=2026", headers=auth_headers)
    assert trend_res.status_code == 200
    trend = trend_res.json()
    assert trend["year"] == 2026
    assert len(trend["items"]) == 12

    by_month = {item["month"]: item for item in trend["items"]}
    assert by_month["2026-01"] == {"month": "2026-01", "income": 0, "expense": 0, "balance": 0}
    assert by_month["2026-10"] == {
        "month": "2026-10",
        "income": 18_000_000,
        "expense": 2_000_000,
        "balance": 16_000_000,
    }
    assert by_month["2026-11"] == {
        "month": "2026-11",
        "income": 20_000_000,
        "expense": 4_000_000,
        "balance": 16_000_000,
    }

    csv_res = client.get(
        "/api/v1/reports/export.csv?date_from=2026-11-01&date_to=2026-11-30",
        headers=auth_headers,
    )
    assert csv_res.status_code == 200
    assert csv_res.headers["content-type"].startswith("text/csv")
    assert 'filename="transactions.csv"' in csv_res.headers["content-disposition"]

    decoded = csv_res.content.decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(decoded)))
    assert rows[0] == [
        "id",
        "occurred_at",
        "type",
        "amount",
        "wallet",
        "category",
        "note",
        "created_at",
    ]
    assert len(rows) == 4  # header + 3 Nov 2026 transactions
    notes = {row[6] for row in rows[1:]}
    assert notes == {"Lương T11", "Ăn uống T11", "Xăng xe T11"}
