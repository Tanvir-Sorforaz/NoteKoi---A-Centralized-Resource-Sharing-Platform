"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PaginationBarProps {
  page: number;
  totalPages: number;
  total?: number;
  pageSize?: number;
  pageSizeOptions?: readonly number[];
  isFetching?: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  ariaLabel?: string;
  className?: string;
}

export function PaginationBar({
  page,
  totalPages,
  total,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  isFetching = false,
  onPageChange,
  onPageSizeChange,
  ariaLabel = "Pagination",
  className,
}: PaginationBarProps) {
  const showPages = totalPages > 1;
  const showMeta = typeof total === "number" && typeof pageSize === "number" && total > 0;
  if (!showPages && !showMeta && !onPageSizeChange) return null;

  const pageNumbers = showPages
    ? Array.from({ length: totalPages }, (_, i) => i + 1)
        .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
        .reduce<Array<number | "ellipsis">>((acc, p, idx, arr) => {
          const prev = arr[idx - 1];
          if (prev !== undefined && p - prev > 1) acc.push("ellipsis");
          acc.push(p);
          return acc;
        }, [])
    : [];

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 pt-2",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[var(--text-3)]">
        {showMeta ? (
          <span className="tnum" aria-live="polite">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
          </span>
        ) : null}
        {onPageSizeChange && typeof pageSize === "number" ? (
          <label className="inline-flex items-center gap-1.5 text-[12.5px]">
            <span>Per page</span>
            <select
              aria-label="Items per page"
              value={pageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
              className="h-7 rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2.5 text-[12.5px] font-semibold text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {showPages ? (
        <nav className="flex flex-wrap items-center gap-1.5" aria-label={ariaLabel}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1 || isFetching}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Previous
          </Button>
          {pageNumbers.map((item, idx) =>
            item === "ellipsis" ? (
              <span key={`e-${idx}`} className="px-1 text-[var(--text-3)]" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === page ? "page" : undefined}
                disabled={isFetching}
                onClick={() => onPageChange(item)}
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-full text-[13.5px] font-semibold tnum transition-[transform,colors] duration-[120ms] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]",
                  item === page
                    ? "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]"
                    : "border border-[var(--border-c)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--app)]",
                )}
              >
                {item}
              </button>
            ),
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page >= totalPages || isFetching}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          >
            Next
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
