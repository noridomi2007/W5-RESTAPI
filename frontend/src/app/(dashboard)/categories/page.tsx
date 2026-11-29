"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Wallet as WalletIcon,
} from "lucide-react";
import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  useCreateCategoryApiV1CategoriesPost,
  useCreateWalletApiV1WalletsPost,
  useDeleteCategoryApiV1CategoriesCategoryIdDelete,
  useDeleteWalletApiV1WalletsWalletIdDelete,
  useGetMeApiV1AuthMeGet,
  useListCategoriesApiV1CategoriesGet,
  useListWalletsApiV1WalletsGet,
  useUpdateCategoryApiV1CategoriesCategoryIdPatch,
  useUpdateWalletApiV1WalletsWalletIdPatch,
} from "@/api/generated/endpoints";
import type { CategoryResponse, TransactionType, WalletResponse } from "@/api/model";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { pickWalletFinish, WalletCard3D } from "@/components/wallet-card-3d";
import { getApiErrorMessage } from "@/lib/api-client";
import {
  CATEGORY_COLOR_PRESETS,
  CATEGORY_ICON_OPTIONS,
  formatCurrency,
  getCategoryIcon,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const walletSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên ví").max(100, "Tên ví tối đa 100 ký tự"),
  initial_balance: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập số dư ban đầu")
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 0, {
      message: "Số dư ban đầu phải là số nguyên không âm",
    }),
});

type WalletFormValues = z.infer<typeof walletSchema>;

const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên danh mục")
    .max(100, "Tên danh mục tối đa 100 ký tự"),
  type: z.enum(["expense", "income"]),
  icon: z.string().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Mã màu không hợp lệ"),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

