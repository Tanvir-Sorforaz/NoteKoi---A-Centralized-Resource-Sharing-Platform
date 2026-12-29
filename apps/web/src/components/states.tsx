"use client";

import { AlertCircle, Inbox } from "lucide-react";
import type * as React from "react";
import { Button } from "@/components/ui/button";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="bs-panel flex flex-col gap-3 p-6" aria-busy="true" aria-live="polite" aria-label={label}>
      <div className="bs-skeleton h-7 w-1/3" />
      <div className="bs-skeleton h-[56px] w-full" />
      <div className="bs-skeleton h-[56px] w-full" />
      <div className="bs-skeleton h-[56px] w-5/6" />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-[var(--dashed)] bg-[var(--panel)] p-10 text-center">
      <Inbox className="size-6 text-[var(--text-3)]" aria-hidden="true" />
      <h2 className="font-display text-[20px] font-bold text-[var(--ink)]">{title}</h2>
      {description ? <p className="max-w-sm text-[15px] text-[var(--text-2)]">{description}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-[var(--danger-c)]/30 bg-[var(--danger-tint)] p-8 text-center text-[var(--danger-c)]" role="alert">
      <AlertCircle className="size-6" aria-hidden="true" />
      <h2 className="font-display text-[20px] font-bold">{title}</h2>
      {description ? <p className="max-w-md text-[15px]">{description}</p> : null}
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
