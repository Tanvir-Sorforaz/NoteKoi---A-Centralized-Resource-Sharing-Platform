"use client";

import { Plus, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api";
import { useAdoptCollegeDepartment, useCollegeList, useCreateDepartment, useDeactivateDepartment, useDepartmentDetail, useDepartmentList, useDropCollegeDepartment, useUpdateDepartment } from "../hooks";
import type { DepartmentView } from "../types";
import { SessionAdminPanel } from "./session-admin-panel";
import styles from "./admin-panel.module.css";

export function DepartmentAdmin({ initialTab = "departments" }: { initialTab?: "departments" | "sessions" }) {
  const [tab, setTab] = useState(initialTab);
  const [status, setStatus] = useState<"active" | "all">("all");
  const departments = useDepartmentList({ status });
  const [dialog, setDialog] = useState<"create" | DepartmentView | null>(null);
  const [manageTarget, setManageTarget] = useState<DepartmentView | null>(null);
  const createDepartment = useCreateDepartment();
  const updateDepartment = useUpdateDepartment();

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <PageHeader title="Departments" />
        {tab === "departments" ? <Button type="button" onClick={() => setDialog("create")}><Plus aria-hidden="true" /> New department</Button> : null}
      </div>
      <div className={styles.tabs} role="tablist" aria-label="Department administration">
        <button type="button" role="tab" aria-selected={tab === "departments"} className={tab === "departments" ? styles.activeTab : ""} onClick={() => setTab("departments")}>Departments</button>
        <button type="button" role="tab" aria-selected={tab === "sessions"} className={tab === "sessions" ? styles.activeTab : ""} onClick={() => setTab("sessions")}>Sessions</button>
      </div>

      {tab === "sessions" ? <SessionAdminPanel /> : <>
        <div className={styles.toolbar}>
          <label className={styles.filter}><span>Status</span><Select aria-label="Filter departments by status" value={status} onChange={(event) => setStatus(event.target.value === "active" ? "active" : "all")}><option value="active">Active</option><option value="all">All departments</option></Select></label>
        </div>
        {departments.isPending ? <LoadingState label="Loading departments…" /> : null}
        {departments.isError ? <ErrorState title="Could not load departments" description={getErrorMessage(departments.error)} onRetry={() => void departments.refetch()} /> : null}
        {departments.data?.length === 0 ? <EmptyState title="No departments found" description="Create a global department to get started." /> : null}
        {departments.data && departments.data.length > 0 ? <>
          <div className={styles.table} role="table" aria-label="Departments">
            <div className={styles.tableHead} role="row" style={{ "--admin-columns": "minmax(0, .9fr) minmax(0, 1.8fr) 100px minmax(0, 230px)" } as React.CSSProperties}><span role="columnheader">Department</span><span role="columnheader">Colleges using it</span><span role="columnheader">Status</span><span role="columnheader">Actions</span></div>
            {departments.data.map((department) => <DepartmentRow key={department.id} department={department} onRename={() => setDialog(department)} onManage={() => setManageTarget(department)} />)}
          </div>
          <div className={styles.mobileCards}>{departments.data.map((department) => <DepartmentCard key={department.id} department={department} onRename={() => setDialog(department)} onManage={() => setManageTarget(department)} />)}</div>
        </> : null}
      </>}

      {dialog ? <DepartmentNameDialog department={dialog === "create" ? null : dialog} onClose={() => setDialog(null)} onSave={async (name) => {
        try {
          if (dialog === "create") await createDepartment.mutateAsync({ name });
          else await updateDepartment.mutateAsync({ departmentId: dialog.id, input: { name } });
          setDialog(null);
        } catch (error) { throw new Error(getErrorMessage(error)); }
      }} /> : null}
      {manageTarget ? <ManageCollegesDialog department={manageTarget} onClose={() => setManageTarget(null)} /> : null}
    </div>
  );
}

function DepartmentActions({ department, onRename, onManage }: { department: DepartmentView; onRename: () => void; onManage: () => void }) {
  const update = useUpdateDepartment();
  const deactivate = useDeactivateDepartment();
  const [error, setError] = useState("");
  const toggle = async () => {
    setError("");
    try {
      if (department.isActive) await deactivate.mutateAsync(department.id);
      else await update.mutateAsync({ departmentId: department.id, input: { isActive: true } });
    } catch (reason) { setError(getErrorMessage(reason)); }
  };
  return <div className={styles.actionStack}>
    <Button size="sm" variant="outline" onClick={onRename}>Rename</Button>
    <Button size="sm" variant="outline" onClick={onManage}>Manage colleges</Button>
    {department.isActive ? <Button size="sm" variant="outline" className={styles.dangerButton} onClick={() => void toggle()} disabled={deactivate.isPending}>Deactivate</Button> : <Button size="sm" variant="outline" onClick={() => void toggle()} disabled={update.isPending}>Reactivate</Button>}
    {error ? <span className={styles.inlineError} role="alert">{error}</span> : null}
  </div>;
}

