"use client";

import { createPortal } from "react-dom";
import { Download, ExternalLink, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import type { ResourceAudience } from "@/features/resources/types";
import { AUDIENCE_META } from "@/features/resources/format";
import { useResourceDetail } from "@/features/resources/hooks";
import { getErrorMessage } from "@/lib/api";
import { env } from "@/lib/env";
import {
  useActOnEscalatedResource,
  useActOnReport,
  useDecideEscalation,
  useDismissReport,
  useFetchEscalations,
  useFetchReports,
  useResolveReport,
} from "../hooks";
import type { EscalationQueueItem, ReportQueueItem, ResourceModerationAction } from "../types";

type ReportsTab = "reports" | "escalations" | "done";
type PortalEntry = { kind: "report"; item: ReportQueueItem } | { kind: "escalation"; item: EscalationQueueItem };
type ConfirmAction = { action: "REMOVE" } | { action: "VISIBILITY"; audience: "PRIVATE" | "COLLEGE" | "PLATFORM" };

const dateLabel = (value: string) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const roleLabel = (value: string) => value === "CO_CR" ? "Co-CR" : value === "CR" ? "CR" : value === "TEACHER" ? "Teacher" : value === "STUDENT" ? "Student" : value.replaceAll("_", " ");
const fileLabel = (value: string) => value.replaceAll("_", " ");
const sizeLabel = (value: number | null | undefined) => value == null ? "Size unavailable" : value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(value / 1_000))} KB`;

export function SubAdminReports() {
  const [tab, setTab] = useState<ReportsTab>("reports");
  const [selected, setSelected] = useState<PortalEntry | null>(null);
  const pendingReports = useFetchReports("PENDING", tab === "reports");
  const resolvedReports = useFetchReports("RESOLVED", tab === "done");
  const dismissedReports = useFetchReports("DISMISSED", tab === "done");
  const openEscalations = useFetchEscalations("OPEN", tab === "escalations");
  const resolvedEscalations = useFetchEscalations("RESOLVED", tab === "done");
  const dismissedEscalations = useFetchEscalations("DISMISSED", tab === "done");

  const entries: PortalEntry[] = tab === "reports"
    ? (pendingReports.data ?? []).map((item) => ({ kind: "report", item }))
    : tab === "escalations"
      ? (openEscalations.data ?? []).map((item) => ({ kind: "escalation", item }))
      : [
          ...(resolvedReports.data ?? []).map((item) => ({ kind: "report" as const, item })),
          ...(dismissedReports.data ?? []).map((item) => ({ kind: "report" as const, item })),
          ...(resolvedEscalations.data ?? []).map((item) => ({ kind: "escalation" as const, item })),
          ...(dismissedEscalations.data ?? []).map((item) => ({ kind: "escalation" as const, item })),
        ].sort((a, b) => new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime());

  const activeQueries = tab === "reports" ? [pendingReports] : tab === "escalations" ? [openEscalations] : [resolvedReports, dismissedReports, resolvedEscalations, dismissedEscalations];
  const loading = activeQueries.some((query) => query.isPending);
  const failed = activeQueries.find((query) => query.isError);

  return (
    <section className="portal-page">
      <header className="portal-heading"><h1>Reports</h1></header>
      <div className="portal-tabs" role="tablist" aria-label="Reports status">
        <button type="button" role="tab" aria-selected={tab === "reports"} className={tab === "reports" ? "active" : ""} onClick={() => { setTab("reports"); setSelected(null); }}>Reports</button>
        <button type="button" role="tab" aria-selected={tab === "escalations"} className={tab === "escalations" ? "active" : ""} onClick={() => { setTab("escalations"); setSelected(null); }}>Escalations</button>
        <button type="button" role="tab" aria-selected={tab === "done"} className={tab === "done" ? "active" : ""} onClick={() => { setTab("done"); setSelected(null); }}>Done</button>
      </div>
      {loading ? <div className="portal-state" aria-label="Loading reports"><span className="portal-skeleton" /><span className="portal-skeleton" /></div> : null}
      {failed ? <StatePanel variant="error" title="Could not load reports" description={getErrorMessage(failed.error)} action={<Button type="button" variant="outline" onClick={() => void failed.refetch()}>Retry</Button>} /> : null}
      {!loading && !failed && entries.length === 0 ? <StatePanel variant="queue" title={tab === "reports" ? "No reports to handle" : tab === "escalations" ? "Nothing escalated" : "Nothing completed yet"} description={tab === "reports" ? "Open reports filed within your college scope appear here." : tab === "escalations" ? "CR and Co-CR escalations requiring college admin review appear here." : "Resolved and dismissed decisions are recorded here."} /> : null}
      {!loading && !failed && entries.length > 0 ? <>
        <div className="portal-table report-table">
          <div className="portal-table-head"><span>File</span><span>Uploader</span><span>{tab === "escalations" ? "Escalated by" : "Reported by"}</span><span>Reason</span><span>Date</span><span>Status</span><span>Actions</span></div>
          {entries.map((entry) => <ReportRow key={`${entry.kind}:${entry.item.id}`} entry={entry} onOpen={() => setSelected(entry)} />)}
        </div>
        <div className="report-mobile-list">{entries.map((entry) => <ReportMobileCard key={`${entry.kind}:${entry.item.id}`} entry={entry} onOpen={() => setSelected(entry)} />)}</div>
      </> : null}
      {selected ? <ReportDetailPanel entry={selected} readOnly={tab === "done"} onClose={() => setSelected(null)} /> : null}
    </section>
  );
}

function entryFields(entry: PortalEntry) {
  if (entry.kind === "report") return {
    resourceId: entry.item.resourceId,
    title: entry.item.resource.title,
    resourceType: entry.item.resource.resourceType,
    uploader: entry.item.resource.uploader,
    uploaderRole: entry.item.resource.uploaderType,
    actor: entry.item.reporter,
    reason: entry.item.reason,
    createdAt: entry.item.createdAt,
    status: entry.item.status,
  };
  return {
    resourceId: entry.item.resourceId,
    title: entry.item.resource.title,
    resourceType: entry.item.resource.resourceType,
    uploader: entry.item.resource.uploader,
    uploaderRole: entry.item.resource.uploaderType,
    actor: entry.item.escalatedBy,
    reason: entry.item.reason,
    createdAt: entry.item.createdAt,
    status: entry.item.status,
  };
}

function ReportRow({ entry, onOpen }: { entry: PortalEntry; onOpen: () => void }) {
  const fields = entryFields(entry);
  const isPending = fields.status === "PENDING" || fields.status === "OPEN";
  return <div className="portal-table-row report-row">
    <div className="report-file"><span className="report-file-tile">{fileLabel(fields.resourceType).slice(0, 4).toUpperCase()}</span><span className="report-file-copy"><strong>{fields.title}</strong><span className="portal-chip">{fileLabel(fields.resourceType)}</span></span></div>
    <PersonCell name={fields.uploader.name} role={fields.uploaderRole} />
    <PersonCell name={fields.actor.name} role={fields.actor.role} />
    <span className="report-reason" title={fields.reason}>{fields.reason}</span>
    <time className="report-date" dateTime={fields.createdAt}>{dateLabel(fields.createdAt)}</time>
    <span className={`portal-chip report-status ${isPending ? "portal-warning" : fields.status === "RESOLVED" ? "portal-success" : ""}`}>{fields.status === "OPEN" ? "Pending" : fields.status === "PENDING" ? "Pending" : fields.status}</span>
    <div className="report-open"><Button size="sm" variant="outline" onClick={onOpen}>Open</Button></div>
  </div>;
}

function PersonCell({ name, role }: { name: string; role: string }) {
  return <span className="report-person"><span className="portal-avatar">{name.charAt(0).toUpperCase()}</span><span className="portal-person-copy"><strong>{name}</strong><span className="portal-role-chip">{roleLabel(role)}</span></span></span>;
}

function ReportMobileCard({ entry, onOpen }: { entry: PortalEntry; onOpen: () => void }) {
  const fields = entryFields(entry);
  const isPending = fields.status === "PENDING" || fields.status === "OPEN";
  return <article className="report-mobile-card">
    <div className="report-mobile-file"><span className="report-file-tile">{fileLabel(fields.resourceType).slice(0, 4).toUpperCase()}</span><span><strong>{fields.title}</strong><span className="portal-chip">{fileLabel(fields.resourceType)}</span></span></div>
    <PersonCell name={fields.uploader.name} role={fields.uploaderRole} />
    <PersonCell name={fields.actor.name} role={fields.actor.role} />
    <p className="report-mobile-reason" title={fields.reason}>{fields.reason}</p>
    <div className="report-mobile-footer"><time dateTime={fields.createdAt}>{dateLabel(fields.createdAt)}</time><span className={`portal-chip ${isPending ? "portal-warning" : fields.status === "RESOLVED" ? "portal-success" : ""}`}>{fields.status === "OPEN" || fields.status === "PENDING" ? "Pending" : fields.status}</span><Button size="sm" variant="outline" onClick={onOpen}>Open</Button></div>
  </article>;
}

function ReportDetailPanel({ entry, readOnly, onClose }: { entry: PortalEntry; readOnly: boolean; onClose: () => void }) {
  const fields = entryFields(entry);
  const resource = useResourceDetail(fields.resourceId);
  const resolve = useResolveReport();
  const dismiss = useDismissReport();
  const reportAction = useActOnReport();
  const escalationDecision = useDecideEscalation();
  const escalationAction = useActOnEscalatedResource();
  const [note, setNote] = useState("");
  const [audience, setAudience] = useState<"PRIVATE" | "COLLEGE" | "PLATFORM">("COLLEGE");
  const [confirmation, setConfirmation] = useState<ConfirmAction | null>(null);
  const [error, setError] = useState("");
  const pending = resolve.isPending || dismiss.isPending || reportAction.isPending || escalationDecision.isPending || escalationAction.isPending;
  const isDeletionEscalation = entry.kind === "escalation" && Boolean(entry.item.deletionRequestId);

  const decision = async (action: "RESOLVED" | "DISMISSED" | "APPROVED" | "DENIED") => {
    if (note.trim().length < 5) {
      setError("Add a decision note of at least 5 characters.");
      return;
    }
    setError("");
    try {
      if (entry.kind === "report") {
        if (action === "RESOLVED") await resolve.mutateAsync({ id: entry.item.id, note: note.trim() });
        else await dismiss.mutateAsync({ id: entry.item.id, note: note.trim() });
      } else {
        await escalationDecision.mutateAsync({ id: entry.item.id, decision: action, note: note.trim() });
      }
      onClose();
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  const runResourceAction = async (target: ConfirmAction) => {
    if (note.trim().length < 5) {
      setError("Add a decision note of at least 5 characters.");
      setConfirmation(null);
      return;
    }
    const action: ResourceModerationAction = target.action === "REMOVE"
      ? { action: "REMOVE", note: note.trim() }
      : { action: "VISIBILITY", audience: target.audience, note: note.trim() };
    try {
      if (entry.kind === "report") await reportAction.mutateAsync({ id: entry.item.id, input: action });
      else await escalationAction.mutateAsync({ id: entry.item.id, input: action });
      onClose();
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setConfirmation(null);
    }
  };

  if (typeof document === "undefined") return null;
  const currentAudience = resource.data?.audience ?? (entry.kind === "report" ? entry.item.resource.audience : entry.item.resource.audience);
  const audienceMeta = AUDIENCE_META[currentAudience as ResourceAudience] ?? null;
  const AudienceIcon = audienceMeta?.icon ?? null;
  const downloadHref = `${env.apiBaseUrl}/resources/${encodeURIComponent(fields.resourceId)}/download`;
  const detail = resource.data;
  const confirmText = confirmation?.action === "REMOVE"
    ? "This file will be soft deleted. The decision will be recorded."
    : confirmation?.action === "VISIBILITY" && confirmation.audience !== "PLATFORM"
      ? "Students of other colleges will no longer see this file."
      : "This file will be visible to students across colleges.";

  return createPortal(<>
    <button type="button" aria-label="Close report details" className="report-panel-scrim" onClick={onClose} />
    <aside className="report-detail-panel" role="dialog" aria-modal="true" aria-labelledby="report-panel-title">
      <header className="report-panel-header"><h2 id="report-panel-title">{fields.title}</h2><Button size="icon" variant="ghost" aria-label="Close panel" onClick={onClose}><X /></Button></header>
      <div className="report-panel-body">
        {resource.isPending ? <div className="portal-state"><span className="portal-skeleton" /></div> : null}
        {resource.isError ? <p className="portal-error">{getErrorMessage(resource.error)}</p> : null}
        <dl className="report-detail-grid">
          <div><dt>Course</dt><dd>{detail?.course.name ?? (entry.kind === "report" ? entry.item.resource.course.name : entry.item.resource.course.name)}</dd></div>
          <div><dt>Semester</dt><dd>{detail?.semester ?? "Not assigned"}</dd></div>
          <div><dt>Category</dt><dd>{detail?.category ?? "Not assigned"}</dd></div>
          <div><dt>Audience</dt><dd className="inline-flex items-center gap-1">{AudienceIcon ? <AudienceIcon className="size-3.5" aria-hidden="true" /> : null}{audienceMeta ? audienceMeta.label : currentAudience}</dd></div>
          <div><dt>Size</dt><dd className="nk-tabular">{sizeLabel(detail?.sizeBytes)}</dd></div>
          <div><dt>Uploader</dt><dd>{detail?.uploader.name ?? fields.uploader.name}, {roleLabel(fields.uploaderRole)}</dd></div>
          <div><dt>Date added</dt><dd className="nk-tabular">{dateLabel(detail?.createdAt ?? fields.createdAt)}</dd></div>
        </dl>
        <div className="report-panel-links"><Link href={`/resources/${fields.resourceId}`}><ExternalLink />View</Link><a href={downloadHref}><Download />Download</a></div>
        <section className="report-reason-detail"><h3>{entry.kind === "escalation" ? "Escalation reason" : "Report reason"}</h3><p>{entry.kind === "escalation" && entry.item.report ? `${entry.item.report.reason}\n\nCR note: ${entry.item.reason}` : entry.kind === "escalation" && entry.item.deletionRequest ? `${entry.item.deletionRequest.reason}\n\nCR note: ${entry.item.reason}` : fields.reason}</p></section>
        {!readOnly ? <>
          <label className="report-note-field"><span className="flex items-center justify-between"><span>Decision note</span><span className="text-xs font-normal text-muted-foreground nk-tabular">{note.trim().length} / 500</span></span><textarea rows={4} maxLength={500} value={note} onChange={(event) => { setNote(event.target.value); setError(""); }} placeholder="Required for every decision (at least 5 characters)" className="text-base sm:text-sm" /></label>
          {error ? <p className="portal-error" role="alert">{error}</p> : null}
          {isDeletionEscalation ? <div className="report-panel-actions"><Button className="portal-approve" onClick={() => void decision("APPROVED")} disabled={pending || note.trim().length < 5}>Approve deletion</Button><Button variant="outline" onClick={() => void decision("DENIED")} disabled={pending || note.trim().length < 5}>Keep file</Button></div> : <>
            <label className="report-note-field">Change visibility<select value={audience} onChange={(event) => setAudience(event.target.value as typeof audience)}><option value="PRIVATE">Private</option><option value="COLLEGE">My college</option><option value="PLATFORM">Everyone</option></select></label>
            <div className="report-panel-actions"><Button className="report-danger-button" onClick={() => setConfirmation({ action: "REMOVE" })} disabled={pending || note.trim().length < 5}>Remove file</Button><Button variant="outline" onClick={() => setConfirmation({ action: "VISIBILITY", audience })} disabled={pending || note.trim().length < 5}>Change visibility</Button></div>
            <div className="report-panel-actions"><Button variant="outline" onClick={() => void decision("DISMISSED")} disabled={pending || note.trim().length < 5}>Dismiss report</Button><Button className="portal-approve" onClick={() => void decision("RESOLVED")} disabled={pending || note.trim().length < 5}>Mark resolved</Button></div>
          </>}
        </> : <p className="report-readonly-label">Decision recorded (read only)</p>}
      </div>
    </aside>
    {confirmation ? <div className="portal-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setConfirmation(null); }}><section className="portal-dialog" role="alertdialog" aria-modal="true" aria-labelledby="report-confirm-title"><h2 id="report-confirm-title">{confirmation.action === "REMOVE" ? "Remove this file?" : "Change file visibility?"}</h2><p className="portal-info">{confirmText}</p><div className="portal-dialog-actions"><Button variant="outline" onClick={() => setConfirmation(null)} disabled={pending}>Cancel</Button><Button className={confirmation.action === "REMOVE" ? "report-danger-button" : "portal-approve"} onClick={() => void runResourceAction(confirmation)} disabled={pending}>{pending ? "Saving…" : confirmation.action === "REMOVE" ? "Remove file" : "Confirm change"}</Button></div></section></div> : null}
  </>, document.body);
}