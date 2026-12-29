"use client";

import { Plus, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api";
import { formatDate } from "@/features/users/format";
import { useCreateSession, useDeactivateSession, useDepartmentList, useSessionList, useUpdateSession } from "../hooks";
import type { SessionView } from "../types";
import styles from "./admin-panel.module.css";

export function SessionAdminPanel() {
  const [departmentId, setDepartmentId] = useState("");
  const [status, setStatus] = useState<"active" | "all">("active");
  const [dialog, setDialog] = useState<SessionView | "create" | null>(null);
  const departments = useDepartmentList({ status: "all" });
  const sessions = useSessionList({ departmentId, status }, departmentId.length > 0);
  const create = useCreateSession();
  const update = useUpdateSession();

  return <div className={styles.page}>
    <div className={`${styles.toolbar} ${styles.filterCard}`}>
      <label className={styles.filter}><span>Department <span className={styles.required}>*</span></span><Select aria-label="Filter sessions by department" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}><option value="">Select a department</option>{departments.data?.map((department) => <option value={department.id} key={department.id}>{department.name}</option>)}</Select></label>
      <label className={styles.filter}><span>Status</span><Select aria-label="Filter sessions by status" value={status} onChange={(event) => setStatus(event.target.value === "all" ? "all" : "active")}><option value="active">Active</option><option value="all">All sessions</option></Select></label>
      <div className={styles.toolbarSpacer} />
      <Button type="button" onClick={() => setDialog("create")} disabled={!departmentId}><Plus aria-hidden="true" /> New session</Button>
    </div>
    {!departmentId ? <EmptyState title="Select a department" description="A department is required to view its sessions." /> : null}
    {sessions.isPending && departmentId ? <LoadingState label="Loading sessions…" /> : null}
    {sessions.isError ? <ErrorState title="Could not load sessions" description={getErrorMessage(sessions.error)} onRetry={() => void sessions.refetch()} /> : null}
    {sessions.data?.length === 0 && departmentId ? <EmptyState title="No sessions found" description="Create the first session for this department." /> : null}
    {sessions.data && sessions.data.length > 0 ? <>
      <div className={`${styles.table} ${styles.sessionTable}`} role="table" aria-label="Department sessions">
        <div className={`${styles.tableHead} ${styles.sessionRow}`} role="row"><span role="columnheader">Name</span><span role="columnheader">Start</span><span role="columnheader">End</span><span role="columnheader">Status</span><span role="columnheader">Actions</span></div>
        {sessions.data.map((session, index) => <SessionRow key={session.id} index={index} session={session} onEdit={() => setDialog(session)} />)}
      </div>
      <div className={`${styles.mobileCards} ${styles.sessionCards}`}>{sessions.data.map((session, index) => <SessionCard key={session.id} index={index} session={session} onEdit={() => setDialog(session)} />)}</div>
    </> : null}
    {dialog ? <SessionDialog key={dialog === "create" ? "new" : dialog.id} session={dialog === "create" ? null : dialog} departmentId={departmentId} busy={create.isPending || update.isPending} onClose={() => setDialog(null)} onSave={async (values) => {
      try {
        if (dialog === "create") await create.mutateAsync({ departmentId, name: values.name, ...(values.startDate ? { startDate: values.startDate } : {}), ...(values.endDate ? { endDate: values.endDate } : {}) });
        else await update.mutateAsync({ sessionId: dialog.id, input: values });
        setDialog(null);
      } catch (error) { throw new Error(getErrorMessage(error)); }
    }} /> : null}
  </div>;
}