function DepartmentRow({ department, onRename, onManage }: { department: DepartmentView; onRename: () => void; onManage: () => void }) {
  const detail = useDepartmentDetail(department.id);
  return <div className={styles.tableRow} role="row" style={{ "--admin-columns": "minmax(0, .9fr) minmax(0, 1.8fr) 100px minmax(0, 230px)" } as React.CSSProperties}>
    <span className={styles.primaryCell} role="cell">{department.name}</span>
    <span className={styles.chipList} role="cell">{detail.data?.colleges.length ? detail.data.colleges.map((college) => <span className={styles.neutralChip} key={college.id}>{college.name}</span>) : <span className={styles.muted}>None</span>}</span>
    <span role="cell"><span className={department.isActive ? styles.successChip : styles.neutralChip}>{department.isActive ? "Active" : "Inactive"}</span></span>
    <span role="cell"><DepartmentActions department={department} onRename={onRename} onManage={onManage} /></span>
  </div>;
}

function DepartmentCard({ department, onRename, onManage }: { department: DepartmentView; onRename: () => void; onManage: () => void }) {
  const detail = useDepartmentDetail(department.id);
  return <article className={styles.mobileCard}>
    <h2>{department.name}</h2>
    <div className={styles.chipList}>{detail.data?.colleges.length ? detail.data.colleges.map((college) => <span className={styles.neutralChip} key={college.id}>{college.name}</span>) : <span className={styles.muted}>No college uses it</span>}</div>
    <span className={department.isActive ? styles.successChip : styles.neutralChip}>{department.isActive ? "Active" : "Inactive"}</span>
    <DepartmentActions department={department} onRename={onRename} onManage={onManage} />
  </article>;
}

function DepartmentNameDialog({ department, onClose, onSave }: { department: DepartmentView | null; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(department?.name ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (typeof document === "undefined") return null;
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) { setError("Enter a department name."); return; }
    setBusy(true); setError("");
    try { await onSave(name.trim()); } catch (reason) { setError(getErrorMessage(reason)); } finally { setBusy(false); }
  };
  return createPortal(<div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="department-dialog-title">
    <header className={styles.dialogHeader}><h2 id="department-dialog-title">{department ? "Rename department" : "New department"}</h2><Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X /></Button></header>
    <form className={styles.dialogForm} onSubmit={(event) => void submit(event)}><label className={styles.dialogField}>Department name<Input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={120} /></label>{error ? <p className={styles.dialogError} role="alert">{error}</p> : null}<div className={styles.dialogActions}><Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save"}</Button></div></form>
  </section></div>, document.body);
}

function ManageCollegesDialog({ department, onClose }: { department: DepartmentView; onClose: () => void }) {
  const detail = useDepartmentDetail(department.id);
  const colleges = useCollegeList({ status: "all" });
  const adopt = useAdoptCollegeDepartment();
  const drop = useDropCollegeDepartment();
  const [error, setError] = useState("");
  if (typeof document === "undefined") return null;
  const adopted = new Set(detail.data?.colleges.map((college) => college.id) ?? []);
  const toggleCollege = async (collegeId: string, checked: boolean) => {
    setError("");
    try {
      if (checked) await adopt.mutateAsync({ collegeId, departmentId: department.id });
      else await drop.mutateAsync({ collegeId, departmentId: department.id });
    } catch (reason) { setError(getErrorMessage(reason)); }
  };
  const busy = adopt.isPending || drop.isPending;
  return createPortal(<div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="manage-colleges-title">
    <header className={styles.dialogHeader}><h2 id="manage-colleges-title">Manage colleges</h2><Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X /></Button></header>
    <div className={styles.dialogForm}><p className="text-sm text-muted-foreground">Choose which colleges offer {department.name}.</p>{detail.isPending || colleges.isPending ? <LoadingState label="Loading colleges…" /> : null}{detail.isError || colleges.isError ? <p className={styles.dialogError} role="alert">Could not load college adoptions.</p> : null}<div className={styles.collegeChecklist}>{colleges.data?.map((college) => <label className={styles.checklistRow} key={college.id}><input type="checkbox" checked={adopted.has(college.id)} disabled={busy || detail.isPending} onChange={(event) => void toggleCollege(college.id, event.target.checked)} /><span>{college.name}</span>{college.isActive ? null : <span className={styles.neutralChip}>Inactive</span>}</label>)}</div>{error ? <p className={styles.dialogError} role="alert">{error}</p> : null}<div className={styles.dialogActions}><Button type="button" variant="outline" onClick={onClose}>Done</Button></div></div>
  </section></div>, document.body);
}