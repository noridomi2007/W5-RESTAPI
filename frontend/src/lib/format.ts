import {
  Briefcase,
  Car,
  Coffee,
  Ellipsis,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  type LucideIcon,
  Receipt,
  ShoppingBag,
  Star,
  Tag,
  Utensils,
  Wallet,
} from "lucide-react";

const CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  car: Car,
  home: Home,
  receipt: Receipt,
  "shopping-bag": ShoppingBag,
  film: Film,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  wallet: Wallet,
  gift: Gift,
  ellipsis: Ellipsis,
  coffee: Coffee,
  laptop: Laptop,
  briefcase: Briefcase,
  star: Star,
  tag: Tag,
};

export const CATEGORY_ICON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "tag", label: "Nhãn" },
  { value: "utensils", label: "Ăn uống" },
  { value: "coffee", label: "Cà phê" },
  { value: "car", label: "Di chuyển" },
  { value: "home", label: "Nhà ở" },
  { value: "receipt", label: "Hóa đơn" },
  { value: "shopping-bag", label: "Mua sắm" },
  { value: "film", label: "Giải trí" },
  { value: "heart-pulse", label: "Sức khỏe" },
  { value: "graduation-cap", label: "Giáo dục" },
  { value: "wallet", label: "Ví / Lương" },
  { value: "gift", label: "Thưởng / Quà" },
  { value: "laptop", label: "Freelance" },
  { value: "briefcase", label: "Công việc" },
  { value: "star", label: "Ưa thích" },
  { value: "ellipsis", label: "Khác" },
];

export const CATEGORY_COLOR_PRESETS: string[] = [
  "#059669",
  "#10B981",
  "#0EA5E9",
  "#3B82F6",
  "#8B5CF6",
  "#A855F7",
  "#EC4899",
  "#EF4444",
  "#F97316",
  "#EAB308",
  "#14B8A6",
  "#64748B",
];

export function getCategoryIcon(iconName?: string | null): LucideIcon {
  if (!iconName) {
    return Tag;
  }
  return CATEGORY_ICON_MAP[iconName] ?? Tag;
}

export function formatCurrency(amount: number, currency = "VND"): string {
  const formattedNumber = new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));

  if (currency.toUpperCase() === "VND") {
    return `${formattedNumber} ₫`;
  }
  return `${formattedNumber} ${currency.toUpperCase()}`;
}

export function formatCompactVnd(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(".", ",")} tỷ`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    return `${sign}${Number.isInteger(val) ? val : val.toFixed(1).replace(".", ",")} tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${amount}`;
}

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return "--/--/----";
  }
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return "--/--/----";
  }
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${formatDate(date)} ${hours}:${minutes}`;
}

export function formatMonthLabel(monthStr: string): string {
  const [year, month] = monthStr.split("-");
  if (!year || !month) {
    return monthStr;
  }
  return `Tháng ${Number(month)}/${year}`;
}

export function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonth(monthStr: string, delta: number): string {
  const [yearStr, monthPart] = monthStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthPart);
  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    return getCurrentMonth();
  }
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
}

export function getMonthDateBounds(monthStr: string): { dateFrom: string; dateTo: string } {
  const [yearStr, monthPart] = monthStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthPart);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    dateFrom: `${yearStr}-${monthPart}-01`,
    dateTo: `${yearStr}-${monthPart}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function toDateInputValue(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
