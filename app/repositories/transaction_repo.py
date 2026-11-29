from datetime import datetime
from typing import Literal

from sqlalchemy import ColumnElement, asc, desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.dates import date_range_bounds_utc
from app.models.enums import TransactionType
from app.models.transaction import Transaction
from app.schemas.transaction import TransactionFilterParams


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


class TransactionRepository:
    """Data access layer for Transaction entities scoped by user_id."""

    @staticmethod
    def _build_filters(user_id: int, filters: TransactionFilterParams) -> list[ColumnElement[bool]]:
        conditions: list[ColumnElement[bool]] = [Transaction.user_id == user_id]
        start_utc, end_utc = date_range_bounds_utc(filters.date_from, filters.date_to)

        if start_utc is not None:
            conditions.append(Transaction.occurred_at >= start_utc)
        if end_utc is not None:
            conditions.append(Transaction.occurred_at < end_utc)
        if filters.type is not None:
            conditions.append(Transaction.type == filters.type)
        if filters.category_id is not None:
            conditions.append(Transaction.category_id == filters.category_id)
        if filters.wallet_id is not None:
            conditions.append(Transaction.wallet_id == filters.wallet_id)
        if filters.min_amount is not None:
            conditions.append(Transaction.amount >= filters.min_amount)
        if filters.max_amount is not None:
            conditions.append(Transaction.amount <= filters.max_amount)
        if filters.search is not None and filters.search.strip():
            escaped = _escape_like(filters.search.strip())
            conditions.append(Transaction.note.is_not(None))
            conditions.append(Transaction.note.ilike(f"%{escaped}%", escape="\\"))

        return conditions

    @staticmethod
    def _order_clause(
        sort_by: Literal["occurred_at", "amount", "created_at"],
        sort_order: Literal["asc", "desc"],
    ):
        column_map = {
            "occurred_at": Transaction.occurred_at,
            "amount": Transaction.amount,
            "created_at": Transaction.created_at,
        }
        col = column_map[sort_by]
        primary = asc(col) if sort_order == "asc" else desc(col)
        secondary = asc(Transaction.id) if sort_order == "asc" else desc(Transaction.id)
        return primary, secondary

    @staticmethod
    def get_by_id(db: Session, user_id: int, transaction_id: int) -> Transaction | None:
        stmt = (
            select(Transaction)
            .options(joinedload(Transaction.wallet), joinedload(Transaction.category))
            .where(Transaction.id == transaction_id, Transaction.user_id == user_id)
        )
        return db.scalar(stmt)

    @classmethod
    def list_filtered(
        cls, db: Session, user_id: int, filters: TransactionFilterParams
    ) -> tuple[list[Transaction], int]:
        conditions = cls._build_filters(user_id, filters)
        count_stmt = select(func.count(Transaction.id)).where(*conditions)
        total = int(db.scalar(count_stmt) or 0)

        primary_order, secondary_order = cls._order_clause(filters.sort_by, filters.sort_order)
        offset = (filters.page - 1) * filters.page_size
        stmt = (
            select(Transaction)
            .options(joinedload(Transaction.wallet), joinedload(Transaction.category))
            .where(*conditions)
            .order_by(primary_order, secondary_order)
            .offset(offset)
            .limit(filters.page_size)
        )
        items = list(db.scalars(stmt).all())
        return items, total

    @classmethod
    def list_for_export(
        cls, db: Session, user_id: int, filters: TransactionFilterParams
    ) -> list[Transaction]:
        conditions = cls._build_filters(user_id, filters)
        primary_order, secondary_order = cls._order_clause(filters.sort_by, filters.sort_order)
        stmt = (
            select(Transaction)
            .options(joinedload(Transaction.wallet), joinedload(Transaction.category))
            .where(*conditions)
            .order_by(primary_order, secondary_order)
        )
        return list(db.scalars(stmt).all())

    @staticmethod
    def create(
        db: Session,
        *,
        user_id: int,
        wallet_id: int,
        category_id: int,
        tx_type: TransactionType,
        amount: int,
        note: str | None,
        occurred_at: datetime,
    ) -> Transaction:
        tx = Transaction(
            user_id=user_id,
            wallet_id=wallet_id,
            category_id=category_id,
            type=tx_type,
            amount=amount,
            note=note,
            occurred_at=occurred_at,
        )
        db.add(tx)
        db.commit()
        return TransactionRepository.get_by_id(db, user_id, tx.id) or tx

    @staticmethod
    def save(db: Session, tx: Transaction) -> Transaction:
        db.add(tx)
        db.commit()
        return TransactionRepository.get_by_id(db, tx.user_id, tx.id) or tx

    @staticmethod
    def delete(db: Session, tx: Transaction) -> None:
        db.delete(tx)
        db.commit()

    @staticmethod
    def sum_by_category_in_range(
        db: Session,
        *,
        user_id: int,
        start_utc: datetime,
        end_utc: datetime,
        tx_type: TransactionType,
    ) -> list[tuple[int, int]]:
        """Return (category_id, total_amount) pairs within [start_utc, end_utc)."""
        stmt = (
            select(Transaction.category_id, func.coalesce(func.sum(Transaction.amount), 0))
            .where(
                Transaction.user_id == user_id,
                Transaction.type == tx_type,
                Transaction.occurred_at >= start_utc,
                Transaction.occurred_at < end_utc,
            )
            .group_by(Transaction.category_id)
        )
        rows = db.execute(stmt).all()
        return [(int(cat_id), int(total)) for cat_id, total in rows]

    @staticmethod
    def sum_by_type_in_range(
        db: Session,
        *,
        user_id: int,
        start_utc: datetime,
        end_utc: datetime,
    ) -> dict[TransactionType, int]:
        """Return total income and total expense within [start_utc, end_utc)."""
        stmt = (
            select(Transaction.type, func.coalesce(func.sum(Transaction.amount), 0))
            .where(
                Transaction.user_id == user_id,
                Transaction.occurred_at >= start_utc,
                Transaction.occurred_at < end_utc,
            )
            .group_by(Transaction.type)
        )
        totals = {TransactionType.INCOME: 0, TransactionType.EXPENSE: 0}
        for tx_type, total in db.execute(stmt).all():
            totals[TransactionType(tx_type)] = int(total)
        return totals

    @staticmethod
    def list_amounts_in_range(
        db: Session,
        *,
        user_id: int,
        start_utc: datetime,
        end_utc: datetime,
    ) -> list[tuple[datetime, TransactionType, int]]:
        """Fetch (occurred_at, type, amount) tuples for monthly trend aggregation."""
        stmt = select(Transaction.occurred_at, Transaction.type, Transaction.amount).where(
            Transaction.user_id == user_id,
            Transaction.occurred_at >= start_utc,
            Transaction.occurred_at < end_utc,
        )
        return [
            (occurred_at, TransactionType(tx_type), int(amount))
            for occurred_at, tx_type, amount in db.execute(stmt).all()
        ]
