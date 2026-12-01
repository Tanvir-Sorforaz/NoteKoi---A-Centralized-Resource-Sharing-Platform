"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { apiRequest, getErrorMessage, toQueryString } from "@/lib/api";
import type { UserRoleType } from "@/features/auth/types";
import styles from "@/features/academic/components/admin-panel.module.css";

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
  const [actorId, setActorId] = useState("");
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const result = useQuery({
    queryKey: ["admin", "audit-logs", { actor, action, fromDate, toDate, page }],
    queryFn: async ({ signal }): Promise<AuditPage> => {
      const response = await apiRequest<AuditEntry[]>(`/admin/audit-logs${toQueryString({ actor, action, fromDate, toDate, page, pageSize: 25 })}`, { signal });
      return {
        items: response.data,
        page: Number(response.meta.page ?? page),
        total: Number(response.meta.total ?? response.data.length),
        totalPages: Number(response.meta.totalPages ?? 0),
      };
    },
  });
  const actors = [...new Map((result.data?.items ?? []).map((entry) => [entry.actorId, entry.actor])).entries()];
  const actions = [...new Set((result.data?.items ?? []).map((entry) => entry.action))];
  const updateFilter = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };

  return <div className={styles.page}>
    <PageHeader title="Audit log" />
    <div className={styles.toolbar}>
      <label className={styles.filter}><span>Actor</span><Input aria-label="Filter by actor" value={actor} onChange={(event) => updateFilter(setActor)(event.target.value)} placeholder="Search actors" /></label>
      <label className={styles.filter}><span>Action</span><Input aria-label="Filter by action" value={action} onChange={(event) => updateFilter(setAction)(event.target.value)} placeholder="Search actions" /></label>
      <label className={styles.filter}><span>From</span><Input aria-label="From date" type="date" value={fromDate} max={toDate || undefined} onChange={(event) => updateFilter(setFromDate)(event.target.value)} /></label>
      <label className={styles.filter}><span>To</span><Input aria-label="To date" type="date" min={fromDate || undefined} value={toDate} onChange={(event) => updateFilter(setToDate)(event.target.value)} /></label>
    </div>
    {result.isPending ? <LoadingState label="Loading audit entries…" /> : null}
    {result.isError ? <ErrorState title="Could not load the audit log" description={getErrorMessage(result.error)} onRetry={() => void result.refetch()} /> : null}
    {result.data?.items.length === 0 ? <EmptyState title="No entries match." /> : null}
    {result.data && result.data.items.length > 0 ? <>
      <div className={styles.table} role="table" aria-label="Audit log">
        <div className={styles.tableHead} role="row" style={{ "--admin-columns": "160px minmax(0, 1fr) minmax(0, 1fr) minmax(0, .9fr) minmax(0, 1.3fr)" } as React.CSSProperties}><span role="columnheader">When</span><span role="columnheader">Actor</span><span role="columnheader">Action</span><span role="columnheader">Target</span><span role="columnheader">Justification</span></div>
        {result.data.items.map((entry) => <AuditTableRow entry={entry} key={entry.id} />)}
      </div>
      <div className={styles.mobileCards}>{result.data.items.map((entry) => <AuditMobileCard entry={entry} key={entry.id} />)}</div>
      <div className={styles.pagination}>
        <span>{result.data.total} {result.data.total === 1 ? "entry" : "entries"}</span>
        <div><Button type="button" size="icon" variant="outline" aria-label="Previous page" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || result.isFetching}><ChevronLeft /></Button><span>Page {result.data.page} of {Math.max(1, result.data.totalPages)}</span><Button type="button" size="icon" variant="outline" aria-label="Next page" onClick={() => setPage((value) => value + 1)} disabled={page >= result.data.totalPages || result.isFetching}><ChevronRight /></Button></div>
      </div>
    </> : null}
  </div>;
}

function ActorCell({ entry }: { entry: AuditEntry }) {
  const role = entry.actor.roles[0] ?? "USER";
  return <span className={styles.personCell}><span className={styles.avatar}>{entry.actor.name.slice(0, 1).toUpperCase()}</span><span>{entry.actor.name}<span className={styles.teacherChip}>{role.replaceAll("_", " ") as UserRoleType}</span></span></span>;
}

function AuditTableRow({ entry }: { entry: AuditEntry }) {
  return <div className={styles.tableRow} role="row" style={{ "--admin-columns": "160px minmax(0, 1fr) minmax(0, 1fr) minmax(0, .9fr) minmax(0, 1.3fr)" } as React.CSSProperties}>
    <span role="cell">{new Date(entry.createdAt).toLocaleString()}</span><span role="cell"><ActorCell entry={entry} /></span><span role="cell"><span className={styles.neutralChip}>{entry.action.replaceAll("_", " ")}</span></span><span role="cell">{entry.targetType} · {entry.targetId.slice(0, 8)}</span><span className={styles.justification} role="cell">{entry.justification ?? "—"}</span>
  </div>;
}

function AuditMobileCard({ entry }: { entry: AuditEntry }) {
  return <article className={styles.mobileCard}><div className={styles.auditWhen}>{new Date(entry.createdAt).toLocaleString()}</div><ActorCell entry={entry} /><span className={styles.neutralChip}>{entry.action.replaceAll("_", " ")}</span><p>{entry.targetType} · {entry.targetId}</p>{entry.justification ? <p className={styles.muted}>{entry.justification}</p> : null}</article>;
}