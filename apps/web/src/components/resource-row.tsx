import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ResourceRowProps {
  href: string;
  fileType: string;
  title: string;
  meta: string;
  badge?: ReactNode;
  trailing?: ReactNode;
  className?: string;
}

/**
 * Shared compact file row for search results, course browsing, and dashboards.
 * Neutral file-type chip (no per-type rainbow colours), 56px min height, hover on --app.
 */
export function ResourceRow({
  href,
  fileType,
  title,
  meta,
  badge,
  trailing,
  className,
}: ResourceRowProps) {
  return (
    <div
      className={cn(
        "group flex min-h-[56px] items-center gap-3 border-b border-[var(--border-c)] bg-[var(--panel)] px-5 py-2.5 transition-colors duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] last:border-b-0 hover:bg-[var(--app)]",
        className,
      )}
    >
      <span
        className="inline-flex h-7 min-w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-2)]"
        aria-hidden="true"
      >
        {fileType}
      </span>
      <Link
        href={href}
        className="min-w-0 flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--panel)]"
      >
        <p className="truncate text-[15px] font-semibold leading-snug text-[var(--ink)] group-hover:text-[var(--primary-c)]">
          {title}
        </p>
        <p className="mt-0.5 truncate text-[13px] leading-snug text-[var(--text-3)] tnum">{meta}</p>
      </Link>
      {badge ? <div className="shrink-0">{badge}</div> : null}
      {trailing ? <div className="flex shrink-0 items-center gap-1.5">{trailing}</div> : null}
    </div>
  );
}
