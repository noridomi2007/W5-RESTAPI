"use client";

import { useMotionValueEvent, useReducedMotion, useSpring } from "motion/react";
import * as React from "react";

import { formatCurrency } from "@/lib/format";

interface AnimatedNumberProps {
  value: number;
  currency?: string;
  className?: string;
}

export function AnimatedNumber({
  value,
  currency = "VND",
  className,
}: AnimatedNumberProps): React.ReactElement {
  const reducedMotion = useReducedMotion();
  const spring = useSpring(value, { stiffness: 120, damping: 24, mass: 0.8 });
  const [displayValue, setDisplayValue] = React.useState(value);

  React.useEffect(() => {
    if (!reducedMotion) {
      spring.set(value);
    }
  }, [value, reducedMotion, spring]);

  useMotionValueEvent(spring, "change", (latest) => {
    if (!reducedMotion) {
      setDisplayValue(Math.round(latest));
    }
  });

  const shown = reducedMotion ? value : displayValue;
  return <span className={className}>{formatCurrency(shown, currency)}</span>;
}
