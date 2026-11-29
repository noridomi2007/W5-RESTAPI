"use client";

import { BarChart3, Download, Loader2, PieChart as PieIcon } from "lucide-react";
import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import {
  useGetByCategoryApiV1ReportsByCategoryGet,
  useGetMeApiV1AuthMeGet,
  useGetMonthlySummaryApiV1ReportsSummaryGet,
  useGetMonthlyTrendApiV1ReportsMonthlyTrendGet,
} from "@/api/generated/endpoints";
import type { TransactionType } from "@/api/model";
import { MonthPicker } from "@/components/month-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadCsvReport, getApiErrorMessage } from "@/lib/api-client";
import {
  formatCompactVnd,
  formatCurrency,
  formatMonthLabel,
  getCurrentMonth,
  getMonthDateBounds,
} from "@/lib/format";
import { cn } from "@/lib/utils";

interface PieTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: { category_name: string; total_amount: number; percent: number };
  }>;
  currency: string;
}

function ReportPieTooltip({
  active,
  payload,
  currency,
}: PieTooltipProps): React.ReactElement | null {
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

interface BarTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{ dataKey?: string; value?: number }>;
  currency: string;
}

function ReportTrendTooltip({
  active,
  label,
  payload,
  currency,
}: BarTooltipProps): React.ReactElement | null {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const income = payload.find((p) => p.dataKey === "income")?.value;
  const expense = payload.find((p) => p.dataKey === "expense")?.value;
  const balance = payload.find((p) => p.dataKey === "balance")?.value;
  return (
    <div className="surface-elevated rounded-xl px-3 py-2 text-xs">
      <p className="font-semibold text-[var(--foreground)]">{label}</p>
      {income !== undefined ? (
        <p className="font-money mt-1 text-[#0d9488] dark:text-[#2dd4bf]">
          Thu nhập: {formatCurrency(income, currency)}
        </p>
      ) : null}
      {expense !== undefined ? (
        <p className="font-money text-[#d9483b] dark:text-rose-400">
          Chi tiêu: {formatCurrency(expense, currency)}
        </p>
      ) : null}
      {balance !== undefined ? (
        <p className="font-money text-sky-600 dark:text-sky-400">
          Chênh lệch: {formatCurrency(balance, currency)}
        </p>
      ) : null}
    </div>
  );
}

