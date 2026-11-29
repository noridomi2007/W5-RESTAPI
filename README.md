# Personal Expense Management — Full-Stack App

A full-stack Vietnamese Personal Expense Management application (**Ví Thông Minh**) with a layered FastAPI backend and a Next.js (App Router) frontend featuring interactive 3D elements (`Three.js`), physics-based motion (`motion/react`), Recharts visualizations, and an Orval-generated typed TanStack Query API client.

## Project Structure

```text
.
├── backend/                # FastAPI + SQLAlchemy 2.0 + Alembic + Pytest
│   ├── app/
│   ├── alembic/
│   ├── scripts/seed_demo.py
│   ├── alembic.ini
│   ├── pyproject.toml
│   ├── requirements.txt
│   └── .env.example
├── frontend/               # Next.js (App Router) + TypeScript + Tailwind + Three.js
│   ├── src/
│   ├── openapi.json
│   ├── orval.config.ts
│   ├── package.json
│   └── .env.example
├── docs/
│   ├── PLAN.md
│   ├── DECISIONS.md
│   └── FRONTEND_PLAN.md
└── README.md
```

---

## Quick Start

### 1. Backend Setup & Run (`backend/`)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

Copy-Item .env.example .env
alembic upgrade head
python -m scripts.seed_demo

uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Swagger UI: http://127.0.0.1:8000/docs
- OpenAPI JSON: http://127.0.0.1:8000/openapi.json
- Health Check: http://127.0.0.1:8000/health

### 2. Frontend Setup & Run (`frontend/`)

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

- Web App: http://localhost:3000
- Demo account (3 months of realistic VND data):
  - **Email:** `demo@example.com`
  - **Password:** `DemoPass123!`

---

## Testing, Linting & API Codegen

### Backend (`backend/`)
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\ruff.exe format --check .
```

### Frontend (`frontend/`)
```powershell
cd frontend
npm run api:generate   # Regenerate typed TanStack Query hooks from openapi.json via Orval
npm run lint
npx tsc --noEmit
npm run build
```

## PostgreSQL Support

Set `DATABASE_URL` in `backend/.env` (for example `postgresql+psycopg://user:password@localhost:5432/expense_tracker`), install `psycopg[binary]`, and run `alembic upgrade head`.