export default function CategoriesAndWalletsPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { data: user } = useGetMeApiV1AuthMeGet();
  const currency = user?.currency ?? "VND";

  const walletsQuery = useListWalletsApiV1WalletsGet();
  const categoriesQuery = useListCategoriesApiV1CategoriesGet();

  const createWallet = useCreateWalletApiV1WalletsPost();
  const updateWallet = useUpdateWalletApiV1WalletsWalletIdPatch();
  const deleteWallet = useDeleteWalletApiV1WalletsWalletIdDelete();

  const createCategory = useCreateCategoryApiV1CategoriesPost();
  const updateCategory = useUpdateCategoryApiV1CategoriesCategoryIdPatch();
  const deleteCategory = useDeleteCategoryApiV1CategoriesCategoryIdDelete();

  const [walletDialogOpen, setWalletDialogOpen] = React.useState(false);
  const [editingWallet, setEditingWallet] = React.useState<WalletResponse | null>(null);
  const [deleteWalletTarget, setDeleteWalletTarget] = React.useState<WalletResponse | null>(null);

  const [catDialogOpen, setCatDialogOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<CategoryResponse | null>(null);
  const [deleteCatTarget, setDeleteCatTarget] = React.useState<CategoryResponse | null>(null);

  const walletForm = useForm<WalletFormValues>({
    resolver: zodResolver(walletSchema),
    defaultValues: { name: "", initial_balance: "0" },
  });

  const catForm = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", type: "expense", icon: "tag", color: "#0f766e" },
  });

  const watchedCatType = useWatch({ control: catForm.control, name: "type" });
  const watchedCatIcon = useWatch({ control: catForm.control, name: "icon" });
  const watchedCatColor = useWatch({ control: catForm.control, name: "color" });

  React.useEffect(() => {
    if (walletsQuery.isError) {
      toast.error(getApiErrorMessage(walletsQuery.error, "Không thể tải danh sách ví"));
    }
    if (categoriesQuery.isError) {
      toast.error(getApiErrorMessage(categoriesQuery.error, "Không thể tải danh sách danh mục"));
    }
  }, [
    walletsQuery.isError,
    walletsQuery.error,
    categoriesQuery.isError,
    categoriesQuery.error,
  ]);

  const openNewWallet = (): void => {
    setEditingWallet(null);
    walletForm.reset({ name: "", initial_balance: "0" });
    setWalletDialogOpen(true);
  };

  const openEditWallet = (wallet: WalletResponse): void => {
    setEditingWallet(wallet);
    walletForm.reset({
      name: wallet.name,
      initial_balance: String(wallet.initial_balance),
    });
    setWalletDialogOpen(true);
  };

  const submitWallet = async (values: WalletFormValues): Promise<void> => {
    try {
      if (editingWallet) {
        await updateWallet.mutateAsync({
          walletId: editingWallet.id,
          data: {
            name: values.name,
            initial_balance: Number(values.initial_balance),
          },
        });
        toast.success("Đã cập nhật ví tiền");
      } else {
        await createWallet.mutateAsync({
          data: {
            name: values.name,
            initial_balance: Number(values.initial_balance),
          },
        });
        toast.success("Đã tạo ví tiền mới");
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/wallets"] });
      setWalletDialogOpen(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể lưu ví tiền"));
    }
  };

  const confirmDeleteWallet = async (): Promise<void> => {
    if (!deleteWalletTarget) {
      return;
    }
    const id = deleteWalletTarget.id;
    setDeleteWalletTarget(null);
    try {
      await deleteWallet.mutateAsync({ walletId: id });
      toast.success("Đã xóa ví tiền");
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/wallets"] });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể xóa ví tiền"));
    }
  };

  const openNewCategory = (): void => {
    setEditingCategory(null);
    catForm.reset({ name: "", type: "expense", icon: "tag", color: "#0f766e" });
    setCatDialogOpen(true);
  };

  const openEditCategory = (cat: CategoryResponse): void => {
    setEditingCategory(cat);
    catForm.reset({
      name: cat.name,
      type: cat.type,
      icon: cat.icon,
      color: cat.color,
    });
    setCatDialogOpen(true);
  };

  const submitCategory = async (values: CategoryFormValues): Promise<void> => {
    try {
      if (editingCategory) {
        await updateCategory.mutateAsync({
          categoryId: editingCategory.id,
          data: {
            name: values.name,
            type: values.type as TransactionType,
            icon: values.icon,
            color: values.color,
          },
        });
        toast.success("Đã cập nhật danh mục");
      } else {
        await createCategory.mutateAsync({
          data: {
            name: values.name,
            type: values.type as TransactionType,
            icon: values.icon,
            color: values.color,
          },
        });
        toast.success("Đã tạo danh mục mới");
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/categories"] });
      setCatDialogOpen(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể lưu danh mục"));
    }
  };

  const confirmDeleteCategory = async (): Promise<void> => {
    if (!deleteCatTarget) {
      return;
    }
    const id = deleteCatTarget.id;
    setDeleteCatTarget(null);
    try {
      await deleteCategory.mutateAsync({ categoryId: id });
      toast.success("Đã xóa danh mục");
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/categories"] });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể xóa danh mục"));
    }
  };

  const wallets = walletsQuery.data ?? [];
  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);
  const categories = categoriesQuery.data ?? [];
  const expenseCategories = categories.filter((c) => c.type === "expense");
  const incomeCategories = categories.filter((c) => c.type === "income");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
          Danh mục & Ví tiền
        </h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Quản lý các nguồn tiền tương tác 3D và phân loại thu chi cá nhân
        </p>
      </div>

      <Tabs defaultValue="wallets">
        <TabsList>
          <TabsTrigger value="wallets">Ví tiền ({wallets.length})</TabsTrigger>
          <TabsTrigger value="categories">Danh mục ({categories.length})</TabsTrigger>
        </TabsList>

        {/* Wallets Tab */}
        <TabsContent value="wallets" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Card className="flex-1 sm:max-w-sm">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-[var(--muted-foreground)]">
                    Tổng số dư tất cả ví
                  </p>
                  <p className="font-money mt-1 text-xl font-bold text-[var(--foreground)]">
                    {formatCurrency(totalBalance, currency)}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600/10 text-[#0f766e] dark:bg-teal-400/15 dark:text-[#2dd4bf]">
                  <WalletIcon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
            <Button type="button" onClick={openNewWallet}>
              <Plus className="h-4 w-4" />
              Thêm ví mới
            </Button>
          </div>

          {walletsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-[192px] w-full rounded-2xl" />
              ))}
            </div>
          ) : wallets.length === 0 ? (
            <EmptyState
              icon={WalletIcon}
              title="Chưa có ví tiền nào"
              description="Tạo ví tiền mặt, tài khoản ngân hàng hoặc ví điện tử để bắt đầu ghi nhận giao dịch."
              action={
                <Button type="button" onClick={openNewWallet}>
                  <Plus className="h-4 w-4" />
                  Tạo ví đầu tiên
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {wallets.map((wallet, idx) => (
                <WalletCard3D
                  key={wallet.id}
                  name={wallet.name}
                  balance={wallet.balance}
                  initialBalance={wallet.initial_balance}
                  createdAt={wallet.created_at}
                  currency={currency}
                  finish={pickWalletFinish(idx, wallet.name)}
                  onEdit={() => openEditWallet(wallet)}
                  onDelete={() => setDeleteWalletTarget(wallet)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Categories Tab */}
        <TabsContent value="categories" className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[var(--muted-foreground)]">
              Danh mục mặc định được hệ thống cung cấp sẵn; bạn có thể tạo thêm danh mục tùy chỉnh.
            </p>
            <Button type="button" onClick={openNewCategory} className="shrink-0">
              <Plus className="h-4 w-4" />
              Thêm danh mục
            </Button>
          </div>

          {categoriesQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            [
              { title: "Danh mục chi tiêu", list: expenseCategories },
              { title: "Danh mục thu nhập", list: incomeCategories },
            ].map((group) => (
              <div key={group.title} className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                  {group.title} ({group.list.length})
                </h2>
                {group.list.length === 0 ? (
                  <EmptyState
                    icon={FolderKanban}
                    title="Chưa có danh mục"
                    description="Hãy tạo danh mục tùy chỉnh cho nhóm này."
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {group.list.map((cat) => {
                      const CatIcon = getCategoryIcon(cat.icon);
                      return (
                        <Card key={cat.id} className="hover-lift">
                          <CardContent className="flex items-center justify-between gap-3 p-4">
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                                style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                              >
                                <CatIcon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                                  {cat.name}
                                </p>
                                {cat.is_system ? (
                                  <Badge variant="secondary" className="mt-1 whitespace-nowrap">
                                    Mặc định
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="mt-1 whitespace-nowrap">
                                    Tùy chỉnh
                                  </Badge>
                                )}
                              </div>
                            </div>
                            {!cat.is_system ? (
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Sửa danh mục ${cat.name}`}
                                  onClick={() => openEditCategory(cat)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Xóa danh mục ${cat.name}`}
                                  onClick={() => setDeleteCatTarget(cat)}
                                >
                                  <Trash2 className="h-4 w-4 text-[#d9483b] dark:text-rose-400" />
                                </Button>
                              </div>
                            ) : null}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Wallet Dialog */}
      <Dialog open={walletDialogOpen} onOpenChange={setWalletDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingWallet ? "Chỉnh sửa ví tiền" : "Thêm ví tiền mới"}</DialogTitle>
            <DialogDescription>
              Số dư hiện tại được tự động tính từ số dư ban đầu và các giao dịch.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={walletForm.handleSubmit(submitWallet)} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wallet-name">Tên ví</Label>
              <Input
                id="wallet-name"
                placeholder="Ví dụ: Vietcombank, Tiền mặt"
                {...walletForm.register("name")}
              />
              {walletForm.formState.errors.name ? (
                <p className="text-xs text-[#d9483b] dark:text-rose-400">
                  {walletForm.formState.errors.name.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wallet-balance">Số dư ban đầu (VNĐ)</Label>
              <Input
                id="wallet-balance"
                type="text"
                inputMode="numeric"
                className="font-money"
                {...walletForm.register("initial_balance")}
              />
              {walletForm.formState.errors.initial_balance ? (
                <p className="text-xs text-[#d9483b] dark:text-rose-400">
                  {walletForm.formState.errors.initial_balance.message}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWalletDialogOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createWallet.isPending || updateWallet.isPending}>
                {createWallet.isPending || updateWallet.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {editingWallet ? "Lưu thay đổi" : "Tạo ví"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Dialog */}
      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Chỉnh sửa danh mục" : "Thêm danh mục tùy chỉnh"}
            </DialogTitle>
            <DialogDescription>
              Chọn tên, loại thu/chi, biểu tượng và màu sắc đại diện.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={catForm.handleSubmit(submitCategory)} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--muted)] p-1">
              {(
                [
                  { value: "expense", label: "Chi tiêu" },
                  { value: "income", label: "Thu nhập" },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => catForm.setValue("type", option.value)}
                  className={cn(
                    "rounded-lg py-2 text-sm font-medium transition-colors cursor-pointer",
                    watchedCatType === option.value
                      ? "bg-[var(--card)] text-[var(--foreground)] shadow-2xs"
                      : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Tên danh mục</Label>
              <Input
                id="cat-name"
                placeholder="Ví dụ: Cà phê, Thú cưng"
                {...catForm.register("name")}
              />
              {catForm.formState.errors.name ? (
                <p className="text-xs text-[#d9483b] dark:text-rose-400">
                  {catForm.formState.errors.name.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>Biểu tượng</Label>
              <div className="grid grid-cols-8 gap-1.5">
                {CATEGORY_ICON_OPTIONS.map((opt) => {
                  const IconComp = getCategoryIcon(opt.value);
                  const active = watchedCatIcon === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      title={opt.label}
                      onClick={() => catForm.setValue("icon", opt.value)}
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer",
                        active
                          ? "border-[#0f766e] bg-teal-600/10 text-[#0f766e] dark:border-[#14b8a6] dark:bg-teal-400/15 dark:text-[#2dd4bf]"
                          : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]",
                      )}
                    >
                      <IconComp className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Màu sắc</Label>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Chọn màu ${hex}`}
                    onClick={() => catForm.setValue("color", hex)}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 transition-transform cursor-pointer",
                      watchedCatColor.toUpperCase() === hex.toUpperCase()
                        ? "scale-110 border-[var(--foreground)]"
                        : "border-transparent",
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCatDialogOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createCategory.isPending || updateCategory.isPending}>
                {createCategory.isPending || updateCategory.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {editingCategory ? "Lưu thay đổi" : "Tạo danh mục"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Wallet Confirmation */}
      <AlertDialog
        open={Boolean(deleteWalletTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteWalletTarget(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa ví tiền</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc muốn xóa ví{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {deleteWalletTarget?.name}
              </span>
              ? Ví đang có giao dịch sẽ không thể xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteWallet}>Xóa ví</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Category Confirmation */}
      <AlertDialog
        open={Boolean(deleteCatTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteCatTarget(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa danh mục</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc muốn xóa danh mục{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {deleteCatTarget?.name}
              </span>
              ? Danh mục đang có giao dịch hoặc ngân sách sẽ không thể xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteCategory}>Xóa danh mục</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
