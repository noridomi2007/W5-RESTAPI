# Personal Expense Management REST API — Implementation Plan

## 1. Folder Structure

```text
.
├── .env.example
├── .gitignore
├── alembic.ini
├── pyproject.toml
├── README.md
├── requirements.txt
├── alembic/
│   ├── env.py
│   ├── script.py.mako
│   └── versions/
│       └── 0001_initial_schema.py
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── deps.py
│   │   ├── exceptions.py
│   │   └── security.py
│   ├── db/
│   │   ├── __init__.py
│   │   ├── base.py
│   │   ├── seed.py
│   │   └── session.py
│   ├── models/
│   │   ├── __init__.py
│   │   ├── budget.py
│   │   ├── category.py
│   │   ├── enums.py
│   │   ├── transaction.py
│   │   ├── user.py
│   │   └── wallet.py
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── budget.py
│   │   ├── category.py
│   │   ├── common.py
│   │   ├── report.py
│   │   ├── transaction.py
│   │   └── wallet.py
│   ├── repositories/
│   │   ├── __init__.py
│   │   ├── budget_repo.py
│   │   ├── category_repo.py
│   │   ├── transaction_repo.py
│   │   ├── user_repo.py
│   │   └── wallet_repo.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── auth_service.py
│   │   ├── budget_service.py
│   │   ├── category_service.py
│   │   ├── report_service.py
│   │   ├── transaction_service.py
│   │   └── wallet_service.py
│   ├── routers/
│   │   ├── __init__.py
│   │   └── v1/
│   │       ├── __init__.py
│   │       ├── auth.py
│   │       ├── budgets.py
│   │       ├── categories.py
│   │       ├── reports.py
│   │       ├── transactions.py
│   │       └── wallets.py
│   └── tests/
│       ├── __init__.py
│       ├── conftest.py
│       ├── test_auth.py
│       ├── test_budgets.py
│       ├── test_categories.py
│       ├── test_isolation.py
│       ├── test_reports.py
│       ├── test_transactions.py
│       └── test_wallets.py
├── docs/
│   ├── DECISIONS.md
│   └── PLAN.md
└── scripts/
    ├── __init__.py
    └── seed_demo.py
```

---

## 2. Database Schema (SQLite & PostgreSQL Compatible)

All monetary amounts use `BIGINT` (`BigInteger`). All timestamps use UTC `TIMESTAMP` (`UTCDateTime` custom `TypeDecorator`). Enums use non-native `VARCHAR(16)` with check constraints.

### `users`
- `id`: `INTEGER` PK, autoincrement
- `email`: `VARCHAR(255)` NOT NULL UNIQUE (indexed)
- `hashed_password`: `VARCHAR(255)` NOT NULL
- `full_name`: `VARCHAR(120)` NOT NULL
- `currency`: `VARCHAR(10)` NOT NULL DEFAULT `'VND'`
- `created_at`: `UTCDateTime` NOT NULL

### `wallets`
- `id`: `INTEGER` PK, autoincrement
- `user_id`: `INTEGER` NOT NULL FK -> `users.id` (`ON DELETE CASCADE`), indexed
- `name`: `VARCHAR(100)` NOT NULL
- `initial_balance`: `BIGINT` NOT NULL DEFAULT `0`
- `created_at`: `UTCDateTime` NOT NULL
- Constraints: `UNIQUE(user_id, name)`
- Note: Current wallet balance is computed dynamically: `initial_balance + sum(income) - sum(expense)`.

### `categories`
- `id`: `INTEGER` PK, autoincrement
- `user_id`: `INTEGER` NULLABLE FK -> `users.id` (`ON DELETE CASCADE`), indexed (`NULL` = system default category)
- `name`: `VARCHAR(100)` NOT NULL
- `type`: `VARCHAR(16)` NOT NULL (`'income' | 'expense'`)
- `icon`: `VARCHAR(64)` NOT NULL
- `color`: `VARCHAR(7)` NOT NULL (hex color `#RRGGBB`)
- Constraints: `UNIQUE(user_id, name, type)`

Seeded system categories (`user_id = NULL`):
- Expense: `Ăn uống`, `Di chuyển`, `Nhà ở`, `Hóa đơn`, `Mua sắm`, `Giải trí`, `Sức khỏe`, `Giáo dục`, `Khác`
- Income: `Lương`, `Thưởng`

### `transactions`
- `id`: `INTEGER` PK, autoincrement
- `user_id`: `INTEGER` NOT NULL FK -> `users.id` (`ON DELETE CASCADE`)
- `wallet_id`: `INTEGER` NOT NULL FK -> `wallets.id` (`ON DELETE RESTRICT`)
- `category_id`: `INTEGER` NOT NULL FK -> `categories.id` (`ON DELETE RESTRICT`)
- `type`: `VARCHAR(16)` NOT NULL (`'income' | 'expense'`)
- `amount`: `BIGINT` NOT NULL (`CHECK (amount > 0)`)
- `note`: `TEXT` NULLABLE
- `occurred_at`: `UTCDateTime` NOT NULL
- `created_at`: `UTCDateTime` NOT NULL
- `updated_at`: `UTCDateTime` NOT NULL
- Indexes:
  - `ix_transactions_user_occurred_at` on `(user_id, occurred_at)`
  - `ix_transactions_user_category` on `(user_id, category_id)`
  - `ix_transactions_user_wallet` on `(user_id, wallet_id)`

