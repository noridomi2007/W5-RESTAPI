from fastapi.testclient import TestClient

EXPECTED_DEFAULT_NAMES = {
    "Ăn uống",
    "Di chuyển",
    "Nhà ở",
    "Hóa đơn",
    "Mua sắm",
    "Giải trí",
    "Sức khỏe",
    "Giáo dục",
    "Lương",
    "Thưởng",
    "Khác",
}


def test_default_categories_seeded_and_filterable(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    res = client.get("/api/v1/categories", headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert len(data) == 11
    assert {c["name"] for c in data} == EXPECTED_DEFAULT_NAMES
    assert all(c["is_system"] is True for c in data)

    income_res = client.get("/api/v1/categories?type=income", headers=auth_headers)
    assert income_res.status_code == 200
    assert {c["name"] for c in income_res.json()} == {"Lương", "Thưởng"}


def test_cannot_edit_or_delete_system_category(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    cats = client.get("/api/v1/categories", headers=auth_headers).json()
    system_cat_id = cats[0]["id"]

    patch_res = client.patch(
        f"/api/v1/categories/{system_cat_id}",
        headers=auth_headers,
        json={"name": "Hacked"},
    )
    assert patch_res.status_code == 403
    assert patch_res.json()["code"] == "SYSTEM_CATEGORY_IMMUTABLE"

    del_res = client.delete(f"/api/v1/categories/{system_cat_id}", headers=auth_headers)
    assert del_res.status_code == 403
    assert del_res.json()["code"] == "SYSTEM_CATEGORY_IMMUTABLE"


def test_custom_category_crud_and_conflicts(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    create_res = client.post(
        "/api/v1/categories",
        headers=auth_headers,
        json={"name": "Cà phê", "type": "expense", "icon": "coffee", "color": "#a855f7"},
    )
    assert create_res.status_code == 201
    cat = create_res.json()
    assert cat["is_system"] is False
    assert cat["color"] == "#A855F7"

    dup_res = client.post(
        "/api/v1/categories",
        headers=auth_headers,
        json={"name": "Cà phê", "type": "expense", "icon": "coffee", "color": "#A855F7"},
    )
    assert dup_res.status_code == 409
    assert dup_res.json()["code"] == "CATEGORY_ALREADY_EXISTS"

    patch_res = client.patch(
        f"/api/v1/categories/{cat['id']}",
        headers=auth_headers,
        json={"name": "Trà sữa & Cà phê", "color": "#EC4899"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["name"] == "Trà sữa & Cà phê"

    del_res = client.delete(f"/api/v1/categories/{cat['id']}", headers=auth_headers)
    assert del_res.status_code == 204

    get_after = client.get(f"/api/v1/categories/{cat['id']}", headers=auth_headers)
    assert get_after.status_code == 404
