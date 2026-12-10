import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/* Text colors carry `!`: the admin shell styles `:where(.app) button { color: inherit }` outside any
   cascade layer, which beats Tailwind's layered utilities and left dark buttons with invisible labels. */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-medium transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comas-ink disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-comas-ink text-comas-surface! hover:bg-comas-ink/90 shadow-comas-sm",
        secondary:
          "border border-comas-border bg-comas-surface text-comas-ink! hover:bg-comas-surface-hover hover:border-comas-border-strong",
        ghost: "bg-transparent text-comas-ink-soft! hover:bg-comas-surface-hover hover:text-comas-ink!",
        danger: "bg-transparent text-comas-danger! hover:bg-comas-danger-soft",
        pill: "rounded-full border border-comas-ink bg-comas-surface text-comas-ink! font-semibold hover:bg-comas-ink hover:text-comas-surface!",
      },
      size: {
        sm: "h-8 min-h-[32px] rounded-lg px-2.5 text-xs",
        md: "h-9 min-h-[36px] rounded-[10px] px-3.5 text-[13px]",
        lg: "h-11 min-h-[44px] rounded-xl px-4 text-sm",
        icon: "h-9 w-9 min-h-[36px] min-w-[36px] rounded-[10px] p-0",
        pill: "h-9 min-h-[36px] rounded-full px-4 text-[13.5px]",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";
