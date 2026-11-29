from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import MonthStr, PositiveMoney


class BudgetCreate(BaseModel):
    """Payload to create a monthly expense budget for a category."""

    category_id: int = Field(gt=0)
    month: MonthStr
    limit_amount: PositiveMoney


class BudgetUpdate(BaseModel):
    """Payload to update a budget's monthly limit."""

    limit_amount: PositiveMoney


class BudgetResponse(BaseModel):
    """Budget detail response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    category_id: int
    category_name: str
    month: str
    limit_amount: int


class BudgetStatusItem(BaseModel):
    """Per-category budget utilization status for a month."""

    budget_id: int
    category_id: int
    category_name: str
    category_icon: str
    category_color: str
    month: str
    limit: int
    spent: int
    remaining: int
    percent: float
    is_over_budget: bool


class BudgetStatusListResponse(BaseModel):
    """Monthly budget utilization summary and per-category breakdown."""

    month: str
    total_limit: int
    total_spent: int
    total_remaining: int
    overall_percent: float
    items: list[BudgetStatusItem]
