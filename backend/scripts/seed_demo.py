"""Seed 3 months of realistic VND demo data for the Personal Expense Management API.

Usage:
    python -m scripts.seed_demo
    python -m scripts.seed_demo --reset
"""

from __future__ import annotations

import argparse
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.core.security import hash_password
from app.db.seed import seed_default_categories
from app.db.session import SessionLocal
from app.models.budget import Budget
from app.models.category import Category
from app.models.enums import TransactionType
from app.models.transaction import Transaction
from app.models.user import User
from app.models.wallet import Wallet

DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "DemoPass123!"
DEMO_FULL_NAME = "Nguyễn Minh Demo"


def _shift_month(year: int, month: int, delta: int) -> tuple[int, int]:
    total_months = year * 12 + (month - 1) + delta
    return total_months // 12, (total_months % 12) + 1


def _build_demo_transactions(
    year: int,
    month: int,
    month_idx: int,
) -> list[tuple[int, str, str, TransactionType, int, str]]:
    """Return deterministic (day, wallet_name, category_name, type, amount, note) tuples."""
    entries: list[tuple[int, str, str, TransactionType, int, str]] = [
        (
            5,
            "Vietcombank",
            "Lương",
            TransactionType.INCOME,
            22_000_000,
            f"Lương tháng {month:02d}/{year}",
        ),
        (
            18,
            "Vietcombank",
            "Freelance",
            TransactionType.INCOME,
            3_500_000 + month_idx * 500_000,
            f"Dự án thiết kế API T{month:02d}",
        ),
        (1, "Vietcombank", "Nhà ở", TransactionType.EXPENSE, 5_500_000, "Tiền thuê căn hộ"),
        (
            10,
            "Vietcombank",
            "Hóa đơn",
            TransactionType.EXPENSE,
            950_000 + month_idx * 60_000,
            "Tiền điện, nước, internet",
        ),
        (2, "Tiền mặt", "Ăn uống", TransactionType.EXPENSE, 65_000, "Phở bò & trà đá sáng"),
        (3, "MoMo", "Cà phê & Trà sữa", TransactionType.EXPENSE, 55_000, "Cà phê sữa đá Highlands"),
        (4, "Tiền mặt", "Di chuyển", TransactionType.EXPENSE, 120_000, "Đổ xăng xe máy"),
        (6, "MoMo", "Ăn uống", TransactionType.EXPENSE, 185_000, "Cơm trưa cùng đồng nghiệp"),
        (7, "MoMo", "Giải trí", TransactionType.EXPENSE, 240_000, "Vé xem phim cuối tuần"),
        (8, "Tiền mặt", "Ăn uống", TransactionType.EXPENSE, 320_000, "Đi siêu thị đồ ăn tuần"),
        (9, "MoMo", "Di chuyển", TransactionType.EXPENSE, 85_000, "GrabBike đi họp"),
        (
            11,
            "Vietcombank",
            "Giáo dục",
            TransactionType.EXPENSE,
            690_000,
            "Sách kỹ thuật & khóa học",
        ),
        (12, "MoMo", "Cà phê & Trà sữa", TransactionType.EXPENSE, 69_000, "Trà ô long kem cheese"),
        (13, "Tiền mặt", "Ăn uống", TransactionType.EXPENSE, 145_000, "Bún chả & nước sấu"),
        (
            14,
            "Vietcombank",
            "Mua sắm",
            TransactionType.EXPENSE,
            780_000 + month_idx * 120_000,
            "Quần áo & đồ gia dụng",
        ),
        (15, "MoMo", "Di chuyển", TransactionType.EXPENSE, 95_000, "GrabCar trời mưa"),
        (16, "Tiền mặt", "Sức khỏe", TransactionType.EXPENSE, 250_000, "Vitamin & thuốc cảm"),
        (17, "MoMo", "Ăn uống", TransactionType.EXPENSE, 420_000, "Lẩu tối thứ Bảy"),
        (19, "MoMo", "Cà phê & Trà sữa", TransactionType.EXPENSE, 59_000, "Cold brew làm việc"),
        (20, "Tiền mặt", "Ăn uống", TransactionType.EXPENSE, 290_000, "Mua thực phẩm tươi sống"),
        (21, "MoMo", "Giải trí", TransactionType.EXPENSE, 199_000, "Gói streaming & nhạc"),
        (22, "Tiền mặt", "Di chuyển", TransactionType.EXPENSE, 110_000, "Đổ xăng & rửa xe"),
        (24, "Vietcombank", "Mua sắm", TransactionType.EXPENSE, 460_000, "Phụ kiện bàn làm việc"),
        (26, "MoMo", "Ăn uống", TransactionType.EXPENSE, 260_000, "Ăn tối cuối tháng"),
        (27, "Tiền mặt", "Khác", TransactionType.EXPENSE, 150_000, "Chi phí phát sinh lặt vặt"),
    ]
    if month_idx == 2:
        entries.append(
            (
                25,
                "Vietcombank",
                "Thưởng",
                TransactionType.INCOME,
                4_000_000,
                "Thưởng hoàn thành quý",
            )
        )
    return entries


