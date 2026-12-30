import { cn } from "@/lib/utils";

/**
 * Neutral non-interactive course identifier chip (code + subtle dot).
 * Intentionally NOT a button so it never reads as an action.
 */
export function CourseTag({
  code,
  name,
  className,
}: {
  code: string;
  name?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-2)]",
        className,
      )}
      title={name ? `${code} — ${name}` : code}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-[var(--pond)]" aria-hidden="true" />
      <span className="tnum">{code}</span>
      {name ? <span className="truncate max-w-[180px] text-[var(--text-3)]">{name}</span> : null}
    </span>
  );
}
