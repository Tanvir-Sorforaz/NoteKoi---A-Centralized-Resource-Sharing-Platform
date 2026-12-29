"use client";

import { m } from "motion/react";
import Link from "next/link";
import { getSpinePalette, SPINE_PALETTE } from "@/lib/spine-palette";
import { cn } from "@/lib/utils";

export { getSpinePalette, SPINE_PALETTE };

/** Decorative spine heights matching the approved Dashboard mockup. They do NOT imply counts. */
const SPINE_HEIGHTS = [180, 205, 170, 215, 232, 190, 208, 178] as const;

export interface BookShelfItem {
  number: number;
  label: string;
  href: string;
}

interface BookShelfProps {
  items?: BookShelfItem[];
  className?: string;
  showRail?: boolean;
  activeIndex?: number;
}

/**
 * Eight-spine decorative Book Shelf.
 * Entrance: rise 50px -> 0 with opacity, 600ms, cubic-bezier(.2,0,0,1), 70ms stagger.
 * Zero overshoot. Hover lift is handled in CSS (.bs-book:hover).
 */
export function BookShelf({ items, className, showRail = false, activeIndex }: BookShelfProps) {
  const spines: BookShelfItem[] =
    items && items.length > 0
      ? items.slice(0, 8)
      : Array.from({ length: 8 }, (_, idx) => ({
          number: idx + 1,
          label: `Semester ${idx + 1}`,
          href: "/search",
        }));

  return (
    <div
      className={cn("max-w-full overflow-x-auto pb-1", className)}
      aria-label="Semester shelf"
    >
      <div className="inline-flex flex-col">
        <div className="flex items-end gap-[7px] px-2 pt-5">
          {spines.map((spine, index) => {
            const palette = getSpinePalette(index);
            const height = SPINE_HEIGHTS[index % SPINE_HEIGHTS.length] ?? 190;
            const isHighlighted = activeIndex === index;
            return (
              <m.div
                key={`${spine.number}-${spine.href}`}
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.6,
                  ease: [0.2, 0, 0, 1],
                  delay: index * 0.07,
                }}
              >
                <Link
                  href={spine.href}
                  aria-label={spine.label}
                  className={cn(
                    "bs-book focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2",
                    palette.isInk && "bs-book-ink",
                    isHighlighted && "ring-2 ring-[var(--primary-c)] ring-offset-2 ring-offset-[var(--panel)]",
                  )}
                  style={
                    {
                      "--book-h": `${height}px`,
                      backgroundColor: palette.bg,
                      color: palette.fg,
                    } as React.CSSProperties
                  }
                >
                  <span
                    aria-hidden="true"
                    className="h-[4px] w-[34px] rounded-[2px] bg-current"
                  />
                  <span className="font-display text-[28px] leading-none">
                    {spine.number}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-[14px] w-[34px] rounded-[3px] border-2 border-current"
                  />
                </Link>
              </m.div>
            );
          })}
        </div>
        {showRail ? (
          <div
            aria-hidden="true"
            className="mx-1 h-[6px] rounded-full bg-[var(--ink)]"
          />
        ) : null}
      </div>
    </div>
  );
}
