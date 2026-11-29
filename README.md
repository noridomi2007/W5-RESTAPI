# Ví Thông Minh — Ứng dụng Quản lý Chi tiêu Cá nhân (Full-Stack)

Ứng dụng quản lý tài chính và chi tiêu cá nhân full-stack gồm Backend **FastAPI** theo kiến trúc phân lớp (PostgreSQL-compatible) và Frontend **Next.js (App Router)** với hiệu ứng 3D (`Three.js`), chuyển động mượt (`motion/react`), biểu đồ `Recharts` và API client sinh tự động bằng `Orval` + `TanStack Query`.

## Tính năng chính

- **Xác thực JWT:** Đăng ký, đăng nhập, tự động làm mới Access/Refresh token và cập nhật hồ sơ cá nhân (`/api/v1/auth/me`).
- **Quản lý Ví tiền:** CRUD ví, số dư hiện tại được tính động (`số dư ban đầu + tổng thu - tổng chi`), giao diện thẻ ví kim loại 3D tương tác, chặn xóa ví đang có giao dịch.
- **Quản lý Danh mục:** 11 danh mục mặc định tiếng Việt (`Ăn uống`, `Di chuyển`, `Nhà ở`, `Hóa đơn`, `Mua sắm`, `Giải trí`, `Sức khỏe`, `Giáo dục`, `Lương`, `Thưởng`, `Khác` — không cho sửa/xóa) cùng danh mục tùy chỉnh theo từng người dùng.
- **Quản lý Giao dịch:** CRUD giao dịch, cập nhật lạc quan (optimistic updates), lọc theo khoảng ngày, loại thu/chi, danh mục, ví tiền, từ khóa ghi chú, khoảng tiền, sắp xếp và phân trang.
- **Ngân sách theo tháng:** Thiết lập hạn mức chi tiêu cho từng danh mục với thanh tiến độ đổi màu trực quan (xanh `< 80%`, vàng cam `80–100%`, đỏ `> 100%`).
- **Báo cáo & Xuất CSV:** Tổng quan thu/chi theo tháng, biểu đồ tròn theo danh mục, xu hướng 12 tháng theo năm và xuất dữ liệu CSV chuẩn UTF-8.
- **Cô lập dữ liệu & Giao diện Sáng/Tối:** Mọi truy vấn đều gắn với người dùng đang đăng nhập; hỗ trợ chuyển đổi chế độ Sáng/Tối linh hoạt.

## Cấu trúc thư mục

```text
.
├── backend/                # FastAPI + SQLAlchemy 2.0 + Alembic + Pytest
│   ├── app/                # main.py, core/, db/, models/, schemas/, repositories/, services/, routers/v1/, tests/
│   ├── alembic/            # Migration database (hỗ trợ SQLite & PostgreSQL)
│   ├── scripts/seed_demo.py# Script tạo 3 tháng dữ liệu mẫu VNĐ
│   ├── alembic.ini
│   ├── pyproject.toml
│   ├── requirements.txt
│   └── .env.example
├── frontend/               # Next.js (App Router) + TypeScript + Tailwind + Three.js
│   ├── src/
│   ├── openapi.json        # OpenAPI spec xuất từ FastAPI
│   ├── orval.config.ts     # Cấu hình sinh typed TanStack Query hooks
│   ├── package.json
│   └── .env.example
├── docs/
│   ├── PLAN.md
│   ├── DECISIONS.md
│   └── FRONTEND_PLAN.md
└── README.md
```

---

## Hướng dẫn cài đặt & chạy

### 1. Chạy Backend (`backend/`)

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

- **Swagger UI (API Docs):** http://127.0.0.1:8000/docs
- **OpenAPI JSON:** http://127.0.0.1:8000/openapi.json
- **Health Check:** http://127.0.0.1:8000/health

### 2. Chạy Frontend (`frontend/`)

Mở cửa sổ terminal thứ hai:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

- **Ứng dụng Web:** http://localhost:3000
- **Tài khoản demo có sẵn (3 tháng dữ liệu mẫu):**
  - **Email:** `demo@example.com`
  - **Mật khẩu:** `DemoPass123!`

*(Nếu muốn tạo lại dữ liệu mẫu sạch từ đầu, chạy: `python -m scripts.seed_demo --reset` trong thư mục `backend/`)*

---

## Kiểm thử, Lint & Sinh API Client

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
npm run api:generate   # Sinh lại typed TanStack Query hooks từ openapi.json bằng Orval
npm run lint
npx tsc --noEmit
npm run build
```

## Chuyển sang PostgreSQL

Chỉ cần cập nhật biến `DATABASE_URL` trong `backend/.env` (ví dụ `postgresql+psycopg://user:password@localhost:5432/expense_tracker`), cài đặt driver `psycopg[binary]`, sau đó chạy `alembic upgrade head`.
