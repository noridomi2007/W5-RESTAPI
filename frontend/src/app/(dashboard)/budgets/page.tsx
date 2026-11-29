"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, PiggyBank, Plus, Trash2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  useCreateBudgetApiV1BudgetsPost,
  useDeleteBudgetApiV1BudgetsBudgetIdDelete,
  useGetBudgetStatusApiV1BudgetsStatusGet,
  useGetMeApiV1AuthMeGet,
  useListCategoriesApiV1CategoriesGet,
  useUpdateBudgetApiV1BudgetsBudgetIdPatch,
} from "@/api/generated/endpoints";
import type { BudgetStatusItem } from "@/api/model";
import { MonthPicker } from "@/components/month-picker";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/api-client";
import { getBudgetProgressStyle } from "@/lib/budget-style";
import {
  formatCurrency,
  formatMonthLabel,
  getCategoryIcon,
  getCurrentMonth,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const budgetSchema = z.object({
  category_id: z.string().min(1, "Vui lòng chọn danh mục chi tiêu"),
  limit_amount: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập hạn mức")
    .refine((v) => /^\d+$/.test(v) && Number(v) > 0, {
      message: "Hạn mức phải là số nguyên dương (VNĐ)",
    }),
});

type BudgetFormValues = z.infer<typeof budgetSchema>;

export default function BudgetsPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const [selectedMonth, setSelectedMonth] = React.useState<string>(getCurrentMonth);
  const { data: user } = useGetMeApiV1AuthMeGet();
  const currency = user?.currency ?? "VND";

  const statusQuery = useGetBudgetStatusApiV1BudgetsStatusGet({ month: selectedMonth });
  const categoriesQuery = useListCategoriesApiV1CategoriesGet({ type: "expense" });

  const createBudget = useCreateBudgetApiV1BudgetsPost();
  const updateBudget = useUpdateBudgetApiV1BudgetsBudgetIdPatch();
  const deleteBudget = useDeleteBudgetApiV1BudgetsBudgetIdDelete();

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<BudgetStatusItem | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<BudgetStatusItem | null>(null);

  const form = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { category_id: "", limit_amount: "" },
  });

  const watchedCatId = useWatch({ control: form.control, name: "category_id" });
  const watchedLimit = useWatch({ control: form.control, name: "limit_amount" });

  React.useEffect(() => {
    if (statusQuery.isError) {
      toast.error(getApiErrorMessage(statusQuery.error, "Không thể tải dữ liệu ngân sách"));
    }
  }, [statusQuery.isError, statusQuery.error]);

  const expenseCategories = React.useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );
  const items = React.useMemo(
    () => statusQuery.data?.items ?? [],
    [statusQuery.data?.items],
  );

  const availableCategoriesForCreate = React.useMemo(() => {
    const budgetedIds = new Set(items.map((item) => item.category_id));
    return expenseCategories.filter((cat) => !budgetedIds.has(cat.id));
  }, [expenseCategories, items]);

  const openCreate = (): void => {
    setEditingItem(null);
    const defaultCat = availableCategoriesForCreate[0]?.id;
    form.reset({
      category_id: defaultCat ? String(defaultCat) : "",
      limit_amount: "",
    });
    setDialogOpen(true);
  };

  const openEdit = (item: BudgetStatusItem): void => {
    setEditingItem(item);
    form.reset({
      category_id: String(item.category_id),
      limit_amount: String(item.limit),
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: BudgetFormValues): Promise<void> => {
    try {
      if (editingItem) {
        await updateBudget.mutateAsync({
          budgetId: editingItem.budget_id,
          data: { limit_amount: Number(values.limit_amount) },
        });
        toast.success("Đã cập nhật hạn mức ngân sách");
      } else {
        await createBudget.mutateAsync({
          data: {
            category_id: Number(values.category_id),
            month: selectedMonth,
            limit_amount: Number(values.limit_amount),
          },
        });
        toast.success("Đã tạo ngân sách mới");
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/budgets/status"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/budgets"] });
      setDialogOpen(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể lưu ngân sách"));
    }
  };

  const confirmDelete = async (): Promise<void> => {
    if (!deleteTarget) {
      return;
    }
    const id = deleteTarget.budget_id;
    setDeleteTarget(null);
    try {
      await deleteBudget.mutateAsync({ budgetId: id });
      toast.success("Đã xóa ngân sách");
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/budgets/status"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/budgets"] });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể xóa ngân sách"));
    }
  };

  const catIconMap = React.useMemo(() => {
    const map = new Map<number, string>();
    for (const c of expenseCategories) {
      map.set(c.id, c.icon);
    }
    return map;
  }, [expenseCategories]);

  const totalLimit = statusQuery.data?.total_limit ?? 0;
  const totalSpent = statusQuery.data?.total_spent ?? 0;
  const totalRemaining = statusQuery.data?.total_remaining ?? 0;
  const overallPercent = statusQuery.data?.overall_percent ?? 0;
  const overallStyle = getBudgetProgressStyle(overallPercent);

  const previewLimit =
    watchedLimit && /^\d+$/.test(watchedLimit) ? Number(watchedLimit) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
            Ngân sách chi tiêu
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Đặt hạn mức cho từng danh mục để giữ chi tiêu trong tầm kiểm soát
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthPicker month={selectedMonth} onChange={setSelectedMonth} />
          <Button
            type="button"
            onClick={openCreate}
            disabled={availableCategoriesForCreate.length === 0 && !statusQuery.isLoading}
          >
            <Plus className="h-4 w-4" />
            Thêm ngân sách
          </Button>
        </div>
      </div>

      {/* Overall Summary Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Tổng quan {formatMonthLabel(selectedMonth)}</CardTitle>
              <CardDescription>
                Xanh ngọc: dưới 80% · Vàng cam: 80–100% · Đỏ san hô: vượt 100%
              </CardDescription>
            </div>
            <Badge variant={overallStyle.badgeVariant} className="tabular-nums">
              Đã dùng {overallPercent.toFixed(1)}%
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {statusQuery.isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-[var(--muted-foreground)]">Tổng hạn mức</p>
                  <p className="font-money mt-1 text-lg font-bold text-[var(--foreground)]">
                    {formatCurrency(totalLimit, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--muted-foreground)]">Đã chi tiêu</p>
                  <p className="font-money mt-1 text-lg font-bold text-[#d9483b] dark:text-rose-400">
                    {formatCurrency(totalSpent, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--muted-foreground)]">Còn lại</p>
                  <p
                    className={cn(
                      "font-money mt-1 text-lg font-bold",
                      totalRemaining >= 0
                        ? "text-[#0d9488] dark:text-[#2dd4bf]"
                        : "text-[#d9483b] dark:text-rose-400",
                    )}
                  >
                    {formatCurrency(totalRemaining, currency)}
                  </p>
                </div>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                <motion.div
                  initial={reducedMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                  className={cn("h-full origin-left rounded-full", overallStyle.barClass)}
                  style={{ width: `${Math.min(100, Math.max(0, overallPercent))}%` }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Per-category Budget Cards */}
      {statusQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-36 w-full rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="Chưa có ngân sách nào trong tháng này"
          description={`Thiết lập hạn mức chi tiêu cho các danh mục trong ${formatMonthLabel(selectedMonth)}.`}
          action={
            <Button type="button" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Tạo ngân sách đầu tiên
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => {
            const style = getBudgetProgressStyle(item.percent);
            const IconComp = getCategoryIcon(
              item.category_icon || catIconMap.get(item.category_id),
            );
            const barWidth = Math.min(100, Math.max(0, item.percent));

            return (
              <Card key={item.budget_id} className="hover-lift">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${item.category_color}18`,
                          color: item.category_color,
                        }}
                      >
                        <IconComp className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-[var(--foreground)]">
                          {item.category_name}
                        </h3>
                        <p className={cn("text-xs font-medium", style.textClass)}>
                          {style.statusLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Badge variant={style.badgeVariant} className="mr-1 tabular-nums">
                        {item.percent.toFixed(1)}%
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Sửa ngân sách ${item.category_name}`}
                        onClick={() => openEdit(item)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Xóa ngân sách ${item.category_name}`}
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="h-4 w-4 text-[#d9483b] dark:text-rose-400" />
                      </Button>
                    </div>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                    <motion.div
                      initial={reducedMotion ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                      className={cn("h-full origin-left rounded-full", style.barClass)}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                    <span>
                      Đã chi:{" "}
                      <strong className="font-money text-[var(--foreground)]">
                        {formatCurrency(item.spent, currency)}
                      </strong>{" "}
                      / <span className="font-money">{formatCurrency(item.limit, currency)}</span>
                    </span>
                    <span>
                      {item.remaining >= 0 ? "Còn lại: " : "Vượt: "}
                      <strong
                        className={cn(
                          "font-money",
                          item.remaining >= 0
                            ? "text-[#0d9488] dark:text-[#2dd4bf]"
                            : "text-[#d9483b] dark:text-rose-400",
                        )}
                      >
                        {formatCurrency(Math.abs(item.remaining), currency)}
                      </strong>
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Budget Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem
                ? `Cập nhật ngân sách: ${editingItem.category_name}`
                : `Thêm ngân sách (${formatMonthLabel(selectedMonth)})`}
            </DialogTitle>
            <DialogDescription>
              Thiết lập hạn mức chi tiêu tối đa hàng tháng cho danh mục.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-4 space-y-4">
            {!editingItem ? (
              <div className="space-y-1.5">
                <Label>Danh mục chi tiêu</Label>
                <Select
                  value={watchedCatId}
                  onValueChange={(value) =>
                    form.setValue("category_id", value, { shouldValidate: true })
                  }
                >
                  <SelectTrigger aria-label="Chọn danh mục ngân sách">
                    <SelectValue placeholder="Chọn danh mục" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCategoriesForCreate.map((cat) => (
                      <SelectItem key={cat.id} value={String(cat.id)}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.category_id ? (
                  <p className="text-xs text-[#d9483b] dark:text-rose-400">
                    {form.formState.errors.category_id.message}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="budget-limit">Hạn mức (VNĐ)</Label>
                {previewLimit !== null && previewLimit > 0 ? (
                  <span className="font-money text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf]">
                    {formatCurrency(previewLimit, currency)}
                  </span>
                ) : null}
              </div>
              <Input
                id="budget-limit"
                type="text"
                inputMode="numeric"
                placeholder="Ví dụ: 3000000"
                className="font-money"
                {...form.register("limit_amount")}
              />
              {form.formState.errors.limit_amount ? (
                <p className="text-xs text-[#d9483b] dark:text-rose-400">
                  {form.formState.errors.limit_amount.message}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createBudget.isPending || updateBudget.isPending}>
                {createBudget.isPending || updateBudget.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {editingItem ? "Lưu thay đổi" : "Tạo ngân sách"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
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
            <AlertDialogTitle>Xác nhận xóa ngân sách</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc muốn xóa ngân sách cho danh mục{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {deleteTarget?.category_name}
              </span>{" "}
              trong {formatMonthLabel(selectedMonth)}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Xóa ngân sách</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