export default function ReportsPage(): React.ReactElement {
  const { data: user } = useGetMeApiV1AuthMeGet();
  const currency = user?.currency ?? "VND";

  const [selectedMonth, setSelectedMonth] = React.useState<string>(getCurrentMonth);
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = React.useState<number>(currentYear);
  const [breakdownType, setBreakdownType] = React.useState<TransactionType>("expense");
  const [exporting, setExporting] = React.useState(false);

  const yearOptions = React.useMemo(
    () => [currentYear - 2, currentYear - 1, currentYear, currentYear + 1],
    [currentYear],
  );

  const { dateFrom, dateTo } = React.useMemo(
    () => getMonthDateBounds(selectedMonth),
    [selectedMonth],
  );

  const summaryQuery = useGetMonthlySummaryApiV1ReportsSummaryGet({ month: selectedMonth });
  const byCategoryQuery = useGetByCategoryApiV1ReportsByCategoryGet({
    date_from: dateFrom,
    date_to: dateTo,
    type: breakdownType,
  });
  const trendQuery = useGetMonthlyTrendApiV1ReportsMonthlyTrendGet({ year: selectedYear });

  React.useEffect(() => {
    const err = summaryQuery.error || byCategoryQuery.error || trendQuery.error;
    if (err) {
      toast.error(getApiErrorMessage(err, "Không thể tải báo cáo"));
    }
  }, [summaryQuery.error, byCategoryQuery.error, trendQuery.error]);

  const handleMonthChange = (nextMonth: string): void => {
    setSelectedMonth(nextMonth);
    const nextYear = Number(nextMonth.split("-")[0]);
    if (Number.isFinite(nextYear)) {
      setSelectedYear(nextYear);
    }
  };

  const handleExportCsv = async (): Promise<void> => {
    setExporting(true);
    try {
      const blob = await downloadCsvReport({ date_from: dateFrom, date_to: dateTo });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `giao-dich-${selectedMonth}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Đã xuất báo cáo CSV tháng ${selectedMonth}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể xuất tệp CSV"));
    } finally {
      setExporting(false);
    }
  };

  const categoryItems = byCategoryQuery.data?.items ?? [];
  const trendData = React.useMemo(
    () =>
      (trendQuery.data?.items ?? []).map((item) => ({
        ...item,
        shortMonth: `T${Number(item.month.split("-")[1])}`,
      })),
    [trendQuery.data],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
            Báo cáo & Phân tích
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Phân tích chuyên sâu theo tháng, năm và xuất dữ liệu CSV
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MonthPicker month={selectedMonth} onChange={handleMonthChange} />
          <Select
            value={String(selectedYear)}
            onValueChange={(value) => setSelectedYear(Number(value))}
          >
            <SelectTrigger className="w-28" aria-label="Chọn năm báo cáo">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((yr) => (
                <SelectItem key={yr} value={String(yr)}>
                  Năm {yr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" onClick={handleExportCsv} disabled={exporting}>
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Xuất CSV
          </Button>
        </div>
      </div>

      {/* Monthly Summary Strip */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[var(--border)]">
          <div className="sm:pr-5">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">
              Tổng thu nhập ({formatMonthLabel(selectedMonth)})
            </p>
            {summaryQuery.isLoading ? (
              <Skeleton className="mt-2 h-8 w-40" />
            ) : (
              <p className="font-money mt-2 text-2xl font-bold text-[#0d9488] dark:text-[#2dd4bf]">
                {formatCurrency(summaryQuery.data?.total_income ?? 0, currency)}
              </p>
            )}
          </div>
          <div className="sm:px-5">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">
              Tổng chi tiêu ({formatMonthLabel(selectedMonth)})
            </p>
            {summaryQuery.isLoading ? (
              <Skeleton className="mt-2 h-8 w-40" />
            ) : (
              <p className="font-money mt-2 text-2xl font-bold text-[#d9483b] dark:text-rose-400">
                {formatCurrency(summaryQuery.data?.total_expense ?? 0, currency)}
              </p>
            )}
          </div>
          <div className="sm:pl-5">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">
              Chênh lệch ròng ({formatMonthLabel(selectedMonth)})
            </p>
            {summaryQuery.isLoading ? (
              <Skeleton className="mt-2 h-8 w-40" />
            ) : (
              <p
                className={cn(
                  "font-money mt-2 text-2xl font-bold",
                  (summaryQuery.data?.balance ?? 0) >= 0
                    ? "text-[var(--foreground)]"
                    : "text-[#d9483b] dark:text-rose-400",
                )}
              >
                {formatCurrency(summaryQuery.data?.balance ?? 0, currency)}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Category Breakdown */}
      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Phân tích theo danh mục ({formatMonthLabel(selectedMonth)})</CardTitle>
            <CardDescription className="font-money">
              Tổng cộng: {formatCurrency(byCategoryQuery.data?.total_amount ?? 0, currency)}
            </CardDescription>
          </div>
          <Tabs
            value={breakdownType}
            onValueChange={(value) => setBreakdownType(value as TransactionType)}
          >
            <TabsList>
              <TabsTrigger value="expense">Chi tiêu</TabsTrigger>
              <TabsTrigger value="income">Thu nhập</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {byCategoryQuery.isLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : categoryItems.length === 0 ? (
            <EmptyState
              icon={PieIcon}
              title="Chưa có dữ liệu trong khoảng thời gian này"
              description={`Không có giao dịch ${breakdownType === "expense" ? "chi tiêu" : "thu nhập"} nào trong ${formatMonthLabel(selectedMonth)}.`}
            />
          ) : (
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="h-64 lg:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryItems}
                      dataKey="total_amount"
                      nameKey="category_name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={95}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {categoryItems.map((entry) => (
                        <Cell key={entry.category_id} fill={entry.category_color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ReportPieTooltip currency={currency} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3 lg:col-span-7">
                {categoryItems.map((item) => (
                  <div key={item.category_id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: item.category_color }}
                        />
                        <span className="font-medium text-[var(--foreground)]">
                          {item.category_name}
                        </span>
                      </div>
                      <span className="font-money font-semibold text-[var(--foreground)]">
                        {formatCurrency(item.total_amount, currency)} ({item.percent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, item.percent)}%`,
                          backgroundColor: item.category_color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Annual Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Thu nhập vs Chi tiêu năm {selectedYear}</CardTitle>
            <CardDescription>Biểu đồ cột so sánh theo từng tháng</CardDescription>
          </CardHeader>
          <CardContent>
            {trendQuery.isLoading ? (
              <Skeleton className="h-72 w-full" />
            ) : trendData.every((d) => d.income === 0 && d.expense === 0) ? (
              <EmptyState
                icon={BarChart3}
                title="Chưa có dữ liệu năm"
                description={`Không có giao dịch nào trong năm ${selectedYear}.`}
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
                    <Tooltip content={<ReportTrendTooltip currency={currency} />} />
                    <Bar dataKey="income" fill="#0d9488" radius={[6, 6, 0, 0]} maxBarSize={20} />
                    <Bar dataKey="expense" fill="#d9483b" radius={[6, 6, 0, 0]} maxBarSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Chênh lệch ròng năm {selectedYear}</CardTitle>
            <CardDescription>Xu hướng tiết kiệm ròng hàng tháng</CardDescription>
          </CardHeader>
          <CardContent>
            {trendQuery.isLoading ? (
              <Skeleton className="h-72 w-full" />
            ) : trendData.every((d) => d.balance === 0) ? (
              <EmptyState
                icon={BarChart3}
                title="Chưa có dữ liệu chênh lệch"
                description={`Không có biến động số dư trong năm ${selectedYear}.`}
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
                    <Tooltip content={<ReportTrendTooltip currency={currency} />} />
                    <Line
                      type="monotone"
                      dataKey="balance"
                      stroke="#0ea5e9"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
