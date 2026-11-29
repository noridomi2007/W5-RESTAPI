from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.category import Category
from app.models.enums import TransactionType
from app.repositories.category_repo import CategoryRepository
from app.schemas.category import CategoryCreate, CategoryResponse, CategoryUpdate


def _to_response(category: Category) -> CategoryResponse:
    return CategoryResponse(
        id=category.id,
        user_id=category.user_id,
        name=category.name,
        type=category.type,
        icon=category.icon,
        color=category.color,
        is_system=category.user_id is None,
    )


class CategoryService:
    """Business logic for system and custom categories."""

    @staticmethod
    def list_categories(
        db: Session, user_id: int, category_type: TransactionType | None = None
    ) -> list[CategoryResponse]:
        categories = CategoryRepository.list_accessible(db, user_id, category_type)
        return [_to_response(cat) for cat in categories]

    @staticmethod
    def get_category(db: Session, user_id: int, category_id: int) -> CategoryResponse:
        category = CategoryRepository.get_accessible(db, user_id, category_id)
        if category is None:
            raise NotFoundError(detail="Category not found", code="CATEGORY_NOT_FOUND")
        return _to_response(category)

    @staticmethod
    def create_category(db: Session, user_id: int, payload: CategoryCreate) -> CategoryResponse:
        existing = CategoryRepository.get_user_category_by_name_type(
            db, user_id, payload.name, payload.type
        )
        if existing is not None:
            raise ConflictError(
                detail="A custom category with this name and type already exists",
                code="CATEGORY_ALREADY_EXISTS",
            )

        try:
            category = CategoryRepository.create(
                db,
                user_id=user_id,
                name=payload.name,
                category_type=payload.type,
                icon=payload.icon,
                color=payload.color,
            )
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                detail="A custom category with this name and type already exists",
                code="CATEGORY_ALREADY_EXISTS",
            ) from exc
        return _to_response(category)

    @staticmethod
    def _get_mutable_user_category(db: Session, user_id: int, category_id: int) -> Category:
        category = CategoryRepository.get_by_id_raw(db, category_id)
        if category is None:
            raise NotFoundError(detail="Category not found", code="CATEGORY_NOT_FOUND")
        if category.user_id is None:
            raise ForbiddenError(
                detail="System default categories cannot be modified or deleted",
                code="SYSTEM_CATEGORY_IMMUTABLE",
            )
        if category.user_id != user_id:
            raise NotFoundError(detail="Category not found", code="CATEGORY_NOT_FOUND")
        return category

    @staticmethod
    def update_category(
        db: Session, user_id: int, category_id: int, payload: CategoryUpdate
    ) -> CategoryResponse:
        category = CategoryService._get_mutable_user_category(db, user_id, category_id)

        target_name = payload.name if payload.name is not None else category.name
        target_type = payload.type if payload.type is not None else category.type

        if target_type != category.type and CategoryRepository.is_in_use(db, category.id):
            raise ConflictError(
                detail="Cannot change category type while referenced by transactions or budgets",
                code="CATEGORY_TYPE_IN_USE",
            )

        if (target_name, target_type) != (category.name, category.type):
            duplicate = CategoryRepository.get_user_category_by_name_type(
                db, user_id, target_name, target_type
            )
            if duplicate is not None and duplicate.id != category.id:
                raise ConflictError(
                    detail="A custom category with this name and type already exists",
                    code="CATEGORY_ALREADY_EXISTS",
                )

        category.name = target_name
        category.type = target_type
        if payload.icon is not None:
            category.icon = payload.icon
        if payload.color is not None:
            category.color = payload.color

        try:
            saved = CategoryRepository.save(db, category)
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                detail="A custom category with this name and type already exists",
                code="CATEGORY_ALREADY_EXISTS",
            ) from exc
        return _to_response(saved)

    @staticmethod
    def delete_category(db: Session, user_id: int, category_id: int) -> None:
        category = CategoryService._get_mutable_user_category(db, user_id, category_id)
        if CategoryRepository.is_in_use(db, category.id):
            raise ConflictError(
                detail="Cannot delete category that is referenced by transactions or budgets",
                code="CATEGORY_IN_USE",
            )
        CategoryRepository.delete(db, category)