function SessionRow({ session, index, onEdit }: { session: SessionView; index: number; onEdit: () => void }) {
  const update = useUpdateSession();
  const deactivate = useDeactivateSession();
  const toggle = async () => {
    try {
      if (session.isActive) await deactivate.mutateAsync(session.id);
      else await update.mutateAsync({ sessionId: session.id, input: { isActive: true } });
    } catch { /* The mutation toast reports the API error. */ }
  };
  return <div className={`${styles.tableRow} ${styles.sessionRow} ${styles.rowEnter}`} role="row" style={{ "--row-index": index } as React.CSSProperties}>
    <span className={styles.primaryCell} role="cell">{session.name}</span><span role="cell">{formatDate(session.startDate)}</span><span role="cell">{formatDate(session.endDate)}</span><span role="cell"><span className={session.isActive ? styles.successChip : styles.neutralChip}>{session.isActive ? "Active" : "Inactive"}</span></span><span role="cell"><div className={styles.actions}><Button size="sm" variant="outline" onClick={onEdit}>Rename</Button><Button size="sm" variant="outline" onClick={onEdit}>Edit dates</Button>{session.isActive ? <Button size="sm" variant="outline" className={styles.dangerButton} onClick={() => void toggle()} disabled={deactivate.isPending}>Deactivate</Button> : <Button size="sm" variant="outline" onClick={() => void toggle()} disabled={update.isPending}>Reactivate</Button>}</div></span>
  </div>;
}

function SessionCard({ session, index, onEdit }: { session: SessionView; index: number; onEdit: () => void }) {
  const update = useUpdateSession();
  const deactivate = useDeactivateSession();
  const toggle = async () => {
    try {
      if (session.isActive) await deactivate.mutateAsync(session.id);
      else await update.mutateAsync({ sessionId: session.id, input: { isActive: true } });
    } catch { /* The mutation toast reports the API error. */ }
  };
  return <article className={`${styles.mobileCard} ${styles.rowEnter}`} style={{ "--row-index": index } as React.CSSProperties}><h2>{session.name}</h2><p>{formatDate(session.startDate)} – {formatDate(session.endDate)}</p><span className={session.isActive ? styles.successChip : styles.neutralChip}>{session.isActive ? "Active" : "Inactive"}</span><div className={styles.actions}><Button size="sm" variant="outline" onClick={onEdit}>Rename</Button><Button size="sm" variant="outline" onClick={onEdit}>Edit dates</Button>{session.isActive ? <Button size="sm" variant="outline" className={styles.dangerButton} onClick={() => void toggle()} disabled={deactivate.isPending}>Deactivate</Button> : <Button size="sm" variant="outline" onClick={() => void toggle()} disabled={update.isPending}>Reactivate</Button>}</div></article>;
}

function SessionDialog({ session, departmentId, busy, onClose, onSave }: { session: SessionView | null; departmentId: string; busy: boolean; onClose: () => void; onSave: (values: { name: string; startDate: string | null; endDate: string | null }) => Promise<void> }) {
  const [name, setName] = useState(session?.name ?? "");
  const [startDate, setStartDate] = useState(session?.startDate?.slice(0, 10) ?? "");
  const [endDate, setEndDate] = useState(session?.endDate?.slice(0, 10) ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  if (typeof document === "undefined") return null;
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) { setError("Enter a session name."); return; }
    if (startDate && endDate && startDate > endDate) { setError("End date must be on or after start date."); return; }
    setSaving(true); setError("");
    try { await onSave({ name: name.trim(), startDate: startDate || null, endDate: endDate || null }); }
    catch (failure) { setError(getErrorMessage(failure)); }
    finally { setSaving(false); }
  };
  return createPortal(<div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !busy) onClose(); }}><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="session-dialog-title">
    <header className={styles.dialogHeader}><h2 id="session-dialog-title">{session ? "Edit session" : "New session"}</h2><Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X /></Button></header>
    <form className={styles.dialogForm} onSubmit={(event) => void submit(event)}><p className={styles.muted}>{departmentId ? "Department selected" : ""}</p><label className={styles.dialogField}>Name<Input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. 2022-23" /></label><div className={styles.dateFields}><label className={styles.dialogField}>Start date<Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label className={styles.dialogField}>End date<Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label></div>{error ? <p className={styles.dialogError} role="alert">{error}</p> : null}<div className={styles.dialogActions}><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving || busy || !name.trim()}>{saving ? "Saving…" : "Save"}</Button></div></form>
  </section></div>, document.body);
}