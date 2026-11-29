from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.enums import TransactionType

DEFAULT_CATEGORIES: tuple[dict[str, str | TransactionType], ...] = (
    {
        "name": "Ăn uống",
        "type": TransactionType.EXPENSE,
        "icon": "utensils",
        "color": "#EF4444",
    },
    {
        "name": "Di chuyển",
        "type": TransactionType.EXPENSE,
        "icon": "car",
        "color": "#F97316",
    },
    {
        "name": "Nhà ở",
        "type": TransactionType.EXPENSE,
        "icon": "home",
        "color": "#EAB308",
    },
    {
        "name": "Hóa đơn",
        "type": TransactionType.EXPENSE,
        "icon": "receipt",
        "color": "#8B5CF6",
    },
    {
        "name": "Mua sắm",
        "type": TransactionType.EXPENSE,
        "icon": "shopping-bag",
        "color": "#EC4899",
    },
    {
        "name": "Giải trí",
        "type": TransactionType.EXPENSE,
        "icon": "film",
        "color": "#06B6D4",
    },
    {
        "name": "Sức khỏe",
        "type": TransactionType.EXPENSE,
        "icon": "heart-pulse",
        "color": "#10B981",
    },
    {
        "name": "Giáo dục",
        "type": TransactionType.EXPENSE,
        "icon": "graduation-cap",
        "color": "#3B82F6",
    },
    {
        "name": "Lương",
        "type": TransactionType.INCOME,
        "icon": "wallet",
        "color": "#22C55E",
    },
    {
        "name": "Thưởng",
        "type": TransactionType.INCOME,
        "icon": "gift",
        "color": "#14B8A6",
    },
    {
        "name": "Khác",
        "type": TransactionType.EXPENSE,
        "icon": "ellipsis",
        "color": "#64748B",
    },
)


def seed_default_categories(db: Session) -> int:
    """Idempotently seed the default system categories (user_id IS NULL).

    Returns the number of newly inserted categories.
    """
    existing_rows = db.execute(
        select(Category.name, Category.type).where(Category.user_id.is_(None))
    ).all()
    existing_keys = {(row.name, row.type) for row in existing_rows}

    inserted = 0
    for item in DEFAULT_CATEGORIES:
        cat_name = str(item["name"])
        cat_type = TransactionType(item["type"])
        if (cat_name, cat_type) in existing_keys:
            continue
        db.add(
            Category(
                user_id=None,
                name=cat_name,
                type=cat_type,
                icon=str(item["icon"]),
                color=str(item["color"]),
            )
        )
        inserted += 1

    if inserted > 0:
        db.commit()
    return inserted
