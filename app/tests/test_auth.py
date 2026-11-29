from fastapi.testclient import TestClient


def test_register_and_login_and_me(client: TestClient) -> None:
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "User@Example.COM ",
            "password": "Password123!",
            "full_name": "  Minh Anh ",
        },
    )
    assert reg_res.status_code == 201
    user_data = reg_res.json()
    assert user_data["email"] == "user@example.com"
    assert user_data["full_name"] == "Minh Anh"
    assert user_data["currency"] == "VND"
    assert "hashed_password" not in user_data

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "user@example.com", "password": "Password123!"},
    )
    assert login_res.status_code == 200
    tokens = login_res.json()
    assert tokens["token_type"] == "bearer"
    assert tokens["access_token"]
    assert tokens["refresh_token"]

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["id"] == user_data["id"]
    assert me_res.json()["email"] == "user@example.com"


def test_register_duplicate_email_returns_409(client: TestClient) -> None:
    payload = {
        "email": "dup@example.com",
        "password": "Password123!",
        "full_name": "Dup User",
    }
    res1 = client.post("/api/v1/auth/register", json=payload)
    assert res1.status_code == 201

    res2 = client.post("/api/v1/auth/register", json=payload)
    assert res2.status_code == 409
    body = res2.json()
    assert body["code"] == "EMAIL_ALREADY_EXISTS"
    assert "detail" in body


def test_register_validation_errors(client: TestClient) -> None:
    short_pw = client.post(
        "/api/v1/auth/register",
        json={"email": "a@example.com", "password": "short", "full_name": "A"},
    )
    assert short_pw.status_code == 422
    assert short_pw.json()["code"] == "VALIDATION_ERROR"

    long_pw = client.post(
        "/api/v1/auth/register",
        json={"email": "a@example.com", "password": "á" * 40, "full_name": "A"},
    )
    assert long_pw.status_code == 422
    assert long_pw.json()["code"] == "VALIDATION_ERROR"

    bad_email = client.post(
        "/api/v1/auth/register",
        json={"email": "not-an-email", "password": "Password123!", "full_name": "A"},
    )
    assert bad_email.status_code == 422


def test_login_invalid_credentials_returns_401(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={"email": "u1@example.com", "password": "Password123!", "full_name": "U1"},
    )
    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "u1@example.com", "password": "WrongPassword!"},
    )
    assert bad_pw.status_code == 401
    assert bad_pw.json()["code"] == "INVALID_CREDENTIALS"

    unknown_user = client.post(
        "/api/v1/auth/login",
        json={"email": "missing@example.com", "password": "Password123!"},
    )
    assert unknown_user.status_code == 401
    assert unknown_user.json()["code"] == "INVALID_CREDENTIALS"


def test_refresh_token_flow_and_token_type_enforcement(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={"email": "ref@example.com", "password": "Password123!", "full_name": "Ref User"},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "ref@example.com", "password": "Password123!"},
    )
    tokens = login_res.json()

    # Refresh token cannot be used on protected endpoint
    me_with_refresh = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['refresh_token']}"},
    )
    assert me_with_refresh.status_code == 401
    assert me_with_refresh.json()["code"] == "INVALID_TOKEN_TYPE"

    # Access token cannot be used on /refresh
    refresh_with_access = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": tokens["access_token"]},
    )
    assert refresh_with_access.status_code == 401
    assert refresh_with_access.json()["code"] == "INVALID_TOKEN_TYPE"

    # Valid refresh succeeds
    refreshed = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert refreshed.status_code == 200
    new_tokens = refreshed.json()
    assert new_tokens["access_token"]
    assert new_tokens["refresh_token"]

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {new_tokens['access_token']}"},
    )
    assert me_res.status_code == 200


def test_me_requires_auth(client: TestClient) -> None:
    no_auth = client.get("/api/v1/auth/me")
    assert no_auth.status_code == 401
    assert no_auth.json()["code"] == "UNAUTHORIZED"

    bad_token = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.here"})
    assert bad_token.status_code == 401
    assert bad_token.json()["code"] == "INVALID_TOKEN"


def test_health_endpoint(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_update_me_profile(client: TestClient, auth_headers: dict[str, str]) -> None:
    res = client.patch(
        "/api/v1/auth/me",
        headers=auth_headers,
        json={"full_name": "  Nguyễn Minh Anh  ", "currency": "usd"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["full_name"] == "Nguyễn Minh Anh"
    assert data["currency"] == "USD"

    bad = client.patch(
        "/api/v1/auth/me",
        headers=auth_headers,
        json={"full_name": "   "},
    )
    assert bad.status_code == 422
