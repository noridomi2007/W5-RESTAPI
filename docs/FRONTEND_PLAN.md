# Personal Expense Management — Frontend Implementation Plan

## 1. Stack & Rationale

- **Framework**: Next.js (App Router) with strict TypeScript (`strict: true`, zero `any` types).
- **Styling & UI**: Tailwind CSS + shadcn/ui-pattern Radix primitives (`@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-select`, `@radix-ui/react-tabs`, `@radix-ui/react-label`, `@radix-ui/react-slot`) + `lucide-react` icons + `sonner` toasts + `next-themes` (light/dark mode).
- **Data Fetching & Typed API Client**: Exported `openapi.json` from the FastAPI backend + `orval` generating TanStack Query v5 hooks and TypeScript models backed by a single custom Axios mutator (`src/lib/api-client.ts`).
- **Forms & Validation**: `react-hook-form` + `zod` + `@hookform/resolvers` with Vietnamese validation messages.
- **Charts**: `recharts` (Donut chart for category breakdown, grouped BarChart / AreaChart for 12-month cashflow trends).
- **Locale & Formatting**: 100% Vietnamese UI text, `Inter` font (`latin` + `vietnamese` subsets), VND currency formatting (`1.250.000 ₫` with `tabular-nums`), and `dd/MM/yyyy` date formatting.

> **Backend Integration Note**: The FastAPI backend lives at repository root (`app/`, `alembic/`, `scripts/`). Before exporting `openapi.json`, `PATCH /api/v1/auth/me` is added to the backend so the Settings screen can persist `full_name` and `currency`.

---

## 2. Directory Structure

```text
frontend/
├── .env.example
├── .env.local
├── openapi.json                   # Exported from http://127.0.0.1:8000/openapi.json
├── orval.config.ts                # Orval React Query + Axios generator config
├── package.json
└── src/
    ├── api/
    │   ├── generated/
    │   │   └── endpoints.ts       # Orval-generated TanStack Query hooks & API functions
    │   └── model/                 # Orval-generated TypeScript models from OpenAPI schemas
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx             # Root layout (Inter font, ThemeProvider, QueryProvider, Toaster)
    │   ├── (auth)/
    │   │   ├── login/page.tsx     # Screen 1a: Đăng nhập
    │   │   └── register/page.tsx  # Screen 1b: Đăng ký
    │   └── (dashboard)/
    │       ├── layout.tsx         # AuthGuard + AppShell + QuickAdd TransactionDialog
    │       ├── page.tsx           # Screen 2: Tổng quan (Dashboard)
    │       ├── transactions/page.tsx # Screen 3: Giao dịch
    │       ├── categories/page.tsx   # Screen 4: Danh mục & Ví tiền
    │       ├── budgets/page.tsx      # Screen 5: Ngân sách
    │       ├── reports/page.tsx      # Screen 6: Báo cáo & Xuất CSV
    │       └── settings/page.tsx     # Screen 7: Cài đặt
    ├── components/
    │   ├── ui/                    # Reusable Radix/Tailwind UI primitives + skeleton + empty state
    │   ├── app-shell.tsx          # Desktop sidebar, mobile bottom nav, Quick-Add button
    │   ├── auth-guard.tsx         # Token & /auth/me verification guard
    │   ├── month-picker.tsx       # Vietnamese month navigation (Tháng MM/YYYY)
    │   ├── providers.tsx          # ThemeProvider, QueryClientProvider, QuickAdd context
    │   └── transaction-dialog.tsx # Shared Add/Edit Transaction modal
    ├── hooks/
    │   └── use-transaction-mutations.ts # Optimistic create/update/delete wrappers
    └── lib/
        ├── api-client.ts          # Axios instance, refresh interceptor, Orval mutator, CSV downloader
        ├── auth-tokens.ts         # SSR-safe localStorage access & refresh token storage
        ├── format.ts              # VND formatter, dd/MM/yyyy date helpers, Lucide icon map
        └── utils.ts               # cn() class merge helper
```

---

## 3. API Layer & Token Refresh Flow

