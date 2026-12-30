import type * as React from "react";
import { cn } from "@/lib/utils";

export interface ChipProps extends React.ComponentProps<"span"> {
  tone?: "neutral" | "success" | "warning" | "danger" | "primary";
  dot?: boolean;
}

const toneClasses: Record<NonNullable<ChipProps["tone"]>, string> = {
  neutral: "border-[var(--control)] bg-[var(--app)] text-[var(--text-2)]",
  success: "border-transparent bg-[var(--success-tint)] text-[var(--success-c)]",
  warning: "border-transparent bg-[var(--notice)] text-[var(--warning-c)]",
  danger: "border-transparent bg-[var(--danger-tint)] text-[var(--danger-c)]",
  primary: "border-transparent bg-[var(--primary-tint)] text-[var(--primary-c)]",
};

/** Pill status/metadata chip. Sentence case, >= 13px text, optional status dot. */
export function Chip({ className, tone = "neutral", dot = false, children, ...props }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex min-h-[28px] items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold leading-none whitespace-nowrap",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

/** Pill tab button used inside PanelToolbars (active = ink fill, white text). */
export function ChipTab({
  active,
  className,
  ...props
}: React.ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={Boolean(active)}
      className={cn(
        "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-[14px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2",
        active
          ? "border-[var(--active-nav-bg)] bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]"
          : "border-[var(--control)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--app)]",
        className,
      )}
      {...props}
    />
  );
}
