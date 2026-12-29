import type * as React from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  illustration?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/** Shared Blue Shelf empty state: flat illustration, one plain sentence, next action. */
export function BlueShelfEmptyState({
  illustration,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className,
      )}
      role="status"
    >
      {illustration ? <div className="mb-1">{illustration}</div> : null}
      <h2 className="font-display text-[22px] font-bold leading-tight text-[var(--ink)]">
        {title}
      </h2>
      {description ? (
        <p className="max-w-md text-[15px] leading-relaxed text-[var(--text-2)]">{description}</p>
      ) : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
