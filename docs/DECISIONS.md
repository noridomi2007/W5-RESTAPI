# Architectural & Design Decisions

1. **Python Runtime Compatibility**:
   - The system targets Python 3.12+ syntax and semantics; local verification runs on Python 3.14.3 inside `.venv`.
   - `PyJWT` and `bcrypt` are used directly instead of `python-jose` / `passlib` to avoid deprecated stdlib dependencies (`crypt`) and compatibility issues in modern Python versions.

2. **Money Representation (Zero Floats)**:
   - All money columns (`wallets.initial_balance`, `transactions.amount`, `budgets.limit_amount`) use 64-bit integers (`BIGINT` / SQLAlchemy `BigInteger`) because VND has no decimal subunit and 32-bit integers would overflow above ~2.14B VND.
   - Pydantic money fields (`PositiveMoney`, `NonNegativeMoney`) explicitly reject `bool` and `float` inputs (even whole-number floats such as `1000.0`) so accidental floating-point money values fail with `422 Unprocessable Entity`.
   - Report/budget percentages (`percent`) are computed using `decimal.Decimal` (`ROUND_HALF_UP` to 2 decimal places) and serialized as numeric JSON values (percentages are ratios, not monetary quantities).

3. **SQLite & PostgreSQL Portability**:
   - `UTCDateTime(TypeDecorator)` wraps `DateTime(timezone=True)` so timestamps are always normalized to UTC, stored consistently across SQLite and PostgreSQL, and returned as timezone-aware UTC `datetime` objects.
   - `TransactionType` uses `Enum(..., native_enum=False, length=16)` so both SQLite and PostgreSQL store plain `VARCHAR` with `CHECK` constraints without requiring PostgreSQL `CREATE TYPE` migrations.
   - SQLite connections automatically execute `PRAGMA foreign_keys=ON` via a SQLAlchemy `connect` event listener so foreign-key `CASCADE`/`RESTRICT` behavior matches PostgreSQL.
   - Date, month, and year aggregations compute half-open `[start_utc, end_utc)` boundaries in Python rather than dialect-specific `strftime` / `date_trunc` functions.

4. **Consistent Error Envelope**:
   - Every error response (custom `AppError`, FastAPI/Starlette `HTTPException`, and `RequestValidationError`) returns `{"detail": ..., "code": "..."}`.
   - Missing or unauthorized private resources (another user's wallet, custom category, transaction, or budget) consistently return `404 Not Found` (`NOT_FOUND`) so object existence is never leaked across accounts.

5. **Category & Wallet Lifecycle Rules**:
   - System categories (`user_id IS NULL`) cannot be edited or deleted (`403 SYSTEM_CATEGORY_IMMUTABLE`).
   - Deleting a wallet that still has transactions returns `409 WALLET_HAS_TRANSACTIONS`.
   - Deleting a custom category referenced by transactions or budgets returns `409 CATEGORY_IN_USE`; changing its `type` while referenced returns `409 CATEGORY_TYPE_IN_USE`.
   - Transactions require `category.type == transaction.type` (`422 CATEGORY_TYPE_MISMATCH`).
   - Budgets are restricted to `expense` categories (`422 BUDGET_CATEGORY_MUST_BE_EXPENSE`) and unique per `(user_id, category_id, month)` (`409 BUDGET_ALREADY_EXISTS`).

6. **Wallet Balance & Initial Balance Semantics**:
   - `wallet.initial_balance` must be `>= 0` (`NonNegativeMoney`).
   - Current wallet balance is never stored; it is always computed dynamically as `initial_balance + sum(income) - sum(expense)`.

7. **Transaction Date Filtering**:
   - `date_from` and `date_to` accept `YYYY-MM-DD` dates (`date`) and are interpreted inclusively in UTC (`occurred_at >= date_from 00:00:00Z` and `occurred_at < (date_to + 1 day) 00:00:00Z`).
   - `GET /reports/export.csv` includes a UTF-8 BOM (`utf-8-sig`) and neutralizes spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`) in text cells while preserving readable UTF-8 Vietnamese content.

8. **Authentication & Security**:
   - `SECRET_KEY` has no hardcoded fallback in `app/core/config.py`; it must be supplied via `.env` or environment variables.
   - Passwords must be 8 to 72 UTF-8 bytes to respect bcrypt's 72-byte input limit cleanly without silent truncation.
   - Access tokens (`type="access"`) are rejected on `/api/v1/auth/refresh`, and refresh tokens (`type="refresh"`) are rejected on all protected resource endpoints.
