"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import {
  useListCategoriesApiV1CategoriesGet,
  useListWalletsApiV1WalletsGet,
} from "@/api/generated/endpoints";
import type { TransactionResponse, TransactionType } from "@/api/model";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateTransactionOptimistic,
  useUpdateTransactionOptimistic,
} from "@/hooks/use-transaction-mutations";
import { formatCurrency, toDateInputValue } from "@/lib/format";
import { cn } from "@/lib/utils";

const transactionSchema = z.object({
  type: z.enum(["expense", "income"]),
  amount: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập số tiền")
    .refine((v) => /^\d+$/.test(v) && Number(v) > 0, {
      message: "Số tiền phải là số nguyên dương (VNĐ)",
    }),
  wallet_id: z.string().min(1, "Vui lòng chọn ví tiền"),
  category_id: z.string().min(1, "Vui lòng chọn danh mục"),
  occurred_date: z.string().min(1, "Vui lòng chọn ngày giao dịch"),
  note: z.string().max(1000, "Ghi chú tối đa 1.000 ký tự").optional(),
});

type TransactionFormValues = z.infer<typeof transactionSchema>;

interface TransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: TransactionResponse | null;
}

export function TransactionDialog({
  open,
  onOpenChange,
  transaction,
}: TransactionDialogProps): React.ReactElement {
  const isEditing = Boolean(transaction);
  const { data: wallets = [], isLoading: walletsLoading } = useListWalletsApiV1WalletsGet();
  const { data: categories = [], isLoading: categoriesLoading } =
    useListCategoriesApiV1CategoriesGet();

  const createTx = useCreateTransactionOptimistic();
  const updateTx = useUpdateTransactionOptimistic();

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: transaction?.type ?? "expense",
      amount: transaction ? String(transaction.amount) : "",
      wallet_id: transaction ? String(transaction.wallet_id) : "",
      category_id: transaction ? String(transaction.category_id) : "",
      occurred_date: transaction
        ? toDateInputValue(transaction.occurred_at)
        : toDateInputValue(new Date()),
      note: transaction?.note ?? "",
    },
  });

  const selectedType = useWatch({ control: form.control, name: "type" });
  const selectedWalletId = useWatch({ control: form.control, name: "wallet_id" });
  const selectedCategoryId = useWatch({ control: form.control, name: "category_id" });
  const amountInput = useWatch({ control: form.control, name: "amount" });

  const filteredCategories = React.useMemo(
    () => categories.filter((c) => c.type === selectedType),
    [categories, selectedType],
  );

  // Auto-select default wallet when creating
  React.useEffect(() => {
    if (!selectedWalletId && wallets.length > 0) {
      form.setValue("wallet_id", String(wallets[0].id));
    }
  }, [wallets, selectedWalletId, form]);

  // Keep category synchronized with selected transaction type
  React.useEffect(() => {
    if (filteredCategories.length === 0) {
      return;
    }
    const stillValid = filteredCategories.some((c) => String(c.id) === selectedCategoryId);
    if (!stillValid) {
      form.setValue("category_id", String(filteredCategories[0].id));
    }
  }, [filteredCategories, selectedCategoryId, form]);

  const parsedPreviewAmount =
    amountInput && /^\d+$/.test(amountInput) ? Number(amountInput) : null;

  const isSubmitting = createTx.isPending || updateTx.isPending;

  const onSubmit = async (values: TransactionFormValues): Promise<void> => {
    const occurredAtIso = `${values.occurred_date}T12:00:00.000Z`;
    const noteClean = values.note?.trim() ? values.note.trim() : null;

    if (transaction) {
      await updateTx.mutateAsync({
        transactionId: transaction.id,
        data: {
          type: values.type as TransactionType,
          amount: Number(values.amount),
          wallet_id: Number(values.wallet_id),
          category_id: Number(values.category_id),
          occurred_at: occurredAtIso,
          note: noteClean,
        },
        wallets,
        categories,
      });
    } else {
      await createTx.mutateAsync({
        data: {
          type: values.type as TransactionType,
          amount: Number(values.amount),
          wallet_id: Number(values.wallet_id),
          category_id: Number(values.category_id),
          occurred_at: occurredAtIso,
          note: noteClean,
        },
        wallets,
        categories,
      });
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Chỉnh sửa giao dịch" : "Thêm giao dịch mới"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Cập nhật thông tin thu chi và số dư ví sẽ được tính lại tự động."
              : "Ghi nhận nhanh khoản thu hoặc chi tiêu vào ví của bạn."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-4 space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--muted)] p-1">
            {(
              [
                { value: "expense", label: "Chi tiêu" },
                { value: "income", label: "Thu nhập" },
              ] as const
            ).map((option) => {
              const active = selectedType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => form.setValue("type", option.value)}
                  className={cn(
                    "rounded-lg py-2 text-sm font-semibold transition-colors duration-150 cursor-pointer",
                    active
                      ? option.value === "expense"
                        ? "bg-[var(--card)] text-[#d9483b] shadow-2xs dark:text-rose-400"
                        : "bg-[var(--card)] text-[#0d9488] shadow-2xs dark:text-[#2dd4bf]"
                      : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="tx-amount">Số tiền (VNĐ)</Label>
              {parsedPreviewAmount !== null && parsedPreviewAmount > 0 ? (
                <span className="font-money text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf]">
                  {formatCurrency(parsedPreviewAmount)}
                </span>
              ) : null}
            </div>
            <Input
              id="tx-amount"
              type="text"
              inputMode="numeric"
              placeholder="Ví dụ: 150000"
              className="font-money"
              {...form.register("amount")}
            />
            {form.formState.errors.amount ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {form.formState.errors.amount.message}
              </p>
            ) : null}
          </div>

          {/* Wallet & Category */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Ví tiền</Label>
              <Select
                value={selectedWalletId}
                onValueChange={(value) => form.setValue("wallet_id", value, { shouldValidate: true })}
                disabled={walletsLoading || wallets.length === 0}
              >
                <SelectTrigger aria-label="Chọn ví tiền">
                  <SelectValue
                    placeholder={wallets.length === 0 ? "Chưa có ví nào" : "Chọn ví"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {wallets.map((wallet) => (
                    <SelectItem key={wallet.id} value={String(wallet.id)}>
                      {wallet.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {wallets.length === 0 && !walletsLoading ? (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Hãy tạo ít nhất một ví trong mục Danh mục & Ví.
                </p>
              ) : null}
              {form.formState.errors.wallet_id ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {form.formState.errors.wallet_id.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>Danh mục</Label>
              <Select
                value={selectedCategoryId}
                onValueChange={(value) =>
                  form.setValue("category_id", value, { shouldValidate: true })
                }
                disabled={categoriesLoading || filteredCategories.length === 0}
              >
                <SelectTrigger aria-label="Chọn danh mục">
                  <SelectValue placeholder="Chọn danh mục" />
                </SelectTrigger>
                <SelectContent>
                  {filteredCategories.map((cat) => (
                    <SelectItem key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.category_id ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {form.formState.errors.category_id.message}
                </p>
              ) : null}
            </div>
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label htmlFor="tx-date">Ngày giao dịch</Label>
            <Input id="tx-date" type="date" {...form.register("occurred_date")} />
            {form.formState.errors.occurred_date ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {form.formState.errors.occurred_date.message}
              </p>
            ) : null}
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <Label htmlFor="tx-note">Ghi chú (không bắt buộc)</Label>
            <Input
              id="tx-note"
              placeholder="Ví dụ: Cơm trưa văn phòng"
              {...form.register("note")}
            />
            {form.formState.errors.note ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {form.formState.errors.note.message}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting || wallets.length === 0}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {isEditing ? "Lưu thay đổi" : "Thêm giao dịch"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
