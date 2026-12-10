import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-tight whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "bg-comas-surface-muted text-comas-ink-soft border border-comas-border",
        good: "bg-comas-good-soft text-comas-good",
        warn: "bg-comas-warn-soft text-comas-warn",
        danger: "bg-comas-danger-soft text-comas-danger",
        solid: "bg-comas-ink text-comas-surface",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
