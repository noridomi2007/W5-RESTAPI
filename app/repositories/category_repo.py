from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.budget import Budget
from app.models.category import Category
from app.models.enums import TransactionType
from app.models.transaction import Transaction


class CategoryRepository:
    """Data access layer for system and user-owned Category entities."""

    @staticmethod
    def list_accessible(
        db: Session, user_id: int, category_type: TransactionType | None = None
    ) -> list[Category]:
        stmt = select(Category).where(or_(Category.user_id.is_(None), Category.user_id == user_id))
        if category_type is not None:
            stmt = stmt.where(Category.type == category_type)
        stmt = stmt.order_by(Category.user_id.is_not(None), Category.id.asc())
        return list(db.scalars(stmt).all())

    @staticmethod
    def get_by_id_raw(db: Session, category_id: int) -> Category | None:
        return db.get(Category, category_id)

    @staticmethod
    def get_accessible(db: Session, user_id: int, category_id: int) -> Category | None:
        stmt = select(Category).where(
            Category.id == category_id,
            or_(Category.user_id.is_(None), Category.user_id == user_id),
        )
        return db.scalar(stmt)

    @staticmethod
    def get_user_category_by_name_type(
        db: Session, user_id: int, name: str, category_type: TransactionType
    ) -> Category | None:
        stmt = select(Category).where(
            Category.user_id == user_id,
            Category.name == name,
            Category.type == category_type,
        )
        return db.scalar(stmt)

    @staticmethod
    def is_in_use(db: Session, category_id: int) -> bool:
        has_tx = db.scalar(
            select(Transaction.id).where(Transaction.category_id == category_id).limit(1)
        )
        if has_tx is not None:
            return True
        has_budget = db.scalar(select(Budget.id).where(Budget.category_id == category_id).limit(1))
        return has_budget is not None

    @staticmethod
    def create(
        db: Session,
        *,
        user_id: int,
        name: str,
        category_type: TransactionType,
        icon: str,
        color: str,
    ) -> Category:
        category = Category(
            user_id=user_id,
            name=name,
            type=category_type,
            icon=icon,
            color=color,
        )
        db.add(category)
        db.commit()
        db.refresh(category)
        return category

    @staticmethod
    def save(db: Session, category: Category) -> Category:
        db.add(category)
        db.commit()
        db.refresh(category)
        return category

    @staticmethod
    def delete(db: Session, category: Category) -> None:
        db.delete(category)
        db.commit()
