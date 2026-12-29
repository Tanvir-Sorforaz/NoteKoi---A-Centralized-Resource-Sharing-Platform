"use client";

import { Plus, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api";
import { useCollegeList } from "@/features/academic/hooks";
import { useAppointSubAdmin, useRevokeRole, useRoles, useTeachers } from "../hooks";
import type { RoleAssignment } from "../types";
import styles from "@/features/academic/components/admin-panel.module.css";

export function PlatformSubAdmins() {
  const colleges = useCollegeList({ status: "all" });
  const roles = useRoles({ role: "SUB_ADMIN" });
  const [dialog, setDialog] = useState<{ collegeId?: string; role?: RoleAssignment; emergency?: boolean } | null>(null);
  const rows = (colleges.data ?? []).map((college) => ({ college, role: roles.data?.find((item) => item.college?.id === college.id) ?? null }));

  return <div className={styles.page}>
    <div className={styles.heading}>
      <PageHeader title="Sub Admins" description="Each college has exactly one Sub Admin. An emergency appointment is logged." />
      <Button type="button" onClick={() => setDialog({})}><Plus aria-hidden="true" /> Appoint Sub Admin</Button>
    </div>
    {colleges.isPending || roles.isPending ? <LoadingState label="Loading Sub Admins…" /> : null}
    {colleges.isError || roles.isError ? <StatePanel variant="error" title="Could not load Sub Admins" description={getErrorMessage(colleges.error ?? roles.error)} action={<Button type="button" variant="outline" onClick={() => { void colleges.refetch(); void roles.refetch(); }}>Retry</Button>} /> : null}
    {!colleges.isPending && rows.length === 0 ? <StatePanel variant="library" title="No colleges found" description="Add a college before appointing a Sub Admin." /> : null}
    {rows.length > 0 ? <>
      <div className={styles.table} role="table" aria-label="Sub Admin assignments">
        <div className={styles.tableHead} role="row" style={{ "--admin-columns": "minmax(0, 1.15fr) minmax(0, 1.15fr) 110px 150px 180px" } as React.CSSProperties}><span role="columnheader">College</span><span role="columnheader">Sub Admin</span><span role="columnheader">Status</span><span role="columnheader">Since</span><span role="columnheader">Actions</span></div>
        {rows.map(({ college, role }) => <SubAdminTableRow key={college.id} college={college} role={role} onAppoint={() => setDialog({ collegeId: college.id })} onReplace={() => setDialog({ collegeId: college.id, role: role ?? undefined, emergency: true })} />)}
      </div>
      <div className={styles.mobileCards}>{rows.map(({ college, role }) => <SubAdminMobileCard key={college.id} college={college} role={role} onAppoint={() => setDialog({ collegeId: college.id })} onReplace={() => setDialog({ collegeId: college.id, role: role ?? undefined, emergency: true })} />)}</div>
    </> : null}
    {dialog ? <SubAdminDialog key={`${dialog.collegeId ?? "new"}-${dialog.role?.id ?? "none"}`} target={dialog} colleges={rows.filter((row) => row.college.isActive)} onClose={() => setDialog(null)} /> : null}
  </div>;
}

function SubAdminTableRow({ college, role, onAppoint, onReplace }: { college: { id: string; name: string; isActive: boolean }; role: RoleAssignment | null; onAppoint: () => void; onReplace: () => void }) {
  const revoke = useRevokeRole();
  const [removeOpen, setRemoveOpen] = useState(false);
  const since = role ? new Date(role.assignedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "No Sub Admin";
  return <div className={styles.tableRow} role="row" style={{ "--admin-columns": "minmax(0, 1.15fr) minmax(0, 1.15fr) 110px 150px 180px" } as React.CSSProperties}>
    <span className={styles.primaryCell} role="cell">{college.name}</span>
    <span role="cell">{role ? <span className={styles.personCell}><span className={styles.avatar}>{role.name.slice(0, 1).toUpperCase()}</span><span>{role.name}<span className={styles.teacherChip}>Teacher</span></span></span> : <span className={styles.muted}>Nobody yet</span>}</span>
    <span role="cell"><StateChip role={role} /></span>
    <span role="cell" className="nk-tabular">{since}</span>
    <span role="cell"><div className={styles.actions}>{role ? <><Button size="sm" variant="outline" onClick={onReplace}>Replace</Button><Button size="sm" variant="outline" className={styles.dangerButton} onClick={() => setRemoveOpen(true)}>Remove</Button></> : <Button size="sm" onClick={onAppoint} disabled={!college.isActive}>Appoint</Button>}</div></span>
    {removeOpen ? <RemovalDialog role={role!} collegeName={college.name} busy={revoke.isPending} onClose={() => setRemoveOpen(false)} onRemove={async (reason) => { await revoke.mutateAsync({ roleId: role!.id, reason }); setRemoveOpen(false); }} /> : null}
  </div>;
}

function SubAdminMobileCard({ college, role, onAppoint, onReplace }: { college: { id: string; name: string; isActive: boolean }; role: RoleAssignment | null; onAppoint: () => void; onReplace: () => void }) {
  const revoke = useRevokeRole();
  const [removeOpen, setRemoveOpen] = useState(false);
  return <article className={styles.mobileCard}>
    <h2>{college.name}</h2>
    {role ? <span className={styles.personCell}><span className={styles.avatar}>{role.name.slice(0, 1).toUpperCase()}</span><span>{role.name}<span className={styles.teacherChip}>Teacher</span></span></span> : <span className={styles.muted}>Nobody yet</span>}
    <StateChip role={role} />
    <p className={`${styles.muted} nk-tabular`}>{role ? `Since ${new Date(role.assignedAt).toLocaleDateString()}` : "No Sub Admin"}</p>
    <div className={styles.actions}>{role ? <><Button size="sm" variant="outline" onClick={onReplace}>Replace</Button><Button size="sm" variant="outline" className={styles.dangerButton} onClick={() => setRemoveOpen(true)}>Remove</Button></> : <Button size="sm" onClick={onAppoint} disabled={!college.isActive}>Appoint</Button>}</div>
    {removeOpen ? <RemovalDialog role={role!} collegeName={college.name} busy={revoke.isPending} onClose={() => setRemoveOpen(false)} onRemove={async (reason) => { await revoke.mutateAsync({ roleId: role!.id, reason }); setRemoveOpen(false); }} /> : null}
  </article>;
}

function StateChip({ role }: { role: RoleAssignment | null }) {
  if (!role) return <span className={styles.dangerChip}>Vacant</span>;
  return <span className={role.appointmentType === "EMERGENCY" ? styles.warningChip : styles.successChip}>{role.appointmentType === "EMERGENCY" ? "Emergency" : "Active"}</span>;
}

function SubAdminDialog({ target, colleges, onClose }: { target: { collegeId?: string; role?: RoleAssignment; emergency?: boolean }; colleges: { college: { id: string; name: string }; role: RoleAssignment | null }[]; onClose: () => void }) {
  const appoint = useAppointSubAdmin();
  const [collegeId, setCollegeId] = useState(target.collegeId ?? "");
  const [query, setQuery] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [emergency, setEmergency] = useState(target.emergency ?? false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const teachers = useTeachers({ collegeId: collegeId || undefined, q: query.trim() || undefined, limit: 50 }, collegeId.length > 0);
  const appointment = colleges.find((item) => item.college.id === collegeId);
  const availableColleges = colleges.filter((item) => !item.role || item.college.id === target.collegeId);
  const busy = appoint.isPending;
  if (typeof document === "undefined") return null;
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!collegeId || !teacherId) { setError("Choose a college and verified teacher."); return; }
    if (target.role && !emergency) { setError("Replacing an active Sub Admin requires an emergency appointment."); return; }
    if (emergency && reason.trim().length < 5) { setError("An emergency appointment needs a reason (at least 5 characters)."); return; }
    setError("");
    try { await appoint.mutateAsync({ collegeId, userId: teacherId, emergency, reason: reason.trim() || undefined }); onClose(); }
    catch (failure) { setError(getErrorMessage(failure)); }
  };
  const candidates = teachers.data?.filter((teacher) => teacher.name.toLowerCase().includes(query.toLowerCase()) || teacher.email.toLowerCase().includes(query.toLowerCase())) ?? [];
  return createPortal(<div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="subadmin-dialog-title">
    <header className={styles.dialogHeader}><h2 id="subadmin-dialog-title">{target.role ? "Replace Sub Admin" : "Appoint Sub Admin"}</h2><Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X /></Button></header>
    <form className={styles.dialogForm} onSubmit={(event) => void submit(event)}>
      <label className={styles.dialogField}>College<Select value={collegeId} onChange={(event) => { setCollegeId(event.target.value); setTeacherId(""); }} disabled={Boolean(target.collegeId)}><option value="">Select a vacant college</option>{availableColleges.map(({ college }) => <option value={college.id} key={college.id}>{college.name}</option>)}</Select></label>
      <label className={styles.dialogField}>Teacher<Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search verified teachers" disabled={!collegeId} /><Select value={teacherId} onChange={(event) => setTeacherId(event.target.value)} disabled={!collegeId || teachers.isPending || candidates.length === 0}><option value="">{!collegeId ? "Choose a college first" : teachers.isPending ? "Loading teachers…" : candidates.length ? "Select a teacher" : "No verified teachers found"}</option>{candidates.map((teacher) => <option key={teacher.userId} value={teacher.userId}>{teacher.name} · {teacher.email}</option>)}</Select></label>
      <label className={styles.checklistRow}><input type="checkbox" checked={emergency} onChange={(event) => setEmergency(event.target.checked)} /><span>Emergency appointment</span></label>
      {emergency ? <label className={styles.dialogField}>Reason<Input autoFocus required value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="Why is this appointment urgent?" /></label> : null}
      {error ? <p className={styles.dialogError} role="alert">{error}</p> : null}
      <div className={styles.dialogActions}><Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy || !collegeId || !teacherId || (emergency && reason.trim().length < 5) || Boolean(target.role && !emergency)}>{busy ? "Saving…" : target.role ? "Replace" : "Appoint"}</Button></div>
      {appointment?.role ? <p className={styles.muted}>Current Sub Admin: {appointment.role.name}</p> : null}
    </form>
  </section></div>, document.body);
}

function RemovalDialog({ role, collegeName, busy, onClose, onRemove }: { role: RoleAssignment; collegeName: string; busy: boolean; onClose: () => void; onRemove: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  if (typeof document === "undefined") return null;
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reason.trim().length < 5) { setError("Enter a reason of at least 5 characters for the audit log."); return; }
    try { await onRemove(reason.trim()); } catch (failure) { setError(getErrorMessage(failure)); }
  };
  return createPortal(<div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><section className={styles.dialog} role="alertdialog" aria-modal="true" aria-labelledby="remove-subadmin-title">
    <header className={styles.dialogHeader}><h2 id="remove-subadmin-title">Remove Sub Admin?</h2><Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X /></Button></header>
    <form className={styles.dialogForm} onSubmit={(event) => void submit(event)}><p>Remove {role.name} from {collegeName}? This college will become vacant.</p><label className={styles.dialogField}>Reason<Input autoFocus value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} /></label>{error ? <p className={styles.dialogError} role="alert">{error}</p> : null}<div className={styles.dialogActions}><Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" variant="destructive" disabled={busy || reason.trim().length < 5}>{busy ? "Removing…" : "Remove"}</Button></div></form>
  </section></div>, document.body);
}