1. **Base URL**: Configured exclusively via `process.env.NEXT_PUBLIC_API_URL` (no hardcoded URLs in components or services).
2. **Request Interceptor**: Reads `access_token` from `auth-tokens.ts` and injects `Authorization: Bearer <token>`.
3. **Response Interceptor (`401` Handling)**:
   - Excludes `/api/v1/auth/login`, `/api/v1/auth/register`, and `/api/v1/auth/refresh`.
   - Uses a single shared `refreshPromise` so multiple simultaneous `401` responses trigger only **one** `POST /api/v1/auth/refresh` call.
   - On refresh success: updates stored tokens and retries queued requests with the new `access_token`.
   - On refresh failure or missing refresh token: clears tokens, clears React Query cache if available, and redirects to `/login`.
4. **Error Normalization**: `getApiErrorMessage(error: unknown)` maps FastAPI `{"detail": ..., "code": "..."}` error codes (e.g., `INVALID_CREDENTIALS`, `EMAIL_ALREADY_EXISTS`, `WALLET_HAS_TRANSACTIONS`, `CATEGORY_IN_USE`, `SYSTEM_CATEGORY_IMMUTABLE`, `BUDGET_ALREADY_EXISTS`, `CATEGORY_TYPE_MISMATCH`) into clear Vietnamese toast/form messages.

---

## 4. Optimistic Updates Strategy

`src/hooks/use-transaction-mutations.ts` wraps the Orval-generated create, update, and delete transaction mutations:
- **`onMutate`**: Cancels active `/api/v1/transactions` queries, snapshots all matching cached query entries (`getQueriesData`), and immediately updates the paginated list items and `total` count in cache (adding temporary item on create, updating matching item on edit, removing item on delete).
- **`onError`**: Restores every snapshotted cache entry and displays a Vietnamese error toast via `sonner`.
- **`onSettled`**: Invalidates transactions, wallets (recomputes dynamic balances), budgets status, and reports queries (`summary`, `by-category`, `monthly-trend`) so derived aggregates stay 100% consistent with the backend.

---

## 5. Design Tokens & Screen Specifications

- **Theme**: Soft neutral canvas (`#F8FAFC` light / `#090D16` dark), crisp white/slate surfaces (`#FFFFFF` / `#111827`), subtle `1px` borders, `rounded-xl` cards, single emerald primary accent (`#059669` light / `#10B981` dark), semantic colors (`emerald` income, `rose` expense, `amber` budget warning `80–100%`, `rose` over-budget `> 100%`).
- **Navigation**: Fixed 256px sidebar on desktop (`md:`) with user badge and always-visible `+ Thêm giao dịch` CTA; compact top header + floating Quick-Add + fixed bottom navigation bar on mobile.
- **Screens**:
  1. **Đăng nhập / Đăng ký** (`/login`, `/register`): Centered fintech auth card, Zod validation, demo credentials quick-fill on login.
  2. **Tổng quan** (`/`): Month selector, 3 KPI cards (Tổng thu nhập, Tổng chi tiêu, Số dư ròng tháng + Tổng số dư ví), Donut chart by category, 12-month trend chart, 5 recent transactions, budget progress bars.
  3. **Giao dịch** (`/transactions`): Multi-filter bar (search, type, category, wallet, date range), sortable table (desktop) / card list (mobile), pagination, Add/Edit dialog, Delete `AlertDialog` confirmation, always-visible Quick-Add button.
  4. **Danh mục & Ví tiền** (`/categories`): Tabbed view (`Ví tiền` / `Danh mục`), wallet cards with live computed balance, custom category creation with Lucide icon & hex color picker, system categories badged `Mặc định` (immutable).
  5. **Ngân sách** (`/budgets`): Month selector, overall budget summary card, per-category progress bars color-coded `< 80%` (green), `80–100%` (amber), `> 100%` (red), expense-only category picker.
  6. **Báo cáo** (`/reports`): Month/year selectors, category pie/donut breakdown + table, 12-month income vs expense bar chart + balance trend, `Xuất CSV` authenticated download button.
  7. **Cài đặt** (`/settings`): Profile & currency editor (`PATCH /api/v1/auth/me`), light/dark/system theme selector (`next-themes`), and sign-out button.
