"use client";

import {
  ArrowLeftRight,
  BarChart3,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Moon,
  PiggyBank,
  Plus,
  Settings,
  Sun,
  Wallet,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import * as React from "react";
import { toast } from "sonner";

import { useGetMeApiV1AuthMeGet } from "@/api/generated/endpoints";
import { useQuickAdd } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { clearStoredTokens } from "@/lib/auth-tokens";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/transactions", label: "Giao dịch", icon: ArrowLeftRight },
  { href: "/categories", label: "Danh mục & Ví", icon: FolderKanban },
  { href: "/budgets", label: "Ngân sách", icon: PiggyBank },
  { href: "/reports", label: "Báo cáo", icon: BarChart3 },
  { href: "/settings", label: "Cài đặt", icon: Settings },
] as const;

const emptySubscribe = (): (() => void) => () => {};

export function AppShell({ children }: { children: React.ReactNode }): React.ReactElement {
  const pathname = usePathname();
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { openCreateTransaction } = useQuickAdd();
  const { data: user } = useGetMeApiV1AuthMeGet();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const handleLogout = (): void => {
    clearStoredTokens();
    toast.success("Đã đăng xuất");
    router.replace("/login");
  };

  const toggleTheme = (): void => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const userInitial = user?.full_name?.trim().charAt(0).toUpperCase() || "U";

  return (
    <div className="flex min-h-screen bg-[var(--background)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] md:flex">
        <div className="flex h-16 items-center gap-3 border-b border-[var(--border)] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f766e] text-white shadow-xs dark:bg-[#14b8a6] dark:text-[#042f2e]">
            <Wallet className="h-4 w-4" strokeWidth={2} />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-[var(--foreground)]">
              Ví Thông Minh
            </p>
            <p className="text-[11px] text-[var(--muted-foreground)]">Sổ thu chi cá nhân</p>
          </div>
        </div>

        <div className="p-4">
          <Button
            type="button"
            onClick={openCreateTransaction}
            className="w-full justify-center gap-2 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Thêm giao dịch
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-1" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150",
                  active
                    ? "text-[#0f766e] dark:text-[#2dd4bf]"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId={reducedMotion ? undefined : "sidebar-active-pill"}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-2xs"
                    aria-hidden="true"
                  />
                ) : null}
                <Icon className="relative z-10 h-4 w-4 shrink-0" strokeWidth={active ? 2.2 : 1.75} />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-4">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-600/15 text-sm font-bold text-[#0f766e] dark:bg-teal-400/15 dark:text-[#2dd4bf]">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                {user?.full_name ?? "Người dùng"}
              </p>
              <p className="truncate text-xs text-[var(--muted-foreground)]">
                {user?.email ?? ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={toggleTheme}
              aria-label="Đổi giao diện sáng tối"
            >
              {mounted && resolvedTheme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  Sáng
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  Tối
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              aria-label="Đăng xuất"
              title="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--card)]/90 px-4 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f766e] text-white dark:bg-[#14b8a6] dark:text-[#042f2e]">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-[var(--foreground)]">Ví Thông Minh</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Đổi giao diện"
            >
              {mounted && resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
            <Button type="button" size="sm" onClick={openCreateTransaction}>
              <Plus className="h-4 w-4" />
              Thêm
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 md:p-8 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-6 border-t border-[var(--border)] bg-[var(--card)]/95 px-1 py-1.5 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium transition-colors",
                active
                  ? "text-[#0f766e] dark:text-[#2dd4bf]"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={active ? 2.2 : 1.75} />
              <span className="truncate max-w-[56px]">
                {item.href === "/categories" ? "Danh mục" : item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
