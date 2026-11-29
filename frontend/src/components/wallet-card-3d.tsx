"use client";

import { Cpu, Pencil, Trash2, Wifi } from "lucide-react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export type WalletCardFinish = "obsidian" | "jade" | "bronze";

const FINISH_CLASSES: Record<WalletCardFinish, string> = {
  obsidian:
    "bg-gradient-to-br from-[#1b1f27] via-[#12151c] to-[#0a0c10] text-[#f4f3ee] border-white/12",
  jade:
    "bg-gradient-to-br from-[#0f766e] via-[#0d5852] to-[#073633] text-white border-teal-300/20",
  bronze:
    "bg-gradient-to-br from-[#4b3b2c] via-[#31261c] to-[#1e1711] text-[#faf5ee] border-amber-200/15",
};

export function pickWalletFinish(index: number, walletName: string): WalletCardFinish {
  const lower = walletName.toLowerCase();
  if (lower.includes("bank") || lower.includes("ngân hàng") || lower.includes("thẻ")) {
    return "obsidian";
  }
  if (lower.includes("momo") || lower.includes("zalo") || lower.includes("ví")) {
    return "jade";
  }
  if (lower.includes("tiền mặt") || lower.includes("cash")) {
    return "bronze";
  }
  const order: WalletCardFinish[] = ["obsidian", "jade", "bronze"];
  return order[index % order.length];
}

interface WalletCard3DProps {
  name: string;
  balance: number;
  initialBalance: number;
  createdAt: string;
  currency?: string;
  finish?: WalletCardFinish;
  onEdit?: () => void;
  onDelete?: () => void;
  className?: string;
}

export function WalletCard3D({
  name,
  balance,
  initialBalance,
  createdAt,
  currency = "VND",
  finish = "obsidian",
  onEdit,
  onDelete,
  className,
}: WalletCard3DProps): React.ReactElement {
  const reducedMotion = useReducedMotion();
  const cardRef = React.useRef<HTMLDivElement | null>(null);

  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useMotionValue(0);

  const springX = useSpring(rotateX, { stiffness: 260, damping: 24 });
  const springY = useSpring(rotateY, { stiffness: 260, damping: 24 });
  const springGlareOpacity = useSpring(glareOpacity, { stiffness: 260, damping: 28 });

  const sheenBackground = useMotionTemplate`radial-gradient(280px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.22), transparent 65%)`;

  const canTilt = (): boolean => {
    if (reducedMotion || typeof window === "undefined") {
      return false;
    }
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!canTilt() || !cardRef.current) {
      return;
    }
    const rect = cardRef.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    rotateY.set((px - 0.5) * 14);
    rotateX.set(-(py - 0.5) * 12);
    glareX.set(px * 100);
    glareY.set(py * 100);
    glareOpacity.set(1);
  };

  const handlePointerLeave = (): void => {
    rotateX.set(0);
    rotateY.set(0);
    glareOpacity.set(0);
  };

  return (
    <div style={{ perspective: 1000 }} className={cn("w-full", className)}>
      <motion.div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX: reducedMotion ? 0 : springX,
          rotateY: reducedMotion ? 0 : springY,
          transformStyle: "preserve-3d",
        }}
        className={cn(
          "relative flex min-h-[192px] flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_18px_38px_-14px_rgba(15,23,42,0.42)] select-none",
          FINISH_CLASSES[finish],
        )}
      >
        {/* Dynamic pointer-tracked specular sheen */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: sheenBackground,
            opacity: reducedMotion ? 0 : springGlareOpacity,
          }}
        />

        {/* Subtle geometric hairline pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-12 h-44 w-44 rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-4 h-28 w-28 rounded-full border border-white/10"
        />

        {/* Card Top Row */}
        <div
          className="relative z-10 flex items-start justify-between gap-2"
          style={{ transform: "translateZ(20px)" }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md border border-white/20 bg-white/10 backdrop-blur-xs">
              <Cpu className="h-4 w-4 text-amber-200/90" strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-tight">{name}</p>
              <p className="text-[11px] text-white/65">Tạo ngày {formatDate(createdAt)}</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {onEdit ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onEdit}
                aria-label={`Sửa ví ${name}`}
                className="h-8 w-8 text-white/75 hover:bg-white/15 hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            {onDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onDelete}
                aria-label={`Xóa ví ${name}`}
                className="h-8 w-8 text-white/75 hover:bg-rose-500/25 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            {!onEdit && !onDelete ? (
              <Wifi className="h-4 w-4 rotate-90 text-white/55" strokeWidth={1.75} />
            ) : null}
          </div>
        </div>

        {/* Card Balance Row */}
        <div className="relative z-10 mt-6" style={{ transform: "translateZ(28px)" }}>
          <p className="text-[11px] font-medium text-white/65">Số dư khả dụng</p>
          <p className="font-money mt-1 whitespace-nowrap text-2xl font-bold tracking-tight">
            {formatCurrency(balance, currency)}
          </p>
          <p className="mt-1.5 text-[11px] text-white/60 tabular-nums">
            Ban đầu: {formatCurrency(initialBalance, currency)}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
