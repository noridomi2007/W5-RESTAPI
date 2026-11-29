from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.enums import TransactionType
from app.models.user import User
from app.schemas.common import MonthStr, NonNegativeMoney
from app.schemas.report import (
    CategoryBreakdownResponse,
    MonthlySummaryResponse,
    MonthlyTrendResponse,
)
from app.schemas.transaction import TransactionFilterParams
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get(
    "/summary",
    response_model=MonthlySummaryResponse,
    status_code=status.HTTP_200_OK,
    summary="Get monthly total income, expense, and net balance",
)
def get_monthly_summary(
    month: Annotated[MonthStr, Query(description="Target month in YYYY-MM format")],
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> MonthlySummaryResponse:
    return ReportService.get_monthly_summary(db, current_user.id, month)


@router.get(
    "/by-category",
    response_model=CategoryBreakdownResponse,
    status_code=status.HTTP_200_OK,
    summary="Get category breakdown for pie charts",
)
def get_by_category(
    date_from: Annotated[date, Query(description="Inclusive start date (YYYY-MM-DD)")],
    date_to: Annotated[date, Query(description="Inclusive end date (YYYY-MM-DD)")],
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    type: Annotated[TransactionType, Query(description="Transaction type (income|expense)")] = (
        TransactionType.EXPENSE
    ),
) -> CategoryBreakdownResponse:
    return ReportService.get_by_category(
        db, current_user.id, date_from=date_from, date_to=date_to, tx_type=type
    )


@router.get(
    "/monthly-trend",
    response_model=MonthlyTrendResponse,
    status_code=status.HTTP_200_OK,
    summary="Get 12-month income and expense trend for a year",
)
def get_monthly_trend(
    year: Annotated[int, Query(ge=1970, le=2100, description="Calendar year (YYYY)")],
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> MonthlyTrendResponse:
    return ReportService.get_monthly_trend(db, current_user.id, year)


@router.get(
    "/export.csv",
    response_class=Response,
    status_code=status.HTTP_200_OK,
    summary="Export filtered transactions as CSV",
    responses={
        200: {
            "content": {"text/csv": {}},
            "description": "UTF-8 CSV file containing matching transactions",
        }
    },
)
def export_transactions_csv(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    date_from: Annotated[
        date | None, Query(description="Inclusive start date (YYYY-MM-DD)")
    ] = None,
    date_to: Annotated[date | None, Query(description="Inclusive end date (YYYY-MM-DD)")] = None,
    type: Annotated[TransactionType | None, Query()] = None,
    category_id: Annotated[int | None, Query(gt=0)] = None,
    wallet_id: Annotated[int | None, Query(gt=0)] = None,
    search: Annotated[str | None, Query(max_length=200)] = None,
    min_amount: Annotated[NonNegativeMoney | None, Query()] = None,
    max_amount: Annotated[NonNegativeMoney | None, Query()] = None,
    sort_by: Annotated[Literal["occurred_at", "amount", "created_at"], Query()] = "occurred_at",
    sort_order: Annotated[Literal["asc", "desc"], Query()] = "desc",
) -> Response:
    filters = TransactionFilterParams(
        date_from=date_from,
        date_to=date_to,
        type=type,
        category_id=category_id,
        wallet_id=wallet_id,
        search=search,
        min_amount=min_amount,
        max_amount=max_amount,
        sort_by=sort_by,
        sort_order=sort_order,
        page=1,
        page_size=100,
    )
    csv_bytes = ReportService.export_transactions_csv(db, current_user.id, filters)
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="transactions.csv"'},
    )
