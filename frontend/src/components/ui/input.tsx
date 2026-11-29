import * as React from "react";

import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--card)] px-3.5 py-2 text-sm text-[var(--foreground)] shadow-2xs transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--muted-foreground)]/70 focus-visible:border-[#0f766e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/25 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:border-[#14b8a6] dark:focus-visible:ring-teal-400/25",
        className,
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";
