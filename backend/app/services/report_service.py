import csv
import io
from datetime import date

from sqlalchemy.orm import Session

from app.core.dates import (
    calc_percent,
    date_range_bounds_utc,
    ensure_utc,
    month_bounds_utc,
    year_bounds_utc,
)
from app.core.exceptions import ValidationAppError
from app.models.enums import TransactionType
from app.repositories.category_repo import CategoryRepository
from app.repositories.transaction_repo import TransactionRepository
from app.schemas.report import (
    CategoryBreakdownItem,
    CategoryBreakdownResponse,
    MonthlySummaryResponse,
    MonthlyTrendItem,
    MonthlyTrendResponse,
)
from app.schemas.transaction import TransactionFilterParams
from app.services.transaction_service import TransactionService


def _sanitize_csv_cell(value: str | None) -> str:
    if not value:
        return ""
    if value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{value}"
    return value


class ReportService:
    """Aggregation and CSV export reporting service."""

    @staticmethod
    def get_monthly_summary(db: Session, user_id: int, month: str) -> MonthlySummaryResponse:
        start_utc, end_utc = month_bounds_utc(month)
        totals = TransactionRepository.sum_by_type_in_range(
            db, user_id=user_id, start_utc=start_utc, end_utc=end_utc
        )
        income = totals[TransactionType.INCOME]
        expense = totals[TransactionType.EXPENSE]
        return MonthlySummaryResponse(
            month=month,
            total_income=income,
            total_expense=expense,
            balance=income - expense,
        )

    @staticmethod
    def get_by_category(
        db: Session,
        user_id: int,
        *,
        date_from: date,
        date_to: date,
        tx_type: TransactionType,
    ) -> CategoryBreakdownResponse:
        if date_from > date_to:
            raise ValidationAppError(
                detail="date_from cannot be after date_to",
                code="INVALID_DATE_RANGE",
            )

        start_utc, end_utc = date_range_bounds_utc(date_from, date_to)
        assert start_utc is not None and end_utc is not None

        raw_totals = TransactionRepository.sum_by_category_in_range(
            db,
            user_id=user_id,
            start_utc=start_utc,
            end_utc=end_utc,
            tx_type=tx_type,
        )
        categories = {
            cat.id: cat for cat in CategoryRepository.list_accessible(db, user_id, tx_type)
        }
        grand_total = sum(amount for _, amount in raw_totals)

        items: list[CategoryBreakdownItem] = []
        for cat_id, amount in raw_totals:
            cat = categories.get(cat_id)
            if cat is None:
                continue
            items.append(
                CategoryBreakdownItem(
                    category_id=cat.id,
                    category_name=cat.name,
                    category_icon=cat.icon,
                    category_color=cat.color,
                    total_amount=amount,
                    percent=calc_percent(amount, grand_total),
                )
            )

        items.sort(key=lambda item: (-item.total_amount, item.category_id))
        return CategoryBreakdownResponse(
            date_from=date_from,
            date_to=date_to,
            type=tx_type,
            total_amount=grand_total,
            items=items,
        )

    @staticmethod
    def get_monthly_trend(db: Session, user_id: int, year: int) -> MonthlyTrendResponse:
        start_utc, end_utc = year_bounds_utc(year)
        rows = TransactionRepository.list_amounts_in_range(
            db, user_id=user_id, start_utc=start_utc, end_utc=end_utc
        )

        monthly_income: dict[int, int] = dict.fromkeys(range(1, 13), 0)
        monthly_expense: dict[int, int] = dict.fromkeys(range(1, 13), 0)

        for occurred_at, tx_type, amount in rows:
            month_num = ensure_utc(occurred_at).month
            if tx_type == TransactionType.INCOME:
                monthly_income[month_num] += amount
            else:
                monthly_expense[month_num] += amount

        items = [
            MonthlyTrendItem(
                month=f"{year}-{month_num:02d}",
                income=monthly_income[month_num],
                expense=monthly_expense[month_num],
                balance=monthly_income[month_num] - monthly_expense[month_num],
            )
            for month_num in range(1, 13)
        ]
        return MonthlyTrendResponse(year=year, items=items)

    @staticmethod
    def export_transactions_csv(
        db: Session, user_id: int, filters: TransactionFilterParams
    ) -> bytes:
        TransactionService.validate_filter_ranges(filters)
        rows = TransactionRepository.list_for_export(db, user_id, filters)

        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(
            [
                "id",
                "occurred_at",
                "type",
                "amount",
                "wallet",
                "category",
                "note",
                "created_at",
            ]
        )
        for tx in rows:
            writer.writerow(
                [
                    tx.id,
                    ensure_utc(tx.occurred_at).isoformat(),
                    tx.type.value,
                    tx.amount,
                    _sanitize_csv_cell(tx.wallet.name),
                    _sanitize_csv_cell(tx.category.name),
                    _sanitize_csv_cell(tx.note),
                    ensure_utc(tx.created_at).isoformat(),
                ]
            )
        return buffer.getvalue().encode("utf-8-sig")
