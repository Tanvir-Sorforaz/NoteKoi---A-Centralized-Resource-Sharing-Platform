"use client";

import { m, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Approved Semester 5 empty-state illustration:
 * dashed route (#9BB0E8), amber folder (#FFAE33 / #FFD98A), blue paper plane (#2451E6).
 * Plays ONCE on mount (900ms, cubic-bezier(.2,0,0,1)) then holds at the folder.
 * Under prefers-reduced-motion, renders directly in its final resting state.
 */
export function EmptyPlaneIllustration({ className }: { className?: string }) {
  const prefersReduced = useReducedMotion();

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 170"
      className={cn("w-full max-w-[360px] h-auto", className)}
    >
      <path
        d="M20 120C110 10 190 190 300 85"
        fill="none"
        stroke="var(--dashed)"
        strokeWidth="2"
        strokeDasharray="3 8"
      />
      <rect x="286" y="80" width="60" height="70" rx="8" fill="var(--amber-fill)" />
      <path d="M286 96h24l8-10h28v64h-60z" fill="var(--folder-front)" />
      <m.g
        style={{
          offsetPath: "path('M20 120C110 10 190 190 300 85')",
          offsetRotate: "auto",
        }}
        initial={prefersReduced ? { offsetDistance: "100%", opacity: 1 } : { offsetDistance: "0%", opacity: 0 }}
        animate={{ offsetDistance: "100%", opacity: 1 }}
        transition={
          prefersReduced
            ? { duration: 0 }
            : { duration: 0.9, ease: [0.2, 0, 0, 1] }
        }
      >
        <path d="M-22-16L24 0-22 16-12 0z" fill="var(--primary-c)" />
        <path d="M-12 0H24" stroke="var(--primary-on)" strokeWidth="2" />
      </m.g>
    </svg>
  );
}
