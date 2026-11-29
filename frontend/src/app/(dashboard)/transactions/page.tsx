"use client";

import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { toast } from "sonner";

import {
  useGetMeApiV1AuthMeGet,
  useListCategoriesApiV1CategoriesGet,
  useListTransactionsApiV1TransactionsGet,
  useListWalletsApiV1WalletsGet,
} from "@/api/generated/endpoints";
import type {
  ListTransactionsApiV1TransactionsGetSortBy,
  ListTransactionsApiV1TransactionsGetSortOrder,
  TransactionResponse,
  TransactionType,
} from "@/api/model";
import { useQuickAdd } from "@/components/providers";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteTransactionOptimistic } from "@/hooks/use-transaction-mutations";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDate, getCategoryIcon } from "@/lib/format";
import { cn } from "@/lib/utils";

const ALL_VALUE = "__all__";

export default function TransactionsPage(): React.ReactElement {
  const { openCreateTransaction, openEditTransaction } = useQuickAdd();
  const { data: user } = useGetMeApiV1AuthMeGet();
  const currency = user?.currency ?? "VND";
  const reducedMotion = useReducedMotion();

  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<string>(ALL_VALUE);
  const [categoryFilter, setCategoryFilter] = React.useState<string>(ALL_VALUE);
  const [walletFilter, setWalletFilter] = React.useState<string>(ALL_VALUE);
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [sortBy, setSortBy] =
    React.useState<ListTransactionsApiV1TransactionsGetSortBy>("occurred_at");
  const [sortOrder, setSortOrder] =
    React.useState<ListTransactionsApiV1TransactionsGetSortOrder>("desc");
  const [page, setPage] = React.useState(1);
  const pageSize = 10;

  const [deleteTarget, setDeleteTarget] = React.useState<TransactionResponse | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const walletsQuery = useListWalletsApiV1WalletsGet();
  const categoriesQuery = useListCategoriesApiV1CategoriesGet();

  const txQuery = useListTransactionsApiV1TransactionsGet({
    page,
    page_size: pageSize,
    sort_by: sortBy,
    sort_order: sortOrder,
    search: debouncedSearch || undefined,
    type: typeFilter !== ALL_VALUE ? (typeFilter as TransactionType) : undefined,
    category_id: categoryFilter !== ALL_VALUE ? Number(categoryFilter) : undefined,
    wallet_id: walletFilter !== ALL_VALUE ? Number(walletFilter) : undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  });

  const deleteTx = useDeleteTransactionOptimistic();

  React.useEffect(() => {
    if (txQuery.isError) {
      toast.error(getApiErrorMessage(txQuery.error, "Không thể tải danh sách giao dịch"));
    }
  }, [txQuery.isError, txQuery.error]);

  const categoryMetaMap = React.useMemo(() => {
    const map = new Map<number, { icon: string; color: string }>();
    for (const cat of categoriesQuery.data ?? []) {
      map.set(cat.id, { icon: cat.icon, color: cat.color });
    }
    return map;
  }, [categoriesQuery.data]);

  const resetFilters = (): void => {
    setSearchInput("");
    setDebouncedSearch("");
    setTypeFilter(ALL_VALUE);
    setCategoryFilter(ALL_VALUE);
    setWalletFilter(ALL_VALUE);
    setDateFrom("");
    setDateTo("");
    setSortBy("occurred_at");
    setSortOrder("desc");
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    typeFilter !== ALL_VALUE ||
    categoryFilter !== ALL_VALUE ||
    walletFilter !== ALL_VALUE ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const toggleSort = (field: ListTransactionsApiV1TransactionsGetSortBy): void => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
    setPage(1);
  };

  const confirmDelete = async (): Promise<void> => {
    if (!deleteTarget) {
      return;
    }
    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    await deleteTx.mutateAsync(targetId);
  };

  const items = txQuery.data?.items ?? [];
  const total = txQuery.data?.total ?? 0;
  const totalPages = txQuery.data?.total_pages ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Giao dịch</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Tra cứu, lọc và quản lý toàn bộ lịch sử thu chi
          </p>
        </div>
        <Button type="button" onClick={openCreateTransaction}>
          <Plus className="h-4 w-4" />
          Thêm giao dịch
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm theo ghi chú..."
                className="pl-9"
              />
            </div>

            <Select
              value={typeFilter}
              onValueChange={(value) => {
                setTypeFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Lọc theo loại giao dịch">
                <SelectValue placeholder="Loại giao dịch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>Tất cả loại</SelectItem>
                <SelectItem value="expense">Chi tiêu</SelectItem>
                <SelectItem value="income">Thu nhập</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={categoryFilter}
              onValueChange={(value) => {
                setCategoryFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Lọc theo danh mục">
                <SelectValue placeholder="Danh mục" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>Tất cả danh mục</SelectItem>
                {(categoriesQuery.data ?? []).map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={walletFilter}
              onValueChange={(value) => {
                setWalletFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Lọc theo ví tiền">
                <SelectValue placeholder="Ví tiền" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>Tất cả ví</SelectItem>
                {(walletsQuery.data ?? []).map((wallet) => (
                  <SelectItem key={wallet.id} value={String(wallet.id)}>
                    {wallet.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                disabled={!hasActiveFilters}
                className="w-full"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Đặt lại
              </Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[var(--muted-foreground)]">Từ ngày</span>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-auto"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[var(--muted-foreground)]">Đến ngày</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-auto"
              />
            </div>
            <div className="ml-auto text-xs text-[var(--muted-foreground)]">
              Tổng cộng:{" "}
              <span className="font-semibold text-[var(--foreground)] tabular-nums">{total}</span>{" "}
              giao dịch
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Content */}
      {txQuery.isLoading ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={hasActiveFilters ? "Không tìm thấy giao dịch phù hợp" : "Chưa có giao dịch nào"}
          description={
            hasActiveFilters
              ? "Thử thay đổi khoảng thời gian hoặc từ khóa tìm kiếm."
              : "Ghi nhận khoản thu chi đầu tiên để bắt đầu theo dõi."
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="outline" onClick={resetFilters}>
                Xóa bộ lọc
              </Button>
            ) : (
              <Button type="button" onClick={openCreateTransaction}>
                <Plus className="h-4 w-4" />
                Thêm giao dịch
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--muted)]/55 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                  <tr>
                    <th className="px-2.5 py-3 xl:px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort("occurred_at")}
                        className="inline-flex items-center gap-1 hover:text-[var(--foreground)] cursor-pointer"
                      >
                        Ngày
                        <ArrowDownUp className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-2.5 py-3 xl:px-4">Danh mục</th>
                    <th className="px-2.5 py-3 xl:px-4">Ghi chú</th>
                    <th className="px-2.5 py-3 xl:px-4">Ví tiền</th>
                    <th className="px-2.5 py-3 text-right xl:px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort("amount")}
                        className="inline-flex items-center gap-1 hover:text-[var(--foreground)] cursor-pointer"
                      >
                        Số tiền
                        <ArrowDownUp className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-2.5 py-3 text-right xl:px-4">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  <AnimatePresence initial={false}>
                    {items.map((tx) => {
                      const meta = categoryMetaMap.get(tx.category_id);
                      const CatIcon = getCategoryIcon(meta?.icon);
                      const color = meta?.color ?? "#68665e";
                      const isIncome = tx.type === "income";
                      return (
                        <motion.tr
                          key={tx.id}
                          initial={reducedMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={reducedMotion ? undefined : { opacity: 0 }}
                          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                          className="transition-colors hover:bg-[var(--muted)]/40"
                        >
                          <td className="whitespace-nowrap px-2.5 py-3 text-xs text-[var(--muted-foreground)] tabular-nums xl:px-4 xl:text-sm">
                            {formatDate(tx.occurred_at)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 xl:px-4">
                            <div className="flex items-center gap-2">
                              <div
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg xl:h-8 xl:w-8"
                                style={{ backgroundColor: `${color}18`, color }}
                              >
                                <CatIcon className="h-3.5 w-3.5 xl:h-4 xl:w-4" />
                              </div>
                              <span className="font-medium text-[var(--foreground)]">
                                {tx.category_name}
                              </span>
                            </div>
                          </td>
                          <td className="max-w-[115px] truncate px-2.5 py-3 text-[var(--muted-foreground)] xl:max-w-xs xl:px-4">
                            {tx.note || <span className="opacity-50">—</span>}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 xl:px-4">
                            <Badge variant="secondary">{tx.wallet_name}</Badge>
                          </td>
                          <td
                            className={cn(
                              "font-money whitespace-nowrap px-2.5 py-3 text-right font-semibold xl:px-4",
                              isIncome
                                ? "text-[#0d9488] dark:text-[#2dd4bf]"
                                : "text-[#d9483b] dark:text-rose-400",
                            )}
                          >
                            {isIncome ? "+" : "-"}
                            {formatCurrency(tx.amount, currency)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 text-right xl:px-4">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Sửa giao dịch"
                                onClick={() => openEditTransaction(tx)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Xóa giao dịch"
                                onClick={() => setDeleteTarget(tx)}
                              >
                                <Trash2 className="h-4 w-4 text-[#d9483b] dark:text-rose-400" />
                              </Button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {items.map((tx) => {
              const meta = categoryMetaMap.get(tx.category_id);
              const CatIcon = getCategoryIcon(meta?.icon);
              const color = meta?.color ?? "#68665e";
              const isIncome = tx.type === "income";
              return (
                <Card key={tx.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${color}18`, color }}
                        >
                          <CatIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                            {tx.note || tx.category_name}
                          </p>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            {tx.category_name} · {tx.wallet_name} · {formatDate(tx.occurred_at)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "font-money shrink-0 text-sm font-bold",
                          isIncome
                            ? "text-[#0d9488] dark:text-[#2dd4bf]"
                            : "text-[#d9483b] dark:text-rose-400",
                        )}
                      >
                        {isIncome ? "+" : "-"}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </div>
                    <div className="mt-3 flex justify-end gap-2 border-t border-[var(--border)] pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditTransaction(tx)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Sửa
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-[#d9483b] dark:text-rose-400"
                        onClick={() => setDeleteTarget(tx)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <p className="text-sm text-[var(--muted-foreground)]">
                Trang <span className="font-semibold text-[var(--foreground)]">{page}</span> /{" "}
                {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa giao dịch</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc muốn xóa giao dịch{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {deleteTarget?.note || deleteTarget?.category_name}
              </span>{" "}
              trị giá{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {deleteTarget ? formatCurrency(deleteTarget.amount, currency) : ""}
              </span>
              ? Hành động này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Xóa giao dịch</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
