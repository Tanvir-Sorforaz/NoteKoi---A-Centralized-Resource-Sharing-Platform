"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { BlueShelfEmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
  Panel,
  PanelToolbar,
} from "@/components/ui/panel";
import { apiRequest, getErrorMessage, toQueryString } from "@/lib/api";

interface AuditEntry {
  id: string;
  actorId: string;
  actor: { id: string; name: string; email: string; roles: string[] };
  action: string;
  targetType: string;
  targetId: string;
  justification: string | null;
  createdAt: string;
}

interface AuditPage {
  items: AuditEntry[];
  page: number;
  total: number;
  totalPages: number;
}

export function PlatformAuditLog() {
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const hasFilters = Boolean(actor.trim() || action.trim() || fromDate || toDate);

  const result = useQuery({
    queryKey: ["admin", "audit-logs", { actor, action, fromDate, toDate, page }],
    queryFn: async ({ signal }): Promise<AuditPage> => {
      const response = await apiRequest<AuditEntry[]>(
        `/admin/audit-logs${toQueryString({ actor, action, fromDate, toDate, page, pageSize: 25 })}`,
        { signal },
      );
      return {
        items: response.data,
        page: Number(response.meta.page ?? page),
        total: Number(response.meta.total ?? response.data.length),
        totalPages: Number(response.meta.totalPages ?? 0),
      };
    },
  });

  const updateFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  useEffect(() => {
    const totalPages = result.data?.totalPages ?? 0;
    if (totalPages > 0 && page > totalPages) setPage(totalPages);
  }, [page, result.data?.totalPages]);
  const clearFilters = () => {
    setActor("");
    setAction("");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Audit log"
        description="Traceable record of governance actions, role changes, and overrides."
      />

      <Panel>
        <PanelToolbar className="items-end">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-[var(--text-3)]">Actor</span>
              <Input
                aria-label="Filter by actor"
                value={actor}
                onChange={(event) => updateFilter(setActor)(event.target.value)}
                placeholder="Search actors"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-[var(--text-3)]">Action</span>
              <Input
                aria-label="Filter by action"
                value={action}
                onChange={(event) => updateFilter(setAction)(event.target.value)}
                placeholder="Search actions"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-[var(--text-3)]">From</span>
              <Input
                aria-label="From date"
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) => updateFilter(setFromDate)(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-[var(--text-3)]">To</span>
              <Input
                aria-label="To date"
                type="date"
                min={fromDate || undefined}
                value={toDate}
                onChange={(event) => updateFilter(setToDate)(event.target.value)}
              />
            </label>
          </div>
          {result.data ? (
            <span className="pb-2 text-[13px] font-semibold text-[var(--text-3)] tnum">
              {result.data.total} {result.data.total === 1 ? "entry" : "entries"}
            </span>
          ) : null}
        </PanelToolbar>

        {result.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading audit entries…" />
          </div>
        ) : null}
        {result.isError ? (
          <div className="p-6">
            <StatePanel
              variant="error"
              className="border-0 p-4"
              title="Could not load the audit log"
              description={getErrorMessage(result.error)}
              action={
                <Button type="button" variant="secondary" onClick={() => void result.refetch()}>
                  Retry
                </Button>
              }
            />
          </div>
        ) : null}
        {result.data?.items.length === 0 ? (
          <BlueShelfEmptyState
            title={hasFilters ? "No entries match your filters" : "No audit entries yet"}
            description={
              hasFilters
                ? "Try clearing your actor, action, or date filters."
                : "Governance actions, role changes, and overrides are recorded here."
            }
            action={
              hasFilters ? (
                <Button type="button" variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : null}

        {result.data && result.data.items.length > 0 ? (
          <DataTable aria-label="Audit log">
            <DataTableHead>
              <tr>
                <DataTableHeaderCell>When</DataTableHeaderCell>
                <DataTableHeaderCell>Actor</DataTableHeaderCell>
                <DataTableHeaderCell>Action</DataTableHeaderCell>
                <DataTableHeaderCell>Target</DataTableHeaderCell>
                <DataTableHeaderCell>Justification</DataTableHeaderCell>
              </tr>
            </DataTableHead>
            <DataTableBody>
              {result.data.items.map((entry) => (
                <DataTableRow key={entry.id}>
                  <DataTableCell className="whitespace-nowrap font-mono text-[13px] text-[var(--text-2)] tnum">
                    {new Date(entry.createdAt).toLocaleString()}
                  </DataTableCell>
                  <DataTableCell>
                    <p className="font-semibold text-[var(--ink)]">{entry.actor.name}</p>
                    <span className="mt-0.5 inline-block rounded-full bg-[var(--app)] px-2 py-0.5 text-[12px] font-semibold text-[var(--text-3)]">
                      {(entry.actor.roles[0] ?? "USER").replaceAll("_", " ")}
                    </span>
                  </DataTableCell>
                  <DataTableCell>
                    <Chip tone="neutral">{entry.action.replaceAll("_", " ")}</Chip>
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap font-mono text-[13px] text-[var(--text-2)]">
                    {entry.targetType} ({entry.targetId.slice(0, 8)})
                  </DataTableCell>
                  <DataTableCell className="text-[var(--text-2)]">
                    {entry.justification ?? "—"}
                  </DataTableCell>
                </DataTableRow>
              ))}
            </DataTableBody>
          </DataTable>
        ) : null}
      </Panel>

      {result.data && result.data.totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-3" aria-label="Audit log pages">
          <Button
            type="button"
            size="icon"
            variant="secondary"
            aria-label="Previous page"
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            disabled={page <= 1 || result.isFetching}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <span className="text-[14px] text-[var(--text-3)] tnum">
            Page {result.data.page} of {Math.max(1, result.data.totalPages)}
          </span>
          <Button
            type="button"
            size="icon"
            variant="secondary"
            aria-label="Next page"
            onClick={() => setPage((value) => value + 1)}
            disabled={page >= result.data.totalPages || result.isFetching}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
