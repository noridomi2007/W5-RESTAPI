from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.budget import Budget


class BudgetRepository:
    """Data access layer for Budget entities scoped by user_id."""

    @staticmethod
    def get_by_id(db: Session, user_id: int, budget_id: int) -> Budget | None:
        stmt = (
            select(Budget)
            .options(joinedload(Budget.category))
            .where(Budget.id == budget_id, Budget.user_id == user_id)
        )
        return db.scalar(stmt)

    @staticmethod
    def get_by_user_category_month(
        db: Session, user_id: int, category_id: int, month: str
    ) -> Budget | None:
        stmt = select(Budget).where(
            Budget.user_id == user_id,
            Budget.category_id == category_id,
            Budget.month == month,
        )
        return db.scalar(stmt)

    @staticmethod
    def list_by_user(db: Session, user_id: int, month: str | None = None) -> list[Budget]:
        stmt = select(Budget).options(joinedload(Budget.category)).where(Budget.user_id == user_id)
        if month is not None:
            stmt = stmt.where(Budget.month == month)
        stmt = stmt.order_by(Budget.month.desc(), Budget.id.asc())
        return list(db.scalars(stmt).all())

    @staticmethod
    def create(
        db: Session, *, user_id: int, category_id: int, month: str, limit_amount: int
    ) -> Budget:
        budget = Budget(
            user_id=user_id,
            category_id=category_id,
            month=month,
            limit_amount=limit_amount,
        )
        db.add(budget)
        db.commit()
        return BudgetRepository.get_by_id(db, user_id, budget.id) or budget

    @staticmethod
    def save(db: Session, budget: Budget) -> Budget:
        db.add(budget)
        db.commit()
        return BudgetRepository.get_by_id(db, budget.user_id, budget.id) or budget

    @staticmethod
    def delete(db: Session, budget: Budget) -> None:
        db.delete(budget)
        db.commit()
