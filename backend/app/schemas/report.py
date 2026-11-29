from datetime import date

from pydantic import BaseModel

from app.models.enums import TransactionType


class MonthlySummaryResponse(BaseModel):
    """Monthly income, expense, and net balance summary."""

    month: str
    total_income: int
    total_expense: int
    balance: int


class CategoryBreakdownItem(BaseModel):
    """Aggregated spending or income for a single category."""

    category_id: int
    category_name: str
    category_icon: str
    category_color: str
    total_amount: int
    percent: float


class CategoryBreakdownResponse(BaseModel):
    """Category breakdown report for pie/donut charts."""

    date_from: date
    date_to: date
    type: TransactionType
    total_amount: int
    items: list[CategoryBreakdownItem]


class MonthlyTrendItem(BaseModel):
    """Single month cashflow point within an annual trend series."""

    month: str
    income: int
    expense: int
    balance: int


class MonthlyTrendResponse(BaseModel):
    """12-month cashflow trend for a calendar year."""

    year: int
    items: list[MonthlyTrendItem]
