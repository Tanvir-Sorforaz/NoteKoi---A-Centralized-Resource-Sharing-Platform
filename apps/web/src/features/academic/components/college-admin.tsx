"use client";

import { Plus, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api";
import { useCollegeList, useCreateCollege, useUpdateCollege, useDeactivateCollege } from "../hooks";
import type { CollegeView } from "../types";
import styles from "./admin-panel.module.css";

export function CollegeAdmin() {
  const [status, setStatus] = useState<"active" | "all">("active");
  const colleges = useCollegeList({ status });
  const createCollege = useCreateCollege();
  const updateCollege = useUpdateCollege();
  const [dialog, setDialog] = useState<"create" | CollegeView | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<CollegeView | null>(null);

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <PageHeader title="Colleges" />
        <Button type="button" onClick={() => setDialog("create")}><Plus aria-hidden="true" /> New college</Button>
      </div>

      <div className={styles.toolbar}>
        <label className={styles.filter}>
          <span>Status</span>
          <Select aria-label="Filter colleges by status" value={status} onChange={(event) => setStatus(event.target.value === "all" ? "all" : "active")}>
            <option value="active">Active</option>
            <option value="all">All colleges</option>
          </Select>
        </label>
      </div>

      {colleges.isPending ? <LoadingState label="Loading colleges…" /> : null}
      {colleges.isError ? <StatePanel variant="error" title="Could not load colleges" description={getErrorMessage(colleges.error)} action={<Button type="button" variant="outline" onClick={() => void colleges.refetch()}>Retry</Button>} /> : null}
      {colleges.data?.length === 0 ? <StatePanel variant="library" title="No colleges found" description="Create a college to begin structuring departments, sessions, and Sub Admins." action={<Button type="button" onClick={() => setDialog("create")}><Plus aria-hidden="true" /> New college</Button>} /> : null}
      {colleges.data && colleges.data.length > 0 ? (
        <>
          <div className={styles.table} role="table" aria-label="Colleges">
            <div className={styles.tableHead} role="row" style={{ "--admin-columns": "minmax(0, 1fr) 150px 190px" } as React.CSSProperties}>
              <span role="columnheader">Name</span><span role="columnheader">Status</span><span role="columnheader">Actions</span>
            </div>
            {colleges.data.map((college) => <CollegeTableRow key={college.id} college={college} onRename={() => setDialog(college)} onDeactivate={() => setDeactivateTarget(college)} />)}
          </div>
          <div className={styles.mobileCards}>
            {colleges.data.map((college) => <CollegeMobileCard key={college.id} college={college} onRename={() => setDialog(college)} onDeactivate={() => setDeactivateTarget(college)} />)}
          </div>
        </>
      ) : null}

      {dialog ? <CollegeDialog college={dialog === "create" ? null : dialog} busy={createCollege.isPending} onClose={() => setDialog(null)} onSave={async (name) => {
        try {
          if (dialog === "create") await createCollege.mutateAsync({ name });
          else await updateCollege.mutateAsync({ collegeId: dialog.id, input: { name } });
          setDialog(null);
        } catch (error) { throw new Error(getErrorMessage(error)); }
      }} /> : null}
      {deactivateTarget ? <DeactivateDialog college={deactivateTarget} onClose={() => setDeactivateTarget(null)} /> : null}
    </div>
  );
}

