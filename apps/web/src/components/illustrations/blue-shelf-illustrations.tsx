"use client";

import { cn } from "@/lib/utils";

/**
 * Flat SVG illustrations in the Blue Shelf palette (folders, sheets, notebooks, magnifiers).
 * Pure geometric shapes, no stock art, no emoji, zero looping animation.
 */
export function SearchSheetIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 120" fill="none" aria-hidden="true" className={cn("h-auto w-[180px]", className)}>
      <rect x="44" y="16" width="76" height="90" rx="12" fill="var(--panel)" stroke="var(--control)" strokeWidth="2" />
      <rect x="58" y="34" width="44" height="6" rx="3" fill="var(--border-c)" />
      <rect x="58" y="48" width="48" height="6" rx="3" fill="var(--border-c)" />
      <rect x="58" y="62" width="32" height="6" rx="3" fill="var(--border-c)" />
      <circle cx="116" cy="70" r="22" fill="var(--app)" stroke="var(--primary-c)" strokeWidth="3.5" />
      <line x1="132" y1="86" x2="148" y2="102" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="110" cy="64" r="5" fill="var(--sky-fill)" opacity="0.65" />
    </svg>
  );
}

export function NotebookIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 96" fill="none" aria-hidden="true" className={cn("h-auto w-[108px]", className)}>
      <rect x="26" y="10" width="68" height="76" rx="10" fill="var(--primary-c)" />
      <rect x="34" y="10" width="6" height="76" fill="var(--ink)" opacity="0.2" />
      <rect x="48" y="26" width="34" height="18" rx="4" fill="var(--panel)" />
      <rect x="54" y="33" width="22" height="4" rx="2" fill="var(--primary-c)" />
      <rect x="20" y="22" width="12" height="6" rx="3" fill="var(--amber-fill)" />
      <rect x="20" y="44" width="12" height="6" rx="3" fill="var(--mint-fill)" />
      <rect x="20" y="66" width="12" height="6" rx="3" fill="var(--sky-fill)" />
    </svg>
  );
}

export function QueueClearIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" fill="none" aria-hidden="true" className={cn("h-auto w-[160px]", className)}>
      <rect x="26" y="56" width="108" height="36" rx="10" fill="var(--amber-fill)" />
      <path d="M26 68h30l8-10h32l8 10h30v14a10 10 0 0 1-10 10H36a10 10 0 0 1-10-10V68Z" fill="var(--folder-front)" />
      <circle cx="80" cy="40" r="22" fill="var(--success-tint)" stroke="var(--success-c)" strokeWidth="2.5" />
      <path d="M70 40l7 7 14-15" stroke="var(--success-c)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
