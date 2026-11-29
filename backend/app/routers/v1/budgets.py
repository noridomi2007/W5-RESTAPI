from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.budget import (
    BudgetCreate,
    BudgetResponse,
    BudgetStatusListResponse,
    BudgetUpdate,
)
from app.schemas.common import MonthStr
from app.services.budget_service import BudgetService

router = APIRouter(prefix="/budgets", tags=["Budgets"])


@router.get(
    "/status",
    response_model=BudgetStatusListResponse,
    status_code=status.HTTP_200_OK,
    summary="Get budget status (limit, spent, remaining, percent) for a month",
)
def get_budget_status(
    month: Annotated[MonthStr, Query(description="Target month in YYYY-MM format")],
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> BudgetStatusListResponse:
    return BudgetService.get_budget_status(db, current_user.id, month)


@router.get(
    "",
    response_model=list[BudgetResponse],
    status_code=status.HTTP_200_OK,
    summary="List user budgets",
)
def list_budgets(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    month: Annotated[
        MonthStr | None, Query(description="Optional filter in YYYY-MM format")
    ] = None,
) -> list[BudgetResponse]:
    return BudgetService.list_budgets(db, current_user.id, month)


@router.post(
    "",
    response_model=BudgetResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a monthly budget for an expense category",
)
def create_budget(
    payload: BudgetCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> BudgetResponse:
    return BudgetService.create_budget(db, current_user.id, payload)


@router.get(
    "/{budget_id}",
    response_model=BudgetResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a budget by ID",
)
def get_budget(
    budget_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> BudgetResponse:
    return BudgetService.get_budget(db, current_user.id, budget_id)


@router.patch(
    "/{budget_id}",
    response_model=BudgetResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a budget limit",
)
def update_budget(
    budget_id: int,
    payload: BudgetUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> BudgetResponse:
    return BudgetService.update_budget(db, current_user.id, budget_id, payload)


@router.delete(
    "/{budget_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a budget",
)
def delete_budget(
    budget_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    BudgetService.delete_budget(db, current_user.id, budget_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
