from fastapi.testclient import TestClient


def test_wallet_crud(client: TestClient, auth_headers: dict[str, str]) -> None:
    empty_res = client.get("/api/v1/wallets", headers=auth_headers)
    assert empty_res.status_code == 200
    assert empty_res.json() == []

    create_res = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Tiền mặt", "initial_balance": 1_500_000},
    )
    assert create_res.status_code == 201
    wallet = create_res.json()
    assert wallet["name"] == "Tiền mặt"
    assert wallet["initial_balance"] == 1_500_000
    assert wallet["balance"] == 1_500_000

    list_res = client.get("/api/v1/wallets", headers=auth_headers)
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    get_res = client.get(f"/api/v1/wallets/{wallet['id']}", headers=auth_headers)
    assert get_res.status_code == 200
    assert get_res.json()["id"] == wallet["id"]

    patch_res = client.patch(
        f"/api/v1/wallets/{wallet['id']}",
        headers=auth_headers,
        json={"name": "Ví chính", "initial_balance": 2_000_000},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["name"] == "Ví chính"
    assert patch_res.json()["balance"] == 2_000_000

    del_res = client.delete(f"/api/v1/wallets/{wallet['id']}", headers=auth_headers)
    assert del_res.status_code == 204

    after_del = client.get(f"/api/v1/wallets/{wallet['id']}", headers=auth_headers)
    assert after_del.status_code == 404
    assert after_del.json()["code"] == "WALLET_NOT_FOUND"


def test_wallet_validation_and_duplicate_name(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    float_res = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Bank", "initial_balance": 100.5},
    )
    assert float_res.status_code == 422
    assert float_res.json()["code"] == "VALIDATION_ERROR"

    neg_res = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Bank", "initial_balance": -500},
    )
    assert neg_res.status_code == 422

    res1 = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Vietcombank", "initial_balance": 0},
    )
    assert res1.status_code == 201

    res2 = client.post(
        "/api/v1/wallets",
        headers=auth_headers,
        json={"name": "Vietcombank", "initial_balance": 1000},
    )
    assert res2.status_code == 409
    assert res2.json()["code"] == "WALLET_ALREADY_EXISTS"
