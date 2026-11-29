from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dates import calc_percent, month_bounds_utc
from app.core.exceptions import ConflictError, NotFoundError, ValidationAppError
from app.models.budget import Budget
from app.models.enums import TransactionType
from app.repositories.budget_repo import BudgetRepository
from app.repositories.category_repo import CategoryRepository
from app.repositories.transaction_repo import TransactionRepository
from app.schemas.budget import (
    BudgetCreate,
    BudgetResponse,
    BudgetStatusItem,
    BudgetStatusListResponse,
    BudgetUpdate,
)


def _to_response(budget: Budget) -> BudgetResponse:
    return BudgetResponse(
        id=budget.id,
        category_id=budget.category_id,
        category_name=budget.category.name,
        month=budget.month,
        limit_amount=budget.limit_amount,
    )


class BudgetService:
    """Business logic for monthly category budgets and spending utilization."""

    @staticmethod
    def list_budgets(db: Session, user_id: int, month: str | None = None) -> list[BudgetResponse]:
        budgets = BudgetRepository.list_by_user(db, user_id, month)
        return [_to_response(b) for b in budgets]

    @staticmethod
    def get_budget(db: Session, user_id: int, budget_id: int) -> BudgetResponse:
        budget = BudgetRepository.get_by_id(db, user_id, budget_id)
        if budget is None:
            raise NotFoundError(detail="Budget not found", code="BUDGET_NOT_FOUND")
        return _to_response(budget)

    @staticmethod
    def create_budget(db: Session, user_id: int, payload: BudgetCreate) -> BudgetResponse:
        category = CategoryRepository.get_accessible(db, user_id, payload.category_id)
        if category is None:
            raise NotFoundError(detail="Category not found", code="CATEGORY_NOT_FOUND")
        if category.type != TransactionType.EXPENSE:
            raise ValidationAppError(
                detail="Budgets can only be created for expense categories",
                code="BUDGET_CATEGORY_MUST_BE_EXPENSE",
            )

        existing = BudgetRepository.get_by_user_category_month(
            db, user_id, payload.category_id, payload.month
        )
        if existing is not None:
            raise ConflictError(
                detail="A budget for this category and month already exists",
                code="BUDGET_ALREADY_EXISTS",
            )

        try:
            budget = BudgetRepository.create(
                db,
                user_id=user_id,
                category_id=payload.category_id,
                month=payload.month,
                limit_amount=payload.limit_amount,
            )
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                detail="A budget for this category and month already exists",
                code="BUDGET_ALREADY_EXISTS",
            ) from exc
        return _to_response(budget)

    @staticmethod
    def update_budget(
        db: Session, user_id: int, budget_id: int, payload: BudgetUpdate
    ) -> BudgetResponse:
        budget = BudgetRepository.get_by_id(db, user_id, budget_id)
        if budget is None:
            raise NotFoundError(detail="Budget not found", code="BUDGET_NOT_FOUND")

        budget.limit_amount = payload.limit_amount
        saved = BudgetRepository.save(db, budget)
        return _to_response(saved)

    @staticmethod
    def delete_budget(db: Session, user_id: int, budget_id: int) -> None:
        budget = BudgetRepository.get_by_id(db, user_id, budget_id)
        if budget is None:
            raise NotFoundError(detail="Budget not found", code="BUDGET_NOT_FOUND")
        BudgetRepository.delete(db, budget)

    @staticmethod
    def get_budget_status(db: Session, user_id: int, month: str) -> BudgetStatusListResponse:
        budgets = BudgetRepository.list_by_user(db, user_id, month=month)
        start_utc, end_utc = month_bounds_utc(month)
        category_totals = dict(
            TransactionRepository.sum_by_category_in_range(
                db,
                user_id=user_id,
                start_utc=start_utc,
                end_utc=end_utc,
                tx_type=TransactionType.EXPENSE,
            )
        )

        items: list[BudgetStatusItem] = []
        total_limit = 0
        total_spent = 0

        for budget in budgets:
            spent = category_totals.get(budget.category_id, 0)
            limit_val = int(budget.limit_amount)
            remaining = limit_val - spent
            percent = calc_percent(spent, limit_val)
            total_limit += limit_val
            total_spent += spent

            items.append(
                BudgetStatusItem(
                    budget_id=budget.id,
                    category_id=budget.category_id,
                    category_name=budget.category.name,
                    category_icon=budget.category.icon,
                    category_color=budget.category.color,
                    month=budget.month,
                    limit=limit_val,
                    spent=spent,
                    remaining=remaining,
                    percent=percent,
                    is_over_budget=spent > limit_val,
                )
            )

        return BudgetStatusListResponse(
            month=month,
            total_limit=total_limit,
            total_spent=total_spent,
            total_remaining=total_limit - total_spent,
            overall_percent=calc_percent(total_spent, total_limit),
            items=items,
        )