### `budgets`
- `id`: `INTEGER` PK, autoincrement
- `user_id`: `INTEGER` NOT NULL FK -> `users.id` (`ON DELETE CASCADE`)
- `category_id`: `INTEGER` NOT NULL FK -> `categories.id` (`ON DELETE RESTRICT`)
- `month`: `VARCHAR(7)` NOT NULL (`YYYY-MM`)
- `limit_amount`: `BIGINT` NOT NULL (`CHECK (limit_amount > 0)`)
- Constraints: `UNIQUE(user_id, category_id, month)`

---

## 3. REST API Endpoints

Base prefix: `/api/v1` (plus `GET /health` at root). Consistent error format: `{"detail": ..., "code": "..."}`.

### Health
- `GET /health` — Service health status (`200`)

### Auth (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Register a new user (`201`, `409` duplicate email, `422` validation)
- `POST /api/v1/auth/login` — Authenticate and return access + refresh JWTs (`200`, `401`)
- `POST /api/v1/auth/refresh` — Rotate/issue new tokens using a valid refresh token (`200`, `401`)
- `GET /api/v1/auth/me` — Return current authenticated user profile (`200`, `401`)

### Wallets (`/api/v1/wallets`)
- `GET /api/v1/wallets` — List user's wallets with computed `balance` (`200`)
- `POST /api/v1/wallets` — Create a wallet (`201`, `409` duplicate name)
- `GET /api/v1/wallets/{wallet_id}` — Get wallet detail with computed `balance` (`200`, `404`)
- `PATCH /api/v1/wallets/{wallet_id}` — Update wallet (`200`, `404`, `409`)
- `DELETE /api/v1/wallets/{wallet_id}` — Delete wallet (`204`, `404`, `409` if wallet has transactions)

### Categories (`/api/v1/categories`)
- `GET /api/v1/categories` — List system + user's custom categories (`?type=income|expense`) (`200`)
- `POST /api/v1/categories` — Create custom category (`201`, `409` duplicate)
- `GET /api/v1/categories/{category_id}` — Get accessible category (`200`, `404`)
- `PATCH /api/v1/categories/{category_id}` — Update custom category (`200`, `403` system category, `404`, `409`)
- `DELETE /api/v1/categories/{category_id}` — Delete custom category (`204`, `403` system category, `404`, `409` if referenced)

### Transactions (`/api/v1/transactions`)
- `GET /api/v1/transactions` — List with filters (`date_from`, `date_to`, `type`, `category_id`, `wallet_id`, `search`, `min_amount`, `max_amount`), sorting (`sort_by`, `sort_order`), and pagination (`page`, `page_size`) (`200`)
- `POST /api/v1/transactions` — Create transaction (`201`, `404` wallet/category, `422` validation/type mismatch)
- `GET /api/v1/transactions/{transaction_id}` — Get transaction detail (`200`, `404`)
- `PATCH /api/v1/transactions/{transaction_id}` — Update transaction (`200`, `404`, `422`)
- `DELETE /api/v1/transactions/{transaction_id}` — Delete transaction (`204`, `404`)

### Budgets (`/api/v1/budgets`)
- `GET /api/v1/budgets/status?month=YYYY-MM` — Budget utilization per category (`limit`, `spent`, `remaining`, `percent`, `is_over_budget`) + totals (`200`)
- `GET /api/v1/budgets` — List user's budgets (`?month=YYYY-MM`) (`200`)
- `POST /api/v1/budgets` — Create budget (`201`, `404` category, `409` duplicate, `422` non-expense category/invalid month)
- `GET /api/v1/budgets/{budget_id}` — Get budget detail (`200`, `404`)
- `PATCH /api/v1/budgets/{budget_id}` — Update budget limit (`200`, `404`, `422`)
- `DELETE /api/v1/budgets/{budget_id}` — Delete budget (`204`, `404`)

### Reports (`/api/v1/reports`)
- `GET /api/v1/reports/summary?month=YYYY-MM` — Monthly total income, total expense, and net balance (`200`)
- `GET /api/v1/reports/by-category?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD&type=expense` — Category breakdown with totals and percentages (`200`, `422` invalid range)
- `GET /api/v1/reports/monthly-trend?year=YYYY` — 12-month (`YYYY-01`..`YYYY-12`) income, expense, and net balance series (`200`)
- `GET /api/v1/reports/export.csv` — Export filtered transactions as UTF-8 CSV (`200`, `text/csv`)
