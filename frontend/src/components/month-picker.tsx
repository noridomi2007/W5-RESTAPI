"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { formatMonthLabel, shiftMonth } from "@/lib/format";

interface MonthPickerProps {
  month: string;
  onChange: (nextMonth: string) => void;
}

export function MonthPicker({ month, onChange }: MonthPickerProps): React.ReactElement {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--card)] p-1 shadow-2xs">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 rounded-lg"
        aria-label="Tháng trước"
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="min-w-[124px] px-2 text-center text-sm font-semibold text-[var(--foreground)] tabular-nums">
        {formatMonthLabel(month)}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 rounded-lg"
        aria-label="Tháng sau"
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
