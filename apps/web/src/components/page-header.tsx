import type * as React from "react";
import { cn } from "@/lib/utils";

/** Shared Blue Shelf PageHeader: 42px title (30px phone), description, optional illustration or main action. */
export function PageHeader({
  title,
  description,
  actions,
  illustration,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  illustration?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="flex flex-col gap-1.5 min-w-0">
        <h1 className="font-display text-[30px] font-extrabold leading-[1.08] tracking-[-0.02em] text-[var(--ink)] sm:text-[42px]">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-[15px] leading-[1.55] text-[var(--text-2)] sm:text-[16px]">
            {description}
          </p>
        ) : null}
      </div>
      {(actions || illustration) ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {illustration}
          {actions}
        </div>
      ) : null}
    </header>
  );
}
