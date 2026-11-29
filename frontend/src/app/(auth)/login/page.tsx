"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { useLoginApiV1AuthLoginPost } from "@/api/generated/endpoints";
import { ThreeHeroCanvas } from "@/components/three-hero-canvas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getApiErrorMessage } from "@/lib/api-client";
import { getAccessToken, setStoredTokens } from "@/lib/auth-tokens";

const loginSchema = z.object({
  email: z.string().trim().email("Email không đúng định dạng"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage(): React.ReactElement {
  const router = useRouter();
  const loginMutation = useLoginApiV1AuthLoginPost();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  React.useEffect(() => {
    if (getAccessToken()) {
      router.replace("/");
    }
  }, [router]);

  const onSubmit = async (values: LoginFormValues): Promise<void> => {
    try {
      const tokens = await loginMutation.mutateAsync({ data: values });
      setStoredTokens({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
      });
      toast.success("Đăng nhập thành công!");
      router.replace("/");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Đăng nhập thất bại"));
    }
  };

  const fillDemoAccount = (): void => {
    form.setValue("email", "demo@example.com", { shouldValidate: true });
    form.setValue("password", "DemoPass123!", { shouldValidate: true });
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[var(--background)] lg:grid-cols-12">
      {/* Left 3D Obsidian Showcase */}
      <div className="relative hidden overflow-hidden bg-[#0b0c0e] text-[#f4f3ee] lg:col-span-6 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0">
          <ThreeHeroCanvas />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0c0e]/90 via-transparent to-[#0b0c0e]/50"
        />

        <div className="relative z-10 flex items-center gap-3 p-10">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14b8a6] text-[#042f2e] shadow-md">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">Ví Thông Minh</p>
            <p className="text-xs text-white/60">Tài chính cá nhân</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-5 p-10">
          <h2 className="text-3xl leading-tight font-bold tracking-tight">
            Kiểm soát dòng tiền rõ ràng đến từng đồng.
          </h2>
          <p className="text-sm leading-relaxed text-white/70">
            Theo dõi đa ví, phân loại thu chi tự động, cảnh báo vượt ngân sách và xuất báo cáo VNĐ
            chính xác tuyệt đối.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-white/75">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2dd4bf]" />
              Cô lập dữ liệu từng tài khoản
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 backdrop-blur-xs">
              Đơn vị VNĐ nguyên khối
            </span>
          </div>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-6">
        <div className="w-full max-w-md space-y-6">
          <div className="flex flex-col items-center text-center lg:hidden">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0f766e] text-white shadow-md dark:bg-[#14b8a6] dark:text-[#042f2e]">
              <Wallet className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
              Ví Thông Minh
            </h1>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Theo dõi thu chi, ngân sách và dòng tiền cá nhân
            </p>
          </div>

          <Card className="p-2 shadow-md">
            <CardHeader>
              <CardTitle className="text-2xl">Đăng nhập</CardTitle>
              <CardDescription>
                Nhập email và mật khẩu để truy cập sổ chi tiêu của bạn
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="ten@example.com"
                    {...form.register("email")}
                  />
                  {form.formState.errors.email ? (
                    <p className="text-xs text-[#d9483b] dark:text-rose-400">
                      {form.formState.errors.email.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Mật khẩu</Label>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    {...form.register("password")}
                  />
                  {form.formState.errors.password ? (
                    <p className="text-xs text-[#d9483b] dark:text-rose-400">
                      {form.formState.errors.password.message}
                    </p>
                  ) : null}
                </div>

                <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
                  {loginMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Đăng nhập
                </Button>
              </form>

              <div className="rounded-xl border border-teal-600/20 bg-teal-600/8 p-3.5 dark:border-teal-400/20 dark:bg-teal-400/10">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs">
                    <p className="font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                      Tài khoản trải nghiệm
                    </p>
                    <p className="font-money mt-0.5 text-[var(--muted-foreground)]">
                      demo@example.com · DemoPass123!
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={fillDemoAccount}
                    className="shrink-0"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#0f766e] dark:text-[#2dd4bf]" />
                    Điền nhanh
                  </Button>
                </div>
              </div>

              <p className="text-center text-sm text-[var(--muted-foreground)]">
                Chưa có tài khoản?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
                >
                  Đăng ký ngay
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