function CollegeActions({ college, onRename, onDeactivate }: { college: CollegeView; onRename: () => void; onDeactivate: () => void }) {
  const updateCollege = useUpdateCollege();
  const deactivateCollege = useDeactivateCollege();
  const isBusy = updateCollege.isPending || deactivateCollege.isPending;
  const toggleActive = async () => {
    try {
      if (college.isActive) {
        await deactivateCollege.mutateAsync(college.id);
      } else {
        await updateCollege.mutateAsync({ collegeId: college.id, input: { isActive: true } });
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };
  return <div className={styles.actions}>
    <Button size="sm" variant="outline" onClick={onRename} disabled={isBusy}>Rename</Button>
    {college.isActive ? <Button size="sm" variant="outline" className={styles.dangerButton} onClick={onDeactivate} disabled={isBusy}>Deactivate</Button> : <Button size="sm" variant="outline" onClick={() => void toggleActive()} disabled={isBusy}>Reactivate</Button>}
  </div>;
}

function CollegeTableRow({ college, onRename, onDeactivate }: { college: CollegeView; onRename: () => void; onDeactivate: () => void }) {
  return <div className={styles.tableRow} role="row" style={{ "--admin-columns": "minmax(0, 1fr) 150px 190px" } as React.CSSProperties}>
    <span className={styles.primaryCell} role="cell">{college.name}</span>
    <span role="cell"><span className={college.isActive ? styles.successChip : styles.neutralChip}>{college.isActive ? "Active" : "Inactive"}</span></span>
    <span role="cell"><CollegeActions college={college} onRename={onRename} onDeactivate={onDeactivate} /></span>
  </div>;
}

function CollegeMobileCard({ college, onRename, onDeactivate }: { college: CollegeView; onRename: () => void; onDeactivate: () => void }) {
  return <article className={styles.mobileCard}>
    <h2>{college.name}</h2>
    <span className={college.isActive ? styles.successChip : styles.neutralChip}>{college.isActive ? "Active" : "Inactive"}</span>
    <CollegeActions college={college} onRename={onRename} onDeactivate={onDeactivate} />
  </article>;
}

function CollegeDialog({ college, busy, onClose, onSave }: { college: CollegeView | null; busy: boolean; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(college?.name ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  if (typeof document === "undefined") return null;
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) { setError("Enter a college name."); return; }
    setSaving(true); setError("");
    try { await onSave(name.trim()); } catch (reason) { setError(getErrorMessage(reason)); } finally { setSaving(false); }
  };
  return createPortal(<div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !busy) onClose(); }}>
    <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="college-dialog-title">
      <header className={styles.dialogHeader}><h2 id="college-dialog-title">{college ? "Rename college" : "New college"}</h2><Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X /></Button></header>
      <form className={styles.dialogForm} onSubmit={(event) => void submit(event)}>
        <label className={styles.dialogField}>College name<Input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={160} /></label>
        {error ? <p className={styles.dialogError} role="alert">{error}</p> : null}
        <div className={styles.dialogActions}><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving || busy || !name.trim()}>{saving ? "Saving…" : "Save"}</Button></div>
      </form>
    </section>
  </div>, document.body);
}

function DeactivateDialog({ college, onClose }: { college: CollegeView; onClose: () => void }) {
  const deactivate = useDeactivateCollege();
  const [error, setError] = useState("");
  if (typeof document === "undefined") return null;
  const confirm = async () => {
    setError("");
    try { await deactivate.mutateAsync(college.id); onClose(); }
    catch (reason) { setError(getErrorMessage(reason)); }
  };
  return createPortal(<div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !deactivate.isPending) onClose(); }}>
    <section className={styles.dialog} role="alertdialog" aria-modal="true" aria-labelledby="deactivate-title">
      <header className={styles.dialogHeader}><h2 id="deactivate-title">Deactivate {college.name}?</h2><Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X /></Button></header>
      <div className={styles.dialogForm}><p>Hidden from registration. Existing users keep their data.</p>{error ? <p className={styles.dialogError} role="alert">{error}</p> : null}<div className={styles.dialogActions}><Button type="button" variant="outline" onClick={onClose} disabled={deactivate.isPending}>Cancel</Button><Button type="button" variant="destructive" onClick={() => void confirm()} disabled={deactivate.isPending}>{deactivate.isPending ? "Deactivating…" : "Deactivate"}</Button></div></div>
    </section>
  </div>, document.body);
}

