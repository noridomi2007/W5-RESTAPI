# Personal Expense Management REST API

A layered, PostgreSQL-compatible FastAPI backend for personal expense management, built with Python, SQLAlchemy 2.0, Pydantic v2, Alembic, JWT authentication (`PyJWT` + `bcrypt`), and `pytest`.

## Features

- **JWT Auth**: Registration, login, access + refresh token rotation, and `/api/v1/auth/me`.
- **Wallets**: Full CRUD with dynamically computed balances (`initial_balance + income - expense`) and deletion protection when transactions exist.
- **Categories**: 11 pre-seeded Vietnamese system categories (`Ăn uống`, `Di chuyển`, `Nhà ở`, `Hóa đơn`, `Mua sắm`, `Giải trí`, `Sức khỏe`, `Giáo dục`, `Lương`, `Thưởng`, `Khác`) plus custom per-user categories (`403` when attempting to edit/delete system categories).
- **Transactions**: Full CRUD, strict integer/VND money validation (floats rejected), category/type consistency, multi-filter search (`date_from`, `date_to`, `type`, `category_id`, `wallet_id`, `search`, `min_amount`, `max_amount`), sorting, and pagination.
- **Budgets**: Monthly category expense limits with `/api/v1/budgets/status?month=YYYY-MM` returning `limit`, `spent`, `remaining`, `percent`, and overspend indicators.
- **Reports & Export**: Monthly summary, category breakdown (pie chart), 12-month trend (bar/line chart), and UTF-8 CSV export (`/api/v1/reports/export.csv`).
- **Strict User Isolation**: Every query and mutation is scoped to the authenticated user.
- **Consistent Errors**: Every error returns `{"detail": ..., "code": "..."}`.

## Architecture

```text
app/
  main.py            # FastAPI app, CORS, lifespan seeding, exception handlers
  core/              # Settings, security (bcrypt/JWT), auth deps, dates, exceptions
  db/                # SQLAlchemy engine, UTCDateTime type, session, default category seed
  models/            # SQLAlchemy 2.0 typed ORM models & indexes
  schemas/           # Pydantic v2 request/response schemas & strict money validators
  repositories/      # User-scoped database queries
  services/          # Business rules & report/budget calculations
  routers/v1/        # Thin HTTP endpoints under /api/v1
  tests/             # Pytest suite with in-memory SQLite fixtures
alembic/             # Database migrations (SQLite & PostgreSQL compatible)
scripts/             # Demo data seed script (3 months of realistic VND data)
docs/                # Implementation plan (PLAN.md) & design notes (DECISIONS.md)
```

## Setup

### 1. Create and activate a virtual environment

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and update `SECRET_KEY` (and `DATABASE_URL` if using PostgreSQL):

```powershell
Copy-Item .env.example .env
```

For PostgreSQL, set `DATABASE_URL` in `.env` (for example `postgresql+psycopg://user:password@localhost:5432/expense_tracker`) and install your PostgreSQL driver (`psycopg[binary]`).

### 3. Run database migrations

```powershell
alembic upgrade head
```

### 4. (Optional) Seed 3 months of demo data

```powershell
python -m scripts.seed_demo
# To wipe and recreate demo data:
python -m scripts.seed_demo --reset
```

Demo account credentials:
- **Email**: `demo@example.com`
- **Password**: `DemoPass123!`

## Running the Server

```powershell
uvicorn app.main:app --reload
```

- Interactive Swagger UI: http://127.0.0.1:8000/docs
- OpenAPI JSON: http://127.0.0.1:8000/openapi.json
- Health Check: http://127.0.0.1:8000/health

## Testing & Linting

```powershell
# Run full test suite (in-memory SQLite, isolated per test)
pytest -v

# Lint and formatting checks
ruff check .
ruff format --check .
```
