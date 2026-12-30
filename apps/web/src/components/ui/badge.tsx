import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold leading-none whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
        secondary: "border-[var(--control)] bg-[var(--app)] text-[var(--text-2)]",
        outline: "border-[var(--control)] bg-transparent text-[var(--text-2)]",
        planned: "border-dashed border-[var(--dashed)] bg-transparent text-[var(--text-2)]",
        success: "border-transparent bg-[var(--success-tint)] text-[var(--success-c)]",
        warning: "border-transparent bg-[var(--notice)] text-[var(--warning-c)]",
        destructive: "border-transparent bg-[var(--danger-tint)] text-[var(--danger-c)]",
        koi: "border-transparent bg-[var(--alert-tint)] text-[var(--alert)]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant, dot = false, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot ? (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-current"
        />
      ) : null}
      {children}
    </span>
  );
}
