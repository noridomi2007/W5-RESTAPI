from datetime import UTC, date, datetime, time, timedelta
from decimal import ROUND_HALF_UP, Decimal


def ensure_utc(dt: datetime) -> datetime:
    """Normalize a datetime to timezone-aware UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def date_range_bounds_utc(
    date_from: date | None, date_to: date | None
) -> tuple[datetime | None, datetime | None]:
    """Convert inclusive [date_from, date_to] into half-open [start, end) UTC datetimes."""
    start = datetime.combine(date_from, time.min, tzinfo=UTC) if date_from is not None else None
    end = (
        datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=UTC)
        if date_to is not None
        else None
    )
    return start, end


def month_bounds_utc(month: str) -> tuple[datetime, datetime]:
    """Convert a YYYY-MM string into half-open [start, end) UTC datetimes."""
    year_str, month_str = month.split("-")
    year = int(year_str)
    month_num = int(month_str)
    start = datetime(year, month_num, 1, tzinfo=UTC)
    end = (
        datetime(year + 1, 1, 1, tzinfo=UTC)
        if month_num == 12
        else datetime(year, month_num + 1, 1, tzinfo=UTC)
    )
    return start, end


def year_bounds_utc(year: int) -> tuple[datetime, datetime]:
    """Convert a calendar year into half-open [start, end) UTC datetimes."""
    return datetime(year, 1, 1, tzinfo=UTC), datetime(year + 1, 1, 1, tzinfo=UTC)


def calc_percent(numerator: int, denominator: int) -> float:
    """Compute a percentage rounded to 2 decimal places using Decimal arithmetic."""
    if denominator <= 0:
        return 0.0
    ratio = (Decimal(numerator) * Decimal(100)) / Decimal(denominator)
    return float(ratio.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
