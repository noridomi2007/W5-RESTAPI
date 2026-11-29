import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default:
          "bg-teal-600/10 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300",
        secondary:
          "bg-[var(--muted)] text-[var(--muted-foreground)]",
        warning:
          "bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
        destructive:
          "bg-rose-500/15 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300",
        outline:
          "border border-[var(--border-strong)] text-[var(--foreground)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps): React.ReactElement {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
