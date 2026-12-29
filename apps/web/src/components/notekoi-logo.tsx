import { cn } from "@/lib/utils";

/**
 * NoteKoi "Blue Shelf" wordmark: "Note" in --ink, "Koi" in --primary.
 * Bricolage Grotesque 800, tight tracking.
 */
export function NoteKoiWordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-display text-[24px] font-extrabold leading-none tracking-[-0.02em] text-[var(--ink)] select-none",
        className,
      )}
    >
      Note<span className="text-[var(--primary-c)]">Koi</span>
    </span>
  );
}

/**
 * Official NoteKoi brand mark — matches apps/web/src/app/icon.svg.
 */
export function NoteKoiLogo({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
    >
      <rect width="80" height="80" rx="18" fill="#000000" />
      <path
        d="M40 12 L68 26 L40 40 L12 26 Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 40 L40 54 L68 40"
        stroke="#A2AAAD"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 54 L40 68 L68 54"
        stroke="#5C6366"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
