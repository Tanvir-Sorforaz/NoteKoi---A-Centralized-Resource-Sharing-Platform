"use client";

import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCollegeDetail } from "@/features/academic/hooks";
import { useMe } from "@/features/auth/hooks/use-auth";
import { getErrorMessage } from "@/lib/api";
import { useApproveTeacher, useAssignTeacherDepartments, useRejectTeacher, useTeacherVerifications } from "../hooks";
import type { TeacherVerificationItem } from "../types";
import { RejectForm } from "./reject-form";

type TeacherTab = "waiting" | "verified";

export function TeacherVerificationQueue() {
  const [tab, setTab] = useState<TeacherTab>("waiting");
  const queue = useTeacherVerifications({ status: tab === "waiting" ? "PENDING_VERIFICATION" : "ACTIVE" });
  const me = useMe();
  const collegeName = me.data?.profile?.kind === "teacher" ? me.data.profile.college.name : "your college";

  return (
    <section className="portal-page">
      <header className="portal-heading"><h1>Teachers</h1></header>
      <div className="portal-tabs" role="tablist" aria-label="Teacher verification status">
        <button type="button" role="tab" aria-selected={tab === "waiting"} className={tab === "waiting" ? "active" : ""} onClick={() => setTab("waiting")}>Waiting for verification</button>
        <button type="button" role="tab" aria-selected={tab === "verified"} className={tab === "verified" ? "active" : ""} onClick={() => setTab("verified")}>Verified</button>
      </div>
      <p className="portal-info">You verify teachers who register for {collegeName}.</p>
      {queue.isPending ? <LoadingState label="Loading teachers…" /> : null}
      {queue.isError ? <ErrorState title="Could not load teachers" description={getErrorMessage(queue.error)} onRetry={() => void queue.refetch()} /> : null}
      {queue.data?.length === 0 ? <EmptyState title={tab === "waiting" ? "No teachers are waiting." : "No verified teachers yet."} /> : null}
      {queue.data && queue.data.length > 0 ? (
        <div className="portal-table teacher-table">
          <div className="portal-table-head"><span>TEACHER</span><span>DEPARTMENTS</span><span>{tab === "waiting" ? "EMAIL" : "STATUS"}</span><span>{tab === "waiting" ? "DECISION" : "ACTIONS"}</span></div>
          {queue.data.map((item) => <TeacherRow key={item.profileId} item={item} waiting={tab === "waiting"} />)}
        </div>
      ) : null}
    </section>
  );
}

function TeacherRow({ item, waiting }: { item: TeacherVerificationItem; waiting: boolean }) {
  const approve = useApproveTeacher();
  const reject = useRejectTeacher();
  const assign = useAssignTeacherDepartments();
  const [rejecting, setRejecting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const emailVerified = Boolean(item.emailVerifiedAt);

  const handleReject = async (reason: string) => {
    try {
      await reject.mutateAsync({ profileId: item.profileId, reason });
      setRejecting(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="portal-table-row teacher-row">
      <div className="portal-person"><span className="portal-avatar teacher-avatar">{item.name.charAt(0).toUpperCase()}</span><span className="portal-person-copy"><strong>{item.name}</strong><span className="portal-role-chip teacher-role-chip">Teacher</span></span></div>
      <div className="teacher-departments">{item.departments.length ? item.departments.map((department) => <span className="portal-chip" key={department.id}>{department.name}</span>) : <span className="portal-muted">No departments</span>}</div>
      <div className="teacher-email-cell">{waiting ? <span className={`portal-chip ${emailVerified ? "portal-success" : "portal-warning"}`}>{emailVerified ? "Email verified" : "Email not verified"}</span> : <span className="portal-chip portal-success">Active</span>}</div>
      <div className="teacher-row-actions">
        {waiting ? <>
          <Button size="sm" className="portal-approve" onClick={() => setDialogOpen(true)}>Approve</Button>
          <Button size="sm" variant="outline" className="portal-reject" onClick={() => setRejecting((open) => !open)}>Reject</Button>
        </> : <DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="outline" className="teacher-more-button" aria-label={`Actions for ${item.name}`}><MoreHorizontal aria-hidden="true" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => setDialogOpen(true)}>Edit departments</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
      </div>
      {rejecting ? <div className="teacher-reject-strip"><p>Why is the registration rejected? The teacher will see this.</p><RejectForm title={`Reason for rejecting ${item.name}`} isPending={reject.isPending} onCancel={() => setRejecting(false)} onSubmit={handleReject} /></div> : null}
      {dialogOpen ? <TeacherDepartmentsDialog item={item} approving={waiting} busy={approve.isPending || assign.isPending} onClose={() => setDialogOpen(false)} onSave={async (departmentIds) => {
        try {
          await assign.mutateAsync({ profileId: item.profileId, departmentIds });
          if (waiting) await approve.mutateAsync(item.profileId);
          setDialogOpen(false);
        } catch (error) {
          toast.error(getErrorMessage(error));
          throw error;
        }
      }} /> : null}
    </div>
  );
}

function TeacherDepartmentsDialog({ item, approving, busy, onClose, onSave }: {
  item: TeacherVerificationItem;
  approving: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (departmentIds: string[]) => Promise<void>;
}) {
  const college = useCollegeDetail(item.college.id);
  const [selected, setSelected] = useState(item.departments.map((department) => department.id));
  const [error, setError] = useState("");
  const eligible = college.data?.departments.filter((department) => department.isActive) ?? [];
  const toggle = (id: string) => setSelected((value) => value.includes(id) ? value.filter((itemId) => itemId !== id) : [...value, id]);

  const save = async () => {
    if (selected.length === 0) {
      setError("Select at least one department.");
      return;
    }
    setError("");
    try {
      await onSave(selected);
    } catch {
      setError("The changes could not be saved. Review the error message and try again.");
    }
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="portal-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="portal-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-departments-title">
        <h2 id="teacher-departments-title">{approving ? `Verify ${item.name}` : `Edit ${item.name}'s departments`}</h2>
        <p className="portal-info">Choose departments adopted by {item.college.name}.</p>
        {college.isPending ? <LoadingState label="Loading departments…" /> : null}
        {college.isError ? <p className="portal-error">{getErrorMessage(college.error)}</p> : null}
        {college.data && eligible.length === 0 ? <p className="portal-muted">No active departments are available.</p> : null}
        <div className="teacher-department-options">{eligible.map((department) => (
          <label key={department.id}><input type="checkbox" checked={selected.includes(department.id)} onChange={() => toggle(department.id)} />{department.name}</label>
        ))}</div>
        {error ? <p className="portal-error" role="alert">{error}</p> : null}
        <div className="portal-dialog-actions"><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button className="portal-approve" onClick={() => void save()} disabled={busy || college.isPending || !college.data || eligible.length === 0}>{busy ? "Saving…" : approving ? "Verify teacher" : "Save departments"}</Button></div>
      </section>
    </div>,
    document.body,
  );
}

