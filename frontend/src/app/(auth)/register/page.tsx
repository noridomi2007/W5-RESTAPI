"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ShieldCheck, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  useLoginApiV1AuthLoginPost,
  useRegisterApiV1AuthRegisterPost,
} from "@/api/generated/endpoints";
import { ThreeHeroCanvas } from "@/components/three-hero-canvas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getApiErrorMessage } from "@/lib/api-client";
import { getAccessToken, setStoredTokens } from "@/lib/auth-tokens";

const registerSchema = z
  .object({
    full_name: z.string().trim().min(1, "Vui lòng nhập họ và tên").max(120, "Tối đa 120 ký tự"),
    email: z.string().trim().email("Email không đúng định dạng"),
    password: z
      .string()
      .min(8, "Mật khẩu tối thiểu 8 ký tự")
      .refine((v) => new TextEncoder().encode(v).length <= 72, {
        message: "Mật khẩu tối đa 72 byte",
      }),
    confirm_password: z.string().min(1, "Vui lòng xác nhận mật khẩu"),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["confirm_password"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage(): React.ReactElement {
  const router = useRouter();
  const registerMutation = useRegisterApiV1AuthRegisterPost();
  const loginMutation = useLoginApiV1AuthLoginPost();

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: "",
      email: "",
      password: "",
      confirm_password: "",
    },
  });

  React.useEffect(() => {
    if (getAccessToken()) {
      router.replace("/");
    }
  }, [router]);

  const isSubmitting = registerMutation.isPending || loginMutation.isPending;

  const onSubmit = async (values: RegisterFormValues): Promise<void> => {
    try {
      await registerMutation.mutateAsync({
        data: {
          full_name: values.full_name,
          email: values.email,
          password: values.password,
          currency: "VND",
        },
      });
      const tokens = await loginMutation.mutateAsync({
        data: {
          email: values.email,
          password: values.password,
        },
      });
      setStoredTokens({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
      });
      toast.success("Tạo tài khoản thành công!");
      router.replace("/");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể đăng ký tài khoản"));
    }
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
            Khởi tạo sổ thu chi cá nhân chỉ trong một phút.
          </h2>
          <p className="text-sm leading-relaxed text-white/70">
            Sẵn sàng 11 danh mục chuẩn tiếng Việt, tự động tính số dư từng ví và thiết lập ngân sách
            theo tháng.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-white/75">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2dd4bf]" />
              Bảo mật JWT & Bcrypt
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 backdrop-blur-xs">
              Xuất báo cáo CSV tức thì
            </span>
          </div>
        </div>
      </div>

      {/* Right Register Form */}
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
              Bắt đầu kiểm soát chi tiêu thông minh chỉ trong 1 phút
            </p>
          </div>

          <Card className="p-2 shadow-md">
            <CardHeader>
              <CardTitle className="text-2xl">Tạo tài khoản</CardTitle>
              <CardDescription>
                Điền thông tin cá nhân để khởi tạo sổ thu chi VNĐ
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-name">Họ và tên</Label>
                  <Input
                    id="reg-name"
                    placeholder="Nguyễn Văn An"
                    {...form.register("full_name")}
                  />
                  {form.formState.errors.full_name ? (
                    <p className="text-xs text-[#d9483b] dark:text-rose-400">
                      {form.formState.errors.full_name.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-email">Email</Label>
                  <Input
                    id="reg-email"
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
                  <Label htmlFor="reg-password">Mật khẩu</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Tối thiểu 8 ký tự"
                    {...form.register("password")}
                  />
                  {form.formState.errors.password ? (
                    <p className="text-xs text-[#d9483b] dark:text-rose-400">
                      {form.formState.errors.password.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-confirm">Xác nhận mật khẩu</Label>
                  <Input
                    id="reg-confirm"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                    {...form.register("confirm_password")}
                  />
                  {form.formState.errors.confirm_password ? (
                    <p className="text-xs text-[#d9483b] dark:text-rose-400">
                      {form.formState.errors.confirm_password.message}
                    </p>
                  ) : null}
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Đăng ký tài khoản
                </Button>
              </form>

              <p className="text-center text-sm text-[var(--muted-foreground)]">
                Đã có tài khoản?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
                >
                  Đăng nhập
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
