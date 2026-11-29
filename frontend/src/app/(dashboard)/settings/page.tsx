"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, LogOut, Monitor, Moon, Sun, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  useGetMeApiV1AuthMeGet,
  useUpdateMeApiV1AuthMePatch,
} from "@/api/generated/endpoints";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { clearStoredTokens } from "@/lib/auth-tokens";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Vui lòng nhập họ và tên").max(120, "Tối đa 120 ký tự"),
  currency: z.enum(["VND", "USD", "EUR", "JPY"]),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const CURRENCY_OPTIONS = [
  { value: "VND", label: "VND — Việt Nam Đồng (₫)" },
  { value: "USD", label: "USD — Đô la Mỹ" },
  { value: "EUR", label: "EUR — Euro" },
  { value: "JPY", label: "JPY — Yên Nhật" },
] as const;

const THEME_OPTIONS = [
  { value: "light", label: "Giao diện sáng", icon: Sun },
  { value: "dark", label: "Giao diện tối", icon: Moon },
  { value: "system", label: "Theo hệ thống", icon: Monitor },
] as const;

const emptySubscribe = (): (() => void) => () => {};

export default function SettingsPage(): React.ReactElement {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const meQuery = useGetMeApiV1AuthMeGet();
  const updateMe = useUpdateMeApiV1AuthMePatch();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: "",
      currency: "VND",
    },
  });

  const watchedCurrency = useWatch({ control: form.control, name: "currency" });

  React.useEffect(() => {
    if (meQuery.data) {
      const normalizedCurrency = (["VND", "USD", "EUR", "JPY"].includes(meQuery.data.currency)
        ? meQuery.data.currency
        : "VND") as ProfileFormValues["currency"];
      form.reset({
        full_name: meQuery.data.full_name,
        currency: normalizedCurrency,
      });
    }
  }, [meQuery.data, form]);

  React.useEffect(() => {
    if (meQuery.isError) {
      toast.error(getApiErrorMessage(meQuery.error, "Không thể tải thông tin tài khoản"));
    }
  }, [meQuery.isError, meQuery.error]);

  const onSubmit = async (values: ProfileFormValues): Promise<void> => {
    try {
      await updateMe.mutateAsync({
        data: {
          full_name: values.full_name,
          currency: values.currency,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/v1/auth/me"] });
      toast.success("Đã lưu thay đổi hồ sơ");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật hồ sơ"));
    }
  };

  const handleLogout = (): void => {
    clearStoredTokens();
    queryClient.clear();
    toast.success("Đã đăng xuất khỏi tài khoản");
    router.replace("/login");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Cài đặt</h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Tùy chỉnh thông tin cá nhân, đơn vị tiền tệ và chế độ hiển thị
        </p>
      </div>

      {/* Profile & Currency */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-[#0f766e] dark:text-[#2dd4bf]" />
            Hồ sơ & Tiền tệ
          </CardTitle>
          <CardDescription>
            Cập nhật tên hiển thị và đơn vị tiền tệ mặc định trên toàn bộ ứng dụng
          </CardDescription>
        </CardHeader>
        <CardContent>
          {meQuery.isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-40" />
            </div>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="settings-email">Email</Label>
                  <Input id="settings-email" value={meQuery.data?.email ?? ""} disabled />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="settings-created">Ngày tham gia</Label>
                  <Input
                    id="settings-created"
                    value={meQuery.data ? formatDate(meQuery.data.created_at) : ""}
                    disabled
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="settings-name">Họ và tên</Label>
                  <Input id="settings-name" {...form.register("full_name")} />
                  {form.formState.errors.full_name ? (
                    <p className="text-xs text-[#d9483b] dark:text-rose-400">
                      {form.formState.errors.full_name.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label>Đơn vị tiền tệ</Label>
                  <Select
                    value={watchedCurrency}
                    onValueChange={(value) =>
                      form.setValue("currency", value as ProfileFormValues["currency"], {
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger aria-label="Chọn đơn vị tiền tệ">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="pt-2">
                <Button type="submit" disabled={updateMe.isPending}>
                  {updateMe.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Lưu thay đổi
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle>Chế độ hiển thị</CardTitle>
          <CardDescription>Chọn giao diện sáng, tối hoặc đồng bộ theo hệ điều hành</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = mounted && theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTheme(opt.value)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-4 text-left text-sm font-medium transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer",
                    active
                      ? "border-[#0f766e] bg-teal-600/10 text-[#0f766e] shadow-2xs dark:border-[#14b8a6] dark:bg-teal-400/15 dark:text-[#2dd4bf]"
                      : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)]",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Account Session */}
      <Card>
        <CardHeader>
          <CardTitle>Phiên đăng nhập</CardTitle>
          <CardDescription>Đăng xuất khỏi thiết bị hiện tại</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="destructive" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
