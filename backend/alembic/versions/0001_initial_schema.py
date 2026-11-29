"""Initial schema and default categories

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-11-29 23:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0001_initial_schema"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("currency", sa.String(length=10), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)

    op.create_table(
        "wallets",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("initial_balance", sa.BigInteger(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "name", name="uq_wallets_user_name"),
    )
    op.create_index(op.f("ix_wallets_user_id"), "wallets", ["user_id"], unique=False)

    op.create_table(
        "categories",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column(
            "type",
            sa.Enum("income", "expense", name="transaction_type", native_enum=False, length=16),
            nullable=False,
        ),
        sa.Column("icon", sa.String(length=64), nullable=False),
        sa.Column("color", sa.String(length=7), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "name", "type", name="uq_categories_user_name_type"),
    )
    op.create_index(op.f("ix_categories_user_id"), "categories", ["user_id"], unique=False)

    op.create_table(
        "transactions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("wallet_id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column(
            "type",
            sa.Enum("income", "expense", name="transaction_type", native_enum=False, length=16),
            nullable=False,
        ),
        sa.Column("amount", sa.BigInteger(), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_transactions_amount_positive"),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["wallet_id"], ["wallets.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_transactions_user_category", "transactions", ["user_id", "category_id"], unique=False
    )
    op.create_index(
        "ix_transactions_user_occurred_at", "transactions", ["user_id", "occurred_at"], unique=False
    )
    op.create_index(
        "ix_transactions_user_wallet", "transactions", ["user_id", "wallet_id"], unique=False
    )

    op.create_table(
        "budgets",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column("month", sa.String(length=7), nullable=False),
        sa.Column("limit_amount", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("limit_amount > 0", name="ck_budgets_limit_positive"),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id", "category_id", "month", name="uq_budgets_user_category_month"
        ),
    )
    op.create_index(op.f("ix_budgets_user_id"), "budgets", ["user_id"], unique=False)

    categories_table = sa.table(
        "categories",
        sa.column("user_id", sa.Integer()),
        sa.column("name", sa.String()),
        sa.column("type", sa.String()),
        sa.column("icon", sa.String()),
        sa.column("color", sa.String()),
    )
    op.bulk_insert(
        categories_table,
        [
            {
                "user_id": None,
                "name": "Ăn uống",
                "type": "expense",
                "icon": "utensils",
                "color": "#EF4444",
            },
            {
                "user_id": None,
                "name": "Di chuyển",
                "type": "expense",
                "icon": "car",
                "color": "#F97316",
            },
            {
                "user_id": None,
                "name": "Nhà ở",
                "type": "expense",
                "icon": "home",
                "color": "#EAB308",
            },
            {
                "user_id": None,
                "name": "Hóa đơn",
                "type": "expense",
                "icon": "receipt",
                "color": "#8B5CF6",
            },
            {
                "user_id": None,
                "name": "Mua sắm",
                "type": "expense",
                "icon": "shopping-bag",
                "color": "#EC4899",
            },
            {
                "user_id": None,
                "name": "Giải trí",
                "type": "expense",
                "icon": "film",
                "color": "#06B6D4",
            },
            {
                "user_id": None,
                "name": "Sức khỏe",
                "type": "expense",
                "icon": "heart-pulse",
                "color": "#10B981",
            },
            {
                "user_id": None,
                "name": "Giáo dục",
                "type": "expense",
                "icon": "graduation-cap",
                "color": "#3B82F6",
            },
            {
                "user_id": None,
                "name": "Lương",
                "type": "income",
                "icon": "wallet",
                "color": "#22C55E",
            },
            {
                "user_id": None,
                "name": "Thưởng",
                "type": "income",
                "icon": "gift",
                "color": "#14B8A6",
            },
            {
                "user_id": None,
                "name": "Khác",
                "type": "expense",
                "icon": "ellipsis",
                "color": "#64748B",
            },
        ],
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_budgets_user_id"), table_name="budgets")
    op.drop_table("budgets")
    op.drop_index("ix_transactions_user_wallet", table_name="transactions")
    op.drop_index("ix_transactions_user_occurred_at", table_name="transactions")
    op.drop_index("ix_transactions_user_category", table_name="transactions")
    op.drop_table("transactions")
    op.drop_index(op.f("ix_categories_user_id"), table_name="categories")
    op.drop_table("categories")
    op.drop_index(op.f("ix_wallets_user_id"), table_name="wallets")
    op.drop_table("wallets")
    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_table("users")