def seed_demo_data(db: Session, *, reset: bool = False) -> None:
    """Seed 3 months of realistic demo data idempotently."""
    seed_default_categories(db)

    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is not None and reset:
        db.delete(user)
        db.commit()
        user = None

    if user is None:
        user = User(
            email=DEMO_EMAIL,
            hashed_password=hash_password(DEMO_PASSWORD),
            full_name=DEMO_FULL_NAME,
            currency="VND",
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    existing_tx_count = len(
        db.scalars(select(Transaction.id).where(Transaction.user_id == user.id).limit(1)).all()
    )
    if existing_tx_count > 0:
        print(f"Demo data already exists for {DEMO_EMAIL} (skipping; pass --reset to recreate).")
        return

    wallets_spec = [
        ("Tiền mặt", 5_000_000),
        ("Vietcombank", 15_000_000),
        ("MoMo", 6_000_000),
    ]
    wallet_map: dict[str, Wallet] = {}
    for w_name, initial_balance in wallets_spec:
        wallet = db.scalar(select(Wallet).where(Wallet.user_id == user.id, Wallet.name == w_name))
        if wallet is None:
            wallet = Wallet(user_id=user.id, name=w_name, initial_balance=initial_balance)
            db.add(wallet)
            db.flush()
        wallet_map[w_name] = wallet

    custom_cats_spec = [
        ("Cà phê & Trà sữa", TransactionType.EXPENSE, "coffee", "#A855F7"),
        ("Freelance", TransactionType.INCOME, "laptop", "#0EA5E9"),
    ]
    for c_name, c_type, c_icon, c_color in custom_cats_spec:
        existing_cat = db.scalar(
            select(Category).where(
                Category.user_id == user.id,
                Category.name == c_name,
                Category.type == c_type,
            )
        )
        if existing_cat is None:
            db.add(
                Category(
                    user_id=user.id,
                    name=c_name,
                    type=c_type,
                    icon=c_icon,
                    color=c_color,
                )
            )
    db.flush()

    all_cats = db.scalars(
        select(Category).where((Category.user_id.is_(None)) | (Category.user_id == user.id))
    ).all()
    cat_map = {cat.name: cat for cat in all_cats}

    now = datetime.now(UTC)
    target_months = [_shift_month(now.year, now.month, offset) for offset in (-2, -1, 0)]

    tx_count = 0
    budget_count = 0
    budget_limits = {
        "Ăn uống": 3_000_000,
        "Di chuyển": 800_000,
        "Nhà ở": 5_500_000,
        "Hóa đơn": 1_200_000,
        "Mua sắm": 1_500_000,
        "Giải trí": 700_000,
    }

    for idx, (yr, mo) in enumerate(target_months):
        month_str = f"{yr}-{mo:02d}"
        for cat_name, limit_amount in budget_limits.items():
            cat = cat_map[cat_name]
            existing_budget = db.scalar(
                select(Budget).where(
                    Budget.user_id == user.id,
                    Budget.category_id == cat.id,
                    Budget.month == month_str,
                )
            )
            if existing_budget is None:
                db.add(
                    Budget(
                        user_id=user.id,
                        category_id=cat.id,
                        month=month_str,
                        limit_amount=limit_amount,
                    )
                )
                budget_count += 1

        for day, wallet_name, cat_name, tx_type, amount, note in _build_demo_transactions(
            yr, mo, idx
        ):
            occurred_at = datetime(yr, mo, day, 10, 0, tzinfo=UTC)
            db.add(
                Transaction(
                    user_id=user.id,
                    wallet_id=wallet_map[wallet_name].id,
                    category_id=cat_map[cat_name].id,
                    type=tx_type,
                    amount=amount,
                    note=note,
                    occurred_at=occurred_at,
                )
            )
            tx_count += 1

    db.commit()
    print(
        f"Seeded demo data for {DEMO_EMAIL} (password: {DEMO_PASSWORD}): "
        f"{len(wallet_map)} wallets, {tx_count} transactions, {budget_count} budgets across "
        f"{target_months[0][0]}-{target_months[0][1]:02d}..{target_months[-1][0]}-{target_months[-1][1]:02d}."
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed 3 months of demo expense data.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Delete and recreate the demo user before seeding.",
    )
    args = parser.parse_args()

    with SessionLocal() as db:
        seed_demo_data(db, reset=args.reset)


if __name__ == "__main__":
    main()
