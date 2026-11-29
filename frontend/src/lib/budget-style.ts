export interface BudgetProgressStyle {
  barClass: string;
  badgeVariant: "default" | "warning" | "destructive";
  textClass: string;
  statusLabel: string;
}

export function getBudgetProgressStyle(percent: number): BudgetProgressStyle {
  if (percent > 100) {
    return {
      barClass: "bg-[#d9483b] dark:bg-rose-500",
      badgeVariant: "destructive",
      textClass: "text-[#d9483b] dark:text-rose-400",
      statusLabel: "Vượt ngân sách",
    };
  }
  if (percent >= 80) {
    return {
      barClass: "bg-amber-500",
      badgeVariant: "warning",
      textClass: "text-amber-700 dark:text-amber-400",
      statusLabel: "Sắp chạm ngưỡng",
    };
  }
  return {
    barClass: "bg-[#0f766e] dark:bg-[#14b8a6]",
    badgeVariant: "default",
    textClass: "text-[#0f766e] dark:text-[#2dd4bf]",
    statusLabel: "Trong tầm kiểm soát",
  };
}
