"use client";

import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  Plus,
  ReceiptText,
  TrendingUp,
  Wallet as WalletIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import {
  useGetBudgetStatusApiV1BudgetsStatusGet,
  useGetByCategoryApiV1ReportsByCategoryGet,
  useGetMeApiV1AuthMeGet,
  useGetMonthlySummaryApiV1ReportsSummaryGet,
  useGetMonthlyTrendApiV1ReportsMonthlyTrendGet,
  useListCategoriesApiV1CategoriesGet,
  useListTransactionsApiV1TransactionsGet,
  useListWalletsApiV1WalletsGet,
} from "@/api/generated/endpoints";
import { AnimatedNumber } from "@/components/animated-number";
import { MonthPicker } from "@/components/month-picker";
import { useQuickAdd } from "@/components/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { pickWalletFinish, WalletCard3D } from "@/components/wallet-card-3d";
import { getApiErrorMessage } from "@/lib/api-client";
import { getBudgetProgressStyle } from "@/lib/budget-style";
import {
  formatCompactVnd,
  formatCurrency,
  formatDate,
  formatMonthLabel,
  getCategoryIcon,
  getCurrentMonth,
  getMonthDateBounds,
} from "@/lib/format";
import { cn } from "@/lib/utils";

interface CategoryChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: { category_name: string; total_amount: number; percent: number };
  }>;
  currency: string;
}

function CategoryChartTooltip({
  active,
  payload,
  currency,
}: CategoryChartTooltipProps): React.ReactElement | null {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const item = payload[0]?.payload;
  if (!item) {
    return null;
  }
  return (
    <div className="surface-elevated rounded-xl px-3 py-2 text-xs">
      <p className="font-semibold text-[var(--foreground)]">{item.category_name}</p>
      <p className="font-money mt-0.5 text-[var(--muted-foreground)]">
        {formatCurrency(item.total_amount, currency)} ({item.percent.toFixed(1)}%)
      </p>
    </div>
  );
}

interface TrendTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    dataKey?: string;
    value?: number;
  }>;
  currency: string;
}

function TrendChartTooltip({
  active,
  label,
  payload,
  currency,
}: TrendTooltipProps): React.ReactElement | null {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const income = payload.find((p) => p.dataKey === "income")?.value ?? 0;
  const expense = payload.find((p) => p.dataKey === "expense")?.value ?? 0;
  return (
    <div className="surface-elevated rounded-xl px-3 py-2 text-xs">
      <p className="font-semibold text-[var(--foreground)]">{label}</p>
      <p className="font-money mt-1 text-[#0d9488] dark:text-[#2dd4bf]">
        Thu nhập: {formatCurrency(income, currency)}
      </p>
      <p className="font-money text-[#d9483b] dark:text-rose-400">
        Chi tiêu: {formatCurrency(expense, currency)}
      </p>
    </div>
  );
}

