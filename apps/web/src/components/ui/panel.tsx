import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Shared Blue Shelf Panel: white 20px-radius surface with 1px line border.
 * Toolbar sits directly inside and joined to its list or table.
 */
export function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] text-[var(--ink)]",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Joined toolbar header inside a Panel (tabs, search, filters, item count).
 */
export function PanelToolbar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-c)] px-5 py-3.5",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Horizontal-scrolling table wrapper designed to live inside a Panel.
 * Never causes the page itself to scroll sideways on 390px or 768px screens.
 */
export function DataTable({ className, children, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="w-full overflow-x-auto">
      <table
        className={cn("w-full min-w-[640px] border-collapse text-left text-[15px]", className)}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

export function DataTableHead({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      className={cn("border-b border-[var(--border-c)] bg-[var(--app)]/60", className)}
      {...props}
    />
  );
}

export function DataTableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      className={cn("divide-y divide-[var(--border-c)]", className)}
      {...props}
    />
  );
}

export function DataTableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      className={cn("min-h-[60px] transition-colors hover:bg-[var(--app)]/50", className)}
      {...props}
    />
  );
}

/** Sentence-case 13px subtle header cell (no all-caps labels). */
export function DataTableHeaderCell({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn(
        "px-5 py-3 text-[13px] font-semibold leading-tight text-[var(--text-3)] whitespace-nowrap",
        className,
      )}
      {...props}
    />
  );
}

export function DataTableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      className={cn("px-5 py-3.5 align-middle text-[14px] text-[var(--ink)]", className)}
      {...props}
    />
  );
}
