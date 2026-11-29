import os

os.environ.setdefault("SECRET_KEY", "test-secret-key-with-sufficient-entropy-for-jwt-32bytes")
os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("ENVIRONMENT", "test")

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.main as app_main
import app.models  # noqa: F401
from app.db.base import Base
from app.db.seed import seed_default_categories
from app.db.session import enable_sqlite_foreign_keys, get_db
from app.main import app


@pytest.fixture()
def db_session(monkeypatch: pytest.MonkeyPatch) -> Generator[Session]:
    """Create a fresh in-memory SQLite database with seeded system categories per test."""
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    enable_sqlite_foreign_keys(engine)
    Base.metadata.create_all(bind=engine)

    testing_session_local = sessionmaker(
        autocommit=False, autoflush=False, bind=engine, class_=Session
    )
    monkeypatch.setattr(app_main, "SessionLocal", testing_session_local)

    session = testing_session_local()
    try:
        seed_default_categories(session)
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient]:
    """Provide a FastAPI TestClient wired to the isolated test database session."""

    def _override_get_db() -> Generator[Session]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def register_and_login(
    client: TestClient,
    *,
    email: str,
    password: str = "StrongPass123!",
    full_name: str = "Test User",
    currency: str = "VND",
) -> dict[str, str]:
    """Helper to register a user, log in, and return Authorization headers."""
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": full_name,
            "currency": currency,
        },
    )
    assert reg_res.status_code == 201, reg_res.text

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login_res.status_code == 200, login_res.text
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def auth_headers(client: TestClient) -> dict[str, str]:
    """Authorization headers for primary test user."""
    return register_and_login(client, email="alice@example.com", full_name="Alice Nguyen")


@pytest.fixture()
def second_user_headers(client: TestClient) -> dict[str, str]:
    """Authorization headers for secondary test user."""
    return register_and_login(client, email="bob@example.com", full_name="Bob Tran")