export default function DashboardPage(): React.ReactElement {
  const [selectedMonth, setSelectedMonth] = React.useState<string>(getCurrentMonth);
  const [walletIndex, setWalletIndex] = React.useState(0);
  const reducedMotion = useReducedMotion();
  const { openCreateTransaction } = useQuickAdd();

  const { data: user } = useGetMeApiV1AuthMeGet();
  const currency = user?.currency ?? "VND";

  const selectedYear = Number(selectedMonth.split("-")[0]) || new Date().getFullYear();
  const { dateFrom, dateTo } = React.useMemo(
    () => getMonthDateBounds(selectedMonth),
    [selectedMonth],
  );

  const summaryQuery = useGetMonthlySummaryApiV1ReportsSummaryGet({ month: selectedMonth });
  const walletsQuery = useListWalletsApiV1WalletsGet();
  const categoriesQuery = useListCategoriesApiV1CategoriesGet();
  const byCategoryQuery = useGetByCategoryApiV1ReportsByCategoryGet({
    date_from: dateFrom,
    date_to: dateTo,
    type: "expense",
  });
  const trendQuery = useGetMonthlyTrendApiV1ReportsMonthlyTrendGet({ year: selectedYear });
  const recentTxQuery = useListTransactionsApiV1TransactionsGet({
    page: 1,
    page_size: 5,
    sort_by: "occurred_at",
    sort_order: "desc",
  });
  const budgetStatusQuery = useGetBudgetStatusApiV1BudgetsStatusGet({ month: selectedMonth });

  React.useEffect(() => {
    const errors = [
      summaryQuery.isError ? summaryQuery.error : null,
      byCategoryQuery.isError ? byCategoryQuery.error : null,
      trendQuery.isError ? trendQuery.error : null,
      recentTxQuery.isError ? recentTxQuery.error : null,
      budgetStatusQuery.isError ? budgetStatusQuery.error : null,
    ].filter(Boolean);
    if (errors.length > 0) {
      toast.error(getApiErrorMessage(errors[0], "Không thể tải dữ liệu tổng quan"));
    }
  }, [
    summaryQuery.isError,
    summaryQuery.error,
    byCategoryQuery.isError,
    byCategoryQuery.error,
    trendQuery.isError,
    trendQuery.error,
    recentTxQuery.isError,
    recentTxQuery.error,
    budgetStatusQuery.isError,
    budgetStatusQuery.error,
  ]);

  const wallets = React.useMemo(() => walletsQuery.data ?? [], [walletsQuery.data]);
  const safeWalletIndex = wallets.length > 0 ? walletIndex % wallets.length : 0;
  const activeWallet = wallets[safeWalletIndex];

  const totalWalletsBalance = React.useMemo(
    () => wallets.reduce((sum, w) => sum + w.balance, 0),
    [wallets],
  );

  const categoryMap = React.useMemo(() => {
    const map = new Map<number, { icon: string; color: string }>();
    for (const cat of categoriesQuery.data ?? []) {
      map.set(cat.id, { icon: cat.icon, color: cat.color });
    }
    return map;
  }, [categoriesQuery.data]);

  const trendData = React.useMemo(
    () =>
      (trendQuery.data?.items ?? []).map((item) => ({
        ...item,
        shortMonth: `T${Number(item.month.split("-")[1])}`,
      })),
    [trendQuery.data],
  );

  const categoryItems = byCategoryQuery.data?.items ?? [];
  const totalCategoryExpense = byCategoryQuery.data?.total_amount ?? 0;
  const recentTransactions = recentTxQuery.data?.items ?? [];
  const budgetItems = budgetStatusQuery.data?.items ?? [];

  const monthIncome = summaryQuery.data?.total_income ?? 0;
  const monthExpense = summaryQuery.data?.total_expense ?? 0;
  const monthBalance = summaryQuery.data?.balance ?? 0;
  const totalFlow = monthIncome + monthExpense;
  const incomeShare = totalFlow > 0 ? (monthIncome / totalFlow) * 100 : 50;
  const savingsRate =
    monthIncome > 0 ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
            Tổng quan tài chính
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Bức tranh dòng tiền, số dư ví và ngân sách trong {formatMonthLabel(selectedMonth)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthPicker month={selectedMonth} onChange={setSelectedMonth} />
          <Button type="button" onClick={openCreateTransaction} className="hidden sm:inline-flex">
            <Plus className="h-4 w-4" />
            Thêm giao dịch
          </Button>
        </div>
      </div>

      {/* Top Asymmetric Bento Row: Cashflow Hero (7) + Interactive 3D Wallet Showcase (5) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Hero Net Worth & Monthly Flow */}
        <Card className="lg:col-span-7">
          <CardContent className="flex h-full flex-col justify-between p-6">
            {summaryQuery.isLoading || walletsQuery.isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-10 w-60" />
                <Skeleton className="h-2.5 w-full" />
                <div className="grid grid-cols-3 gap-4 pt-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[var(--muted-foreground)]">
                      Tổng số dư các ví
                    </p>
                    <p className="font-money mt-1.5 whitespace-nowrap text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
                      <AnimatedNumber value={totalWalletsBalance} currency={currency} />
                    </p>
                  </div>
                  <Badge variant={savingsRate >= 0 ? "default" : "destructive"}>
                    {savingsRate >= 0
                      ? `Tỷ lệ tích lũy ${savingsRate}%`
                      : `Chi vượt thu ${Math.abs(savingsRate)}%`}
                  </Badge>
                </div>

                {/* Cashflow Ratio Bar */}
                <div className="my-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                    <span>Tỷ trọng thu / chi {formatMonthLabel(selectedMonth)}</span>
                    <span className="tabular-nums">
                      Thu {Math.round(incomeShare)}% · Chi {Math.round(100 - incomeShare)}%
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                    <div
                      className="h-full bg-[#0f766e] transition-[width] duration-300 dark:bg-[#14b8a6]"
                      style={{ width: `${incomeShare}%` }}
                    />
                    <div
                      className="h-full bg-[#d9483b] transition-[width] duration-300 dark:bg-rose-500"
                      style={{ width: `${100 - incomeShare}%` }}
                    />
                  </div>
                </div>

                {/* 3 Inline Metrics separated by hairline dividers */}
                <div className="grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[var(--border)]">
                  <div className="sm:pr-3">
                    <p className="flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[var(--muted-foreground)]">
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#0d9488] dark:text-[#2dd4bf]" />
                      Thu nhập tháng
                    </p>
                    <p className="font-money mt-1.5 whitespace-nowrap text-[15px] font-bold text-[#0d9488] xl:text-base dark:text-[#2dd4bf]">
                      <AnimatedNumber value={monthIncome} currency={currency} />
                    </p>
                  </div>

                  <div className="sm:px-3">
                    <p className="flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[var(--muted-foreground)]">
                      <ArrowDownRight className="h-3.5 w-3.5 shrink-0 text-[#d9483b] dark:text-rose-400" />
                      Chi tiêu tháng
                    </p>
                    <p className="font-money mt-1.5 whitespace-nowrap text-[15px] font-bold text-[#d9483b] xl:text-base dark:text-rose-400">
                      <AnimatedNumber value={monthExpense} currency={currency} />
                    </p>
                  </div>

                  <div className="sm:pl-3">
                    <p className="whitespace-nowrap text-xs font-medium text-[var(--muted-foreground)]">
                      Chênh lệch tháng
                    </p>
                    <p
                      className={cn(
                        "font-money mt-1.5 whitespace-nowrap text-[15px] font-bold xl:text-base",
                        monthBalance >= 0
                          ? "text-[var(--foreground)]"
                          : "text-[#d9483b] dark:text-rose-400",
                      )}
                    >
                      <AnimatedNumber value={monthBalance} currency={currency} />
                    </p>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Interactive 3D Metallic Wallet Showcase */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Ví đang hoạt động</CardTitle>
              <CardDescription>Di chuột để xem hiệu ứng thẻ 3D</CardDescription>
            </div>
            <Link
              href="/categories"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
            >
              Quản lý ví
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {walletsQuery.isLoading ? (
              <Skeleton className="h-[192px] w-full rounded-2xl" />
            ) : !activeWallet ? (
              <EmptyState
                icon={WalletIcon}
                title="Chưa có ví tiền"
                description="Thêm ví đầu tiên để theo dõi số dư theo nguồn tiền."
                action={
                  <Button type="button" size="sm" asChild>
                    <Link href="/categories">Tạo ví ngay</Link>
                  </Button>
                }
                className="py-7"
              />
            ) : (
              <>
                <WalletCard3D
                  name={activeWallet.name}
                  balance={activeWallet.balance}
                  initialBalance={activeWallet.initial_balance}
                  createdAt={activeWallet.created_at}
                  currency={currency}
                  finish={pickWalletFinish(safeWalletIndex, activeWallet.name)}
                />
                {wallets.length > 1 ? (
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1.5">
                      {wallets.map((w, idx) => (
                        <button
                          key={w.id}
                          type="button"
                          aria-label={`Xem ví ${w.name}`}
                          onClick={() => setWalletIndex(idx)}
                          className={cn(
                            "h-2 rounded-full transition-[width,background-color] duration-200 cursor-pointer",
                            idx === safeWalletIndex
                              ? "w-6 bg-[#0f766e] dark:bg-[#14b8a6]"
                              : "w-2 bg-[var(--border-strong)] hover:opacity-80",
                          )}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label="Ví trước"
                        onClick={() =>
                          setWalletIndex((prev) => (prev - 1 + wallets.length) % wallets.length)
                        }
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label="Ví tiếp theo"
                        onClick={() => setWalletIndex((prev) => (prev + 1) % wallets.length)}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Donut Chart by Category */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Cơ cấu chi tiêu</CardTitle>
            <CardDescription>
              Phân bổ theo danh mục trong {formatMonthLabel(selectedMonth)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {byCategoryQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : categoryItems.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="Chưa có dữ liệu chi tiêu"
                description={`Chưa phát sinh khoản chi nào trong ${formatMonthLabel(selectedMonth)}.`}
                className="py-8"
              />
            ) : (
              <div className="space-y-4">
                <div className="relative h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryItems}
                        dataKey="total_amount"
                        nameKey="category_name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {categoryItems.map((entry) => (
                          <Cell key={entry.category_id} fill={entry.category_color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CategoryChartTooltip currency={currency} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                      Tổng chi
                    </span>
                    <span className="font-money text-sm font-bold text-[var(--foreground)]">
                      {formatCompactVnd(totalCategoryExpense)}
                    </span>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {categoryItems.slice(0, 5).map((item) => (
                    <div
                      key={item.category_id}
                      className="flex items-center justify-between text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.category_color }}
                        />
                        <span className="truncate text-[var(--foreground)]">
                          {item.category_name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-money font-medium text-[var(--foreground)]">
                          {formatCurrency(item.total_amount, currency)}
                        </span>
                        <span className="w-12 text-right text-xs text-[var(--muted-foreground)] tabular-nums">
                          {item.percent.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Monthly Trend Bar Chart */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Xu hướng thu chi năm {selectedYear}</CardTitle>
            <CardDescription>So sánh tổng thu nhập và chi tiêu qua 12 tháng</CardDescription>
          </CardHeader>
          <CardContent>
            {trendQuery.isLoading ? (
              <Skeleton className="h-72 w-full" />
            ) : trendData.every((d) => d.income === 0 && d.expense === 0) ? (
              <EmptyState
                icon={TrendingUp}
                title="Chưa có dữ liệu năm"
                description={`Chưa có giao dịch nào được ghi nhận trong năm ${selectedYear}.`}
                className="py-12"
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="shortMonth"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatCompactVnd}
                      tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                      width={52}
                    />
                    <Tooltip content={<TrendChartTooltip currency={currency} />} />
                    <Bar
                      dataKey="income"
                      name="Thu nhập"
                      fill="#0d9488"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={22}
                    />
                    <Bar
                      dataKey="expense"
                      name="Chi tiêu"
                      fill="#d9483b"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={22}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Recent Transactions & Budget Progress */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 5 Recent Transactions */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>5 giao dịch gần đây</CardTitle>
              <CardDescription>Hoạt động thu chi mới nhất của bạn</CardDescription>
            </div>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
            >
              Xem tất cả
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentTxQuery.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-14 w-full" />
                ))}
              </div>
            ) : recentTransactions.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="Chưa có giao dịch nào"
                description="Bắt đầu thêm khoản thu hoặc chi tiêu đầu tiên của bạn."
                action={
                  <Button type="button" size="sm" onClick={openCreateTransaction}>
                    <Plus className="h-4 w-4" />
                    Thêm giao dịch
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {recentTransactions.map((tx) => {
                  const catMeta = categoryMap.get(tx.category_id);
                  const CatIcon = getCategoryIcon(catMeta?.icon);
                  const color = catMeta?.color ?? "#68665e";
                  const isIncome = tx.type === "income";
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${color}18`, color }}
                        >
                          <CatIcon className="h-4 w-4" strokeWidth={1.9} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                            {tx.note || tx.category_name}
                          </p>
                          <p className="truncate text-xs text-[var(--muted-foreground)]">
                            {tx.category_name} · {tx.wallet_name} · {formatDate(tx.occurred_at)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "font-money shrink-0 whitespace-nowrap text-sm font-semibold",
                          isIncome
                            ? "text-[#0d9488] dark:text-[#2dd4bf]"
                            : "text-[#d9483b] dark:text-rose-400",
                        )}
                      >
                        {isIncome ? "+" : "-"}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Budget Progress Bars */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Tiến độ ngân sách</CardTitle>
              <CardDescription>{formatMonthLabel(selectedMonth)}</CardDescription>
            </div>
            <Link
              href="/budgets"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
            >
              Chi tiết
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {budgetStatusQuery.isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-12 w-full" />
                ))}
              </div>
            ) : budgetItems.length === 0 ? (
              <EmptyState
                icon={PiggyBank}
                title="Chưa thiết lập ngân sách"
                description={`Tạo hạn mức chi tiêu cho ${formatMonthLabel(selectedMonth)} để kiểm soát tốt hơn.`}
                action={
                  <Button type="button" size="sm" variant="outline" asChild>
                    <Link href="/budgets">Thiết lập ngân sách</Link>
                  </Button>
                }
              />
            ) : (
              <div className="space-y-4">
                {budgetItems.slice(0, 5).map((item) => {
                  const style = getBudgetProgressStyle(item.percent);
                  const widthPercent = Math.min(100, Math.max(0, item.percent));
                  return (
                    <div key={item.budget_id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-medium text-[var(--foreground)]">
                          {item.category_name}
                        </span>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-money text-xs text-[var(--muted-foreground)]">
                            {formatCurrency(item.spent, currency)} /{" "}
                            {formatCurrency(item.limit, currency)}
                          </span>
                          <Badge variant={style.badgeVariant} className="tabular-nums">
                            {item.percent.toFixed(0)}%
                          </Badge>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                        <motion.div
                          initial={reducedMotion ? false : { scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                          className={cn("h-full origin-left rounded-full", style.barClass)}
                          style={{ width: `${widthPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
