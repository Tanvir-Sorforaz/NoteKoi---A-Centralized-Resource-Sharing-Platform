"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MoreHorizontal, UploadCloud, X } from "lucide-react";
import { useMe } from "@/features/auth/hooks/use-auth";
import { useSemesters, useSemester } from "@/features/academic/semester-hooks";
import type { SemesterCourse } from "@/features/academic/semester-types";
import {
  useCancelDeletionRequest,
  useRequestResourceDeletion,
} from "@/features/governance/hooks";
import { useMyResources, useUpdateResourceMetadata, useUploadResourceVersion } from "../hooks";
import type { ResourceListItem } from "../types";
import { getErrorMessage } from "@/lib/api";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type UploadFilter = "ALL" | "APPROVED" | "IN_REVIEW" | "REJECTED";
type UploadDialog = { kind: "edit" | "version" | "delete" | "request-delete" | "cancel-delete"; resource: ResourceListItem } | null;

const dateLabel = (value: string) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const fileKind = (item: ResourceListItem) => {
  if (item.mimeType?.includes("pdf")) return "PDF";
  if (item.mimeType?.includes("word") || item.mimeType?.includes("document")) return "DOCX";
  if (item.mimeType?.includes("presentation")) return "PPTX";
  if (item.mimeType?.startsWith("image/")) return item.mimeType.includes("png") ? "PNG" : "JPG";
  return item.title.split(".").pop()?.toUpperCase().slice(0, 4) ?? "FILE";
};
const uploadStatus = (item: ResourceListItem): UploadFilter => {
  if (item.latestVersionState === "PENDING" || item.latestVersionState === "IN_REVIEW") return "IN_REVIEW";
  if (item.latestVersionState === "REJECTED") return "REJECTED";
  if (item.state === "PENDING" || item.state === "IN_REVIEW") return "IN_REVIEW";
  if (item.state === "REJECTED") return "REJECTED";
  return "APPROVED";
};
const audienceLabel = (audience: ResourceListItem["audience"]) => {
  if (audience === "PERMITTED") return "Your batch";
  if (audience === "PLATFORM") return "Everyone";
  if (audience === "PRIVATE") return "Only you";
  return "My college";
};

export function MyUploads() {
  const me = useMe();
  const resources = useMyResources();
  const updateMetadata = useUpdateResourceMetadata();
  const uploadVersion = useUploadResourceVersion();
  const deleteRequest = useRequestResourceDeletion();
  const cancelRequest = useCancelDeletionRequest();
  const semesters = useSemesters(false);
  const [filter, setFilter] = useState<UploadFilter>("ALL");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<UploadDialog>(null);
  const [dialogError, setDialogError] = useState("");
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const isCr = me.data?.roles.some((role) => role.role === "CR" || role.role === "CO_CR") ?? false;
  const canDeleteDirect = me.data?.profile?.kind === "teacher" || isCr;
  const rows = (resources.data ?? []).filter((item) => {
    const matchesStatus = filter === "ALL" || uploadStatus(item) === filter;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [item.title, item.course.name, item.category ?? "", item.semester ?? ""]
      .some((value) => value.toLowerCase().includes(term));
    return matchesStatus && matchesSearch;
  });
  const activeSemesterId = dialog?.kind === "edit" ? dialog.resource.semesterId ?? "" : "";
  const [editSemesterId, setEditSemesterId] = useState("");
  const [editSemesterCourseId, setEditSemesterCourseId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTags, setEditTags] = useState("");
  const [didChooseSemester, setDidChooseSemester] = useState(false);
  const selectedSemester = useSemester(editSemesterId);
  const selectedCourse = selectedSemester.data?.courses.find((course) => course.id === editSemesterCourseId);
  const placementChanged = dialog?.kind === "edit" && (
    editSemesterCourseId !== (dialog.resource.semesterCourseId ?? "") || editCategoryId !== (dialog.resource.categoryId ?? "")
  );

  useEffect(() => {
    if (!dialog) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") closeDialog(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [dialog]);

  useEffect(() => {
    if (dialog?.kind !== "edit") return;
    setEditSemesterId(activeSemesterId);
    setEditSemesterCourseId(dialog.resource.semesterCourseId ?? "");
    setEditCategoryId(dialog.resource.uploaderType === "TEACHER" ? "" : dialog.resource.categoryId ?? "");
    setEditTitle(dialog.resource.title);
    setEditDescription(dialog.resource.description ?? "");
    setEditTags(dialog.resource.tags.join(", "));
    setDidChooseSemester(false);
  }, [activeSemesterId, dialog]);

  useEffect(() => {
    if (!didChooseSemester || !selectedSemester.data || editSemesterCourseId) return;
    setEditSemesterCourseId(selectedSemester.data.courses[0]?.id ?? "");
  }, [didChooseSemester, editSemesterCourseId, selectedSemester.data]);

  function closeDialog() {
    setDialog(null);
    setDialogError("");
    setVersionFile(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  const openDialog = (kind: NonNullable<UploadDialog>["kind"], resource: ResourceListItem) => {
    setDialogError("");
    setDialog({ kind, resource });
    if (kind === "edit") void semesters.refetch();
  };

  const submitDialog = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dialog) return;
    setDialogError("");
    try {
      if (dialog.kind === "edit") {
        await updateMetadata.mutateAsync({
          id: dialog.resource.id,
          input: {
            title: editTitle.trim(),
            description: editDescription.trim(),
            tags: editTags,
            resourceType: dialog.resource.resourceType as "NOTES" | "SLIDES" | "ASSIGNMENT" | "QUESTION_BANK" | "BOOK" | "OTHER",
            ...(placementChanged ? { semesterCourseId: editSemesterCourseId || null, categoryId: editCategoryId || null } : {}),
          },
        });
      } else if (dialog.kind === "version") {
        if (!versionFile) {
          setDialogError("Choose a file for the new version.");
          return;
        }
        await uploadVersion.mutateAsync({ id: dialog.resource.id, file: versionFile });
      } else if (dialog.kind === "request-delete") {
        const reason = new FormData(event.currentTarget).get("reason");
        const trimmedReason = typeof reason === "string" ? reason.trim() : "";
        if (trimmedReason.length < 10) {
          setDialogError("Explain the deletion request in at least 10 characters.");
          return;
        }
        await deleteRequest.mutateAsync({ resourceId: dialog.resource.id, reason: trimmedReason });
      } else if (dialog.kind === "delete") {
        await deleteRequest.mutateAsync({ resourceId: dialog.resource.id });
      } else if (dialog.kind === "cancel-delete" && dialog.resource.pendingDeletionRequestId) {
        await cancelRequest.mutateAsync(dialog.resource.pendingDeletionRequestId);
      }
      closeDialog();
    } catch (error) {
      setDialogError(getErrorMessage(error));
    }
  };

  const isSaving = updateMetadata.isPending || uploadVersion.isPending || deleteRequest.isPending || cancelRequest.isPending;

  return (
    <section className="uploads-page">
      <header className="uploads-heading"><h1>My uploads</h1><Link href="/upload" className="uploads-button"><UploadCloud aria-hidden />Upload</Link></header>
      <div className="uploads-toolbar">
        <div className="uploads-tabs" role="tablist" aria-label="Filter uploads">
          {(["ALL", "APPROVED", "IN_REVIEW", "REJECTED"] as const).map((value) => <button key={value} type="button" role="tab" aria-selected={filter === value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{value === "ALL" ? "All" : value === "APPROVED" ? "Approved" : value === "IN_REVIEW" ? "In review" : "Rejected"}</button>)}
        </div>
        <input aria-label="Search my uploads" placeholder="Search my uploads" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      {resources.isPending ? <div className="uploads-state">Loading your uploads…</div> : null}
      {resources.isError ? <div className="uploads-state error" role="alert">{getErrorMessage(resources.error)}<button type="button" onClick={() => void resources.refetch()}>Retry</button></div> : null}
      {!resources.isPending && !resources.isError && resources.data?.length === 0 ? <div className="uploads-empty"><p>You haven't uploaded anything yet.</p><Link href="/upload" className="uploads-button"><UploadCloud aria-hidden />Upload</Link></div> : null}
      {!resources.isPending && !resources.isError && (resources.data?.length ?? 0) > 0 && rows.length === 0 ? <div className="uploads-state">No uploads match this filter.</div> : null}
      {rows.length > 0 ? (
        <>
          <div className="uploads-table">
            <div className="uploads-table-head"><span>FILE</span><span>SEMESTER AND COURSE</span><span>SHARED WITH</span><span>STATUS</span><span>VER.</span><span>ACTIONS</span></div>
            {rows.map((resource) => <UploadRow key={resource.id} resource={resource} canDeleteDirect={Boolean(canDeleteDirect)} onAction={(kind) => openDialog(kind, resource)} />)}
          </div>
          <div className="uploads-mobile-list">{rows.map((resource) => <UploadCard key={resource.id} resource={resource} canDeleteDirect={Boolean(canDeleteDirect)} onAction={(kind) => openDialog(kind, resource)} />)}</div>
        </>
      ) : null}
      {dialog && typeof document !== "undefined" ? createPortal(
        <div className="uploads-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) closeDialog(); }}>
          <section className="uploads-dialog" role="dialog" aria-modal="true" aria-labelledby="uploads-dialog-title">
            <header><h2 id="uploads-dialog-title">{dialog.kind === "edit" ? "Edit details" : dialog.kind === "version" ? "Upload new version" : dialog.kind === "request-delete" ? "Request deletion" : dialog.kind === "cancel-delete" ? "Cancel deletion request" : "Delete file"}</h2><button type="button" aria-label="Close dialog" onClick={closeDialog} disabled={isSaving}><X aria-hidden /></button></header>
            <form onSubmit={submitDialog}>
              {dialog.kind === "edit" ? <>
                <label className="uploads-field">Title<input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} minLength={3} maxLength={200} required /></label>
                <label className="uploads-field">Description<textarea value={editDescription} onChange={(event) => setEditDescription(event.target.value)} maxLength={2000} rows={3} /></label>
                <label className="uploads-field">Tags<input value={editTags} onChange={(event) => setEditTags(event.target.value)} maxLength={320} placeholder="Comma-separated" /></label>
                <label className="uploads-field">Semester<select value={editSemesterId} onChange={(event) => { setEditSemesterId(event.target.value); setEditSemesterCourseId(""); setEditCategoryId(""); setDidChooseSemester(true); }}><option value="">No semester</option>{semesters.data?.map((semester) => <option key={semester.id} value={semester.id}>{semester.name}</option>)}</select></label>
                <label className="uploads-field">Course<select value={editSemesterCourseId} onChange={(event) => { setEditSemesterCourseId(event.target.value); setEditCategoryId(""); }} disabled={!editSemesterId}><option value="">Choose a course</option>{selectedSemester.data?.courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
                {dialog.resource.uploaderType !== "TEACHER" ? <label className="uploads-field">Category<select value={editCategoryId} onChange={(event) => setEditCategoryId(event.target.value)} disabled={!editSemesterCourseId}><option value="">No category</option>{selectedCourse?.categories.filter((category) => !category.isSystem && category.id !== null).map((category) => <option key={category.id} value={category.id!}>{category.name}</option>)}</select></label> : null}
                {placementChanged ? <p className="uploads-warning">Changing course or category sends this file back to your CR for review.</p> : null}
              </> : dialog.kind === "version" ? <label className="uploads-field">Replacement file<input ref={fileInput} type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg" onChange={(event) => setVersionFile(event.target.files?.[0] ?? null)} required /><small>The current approved version stays live until review is complete.</small></label>
                : dialog.kind === "request-delete" ? <><label className="uploads-field">Reason<textarea name="reason" rows={3} minLength={10} maxLength={500} required placeholder="Why should this file be removed?" /></label><p className="uploads-dialog-note">Your CR will review this request.</p></>
                  : <p className="uploads-dialog-copy">{dialog.kind === "cancel-delete" ? "Cancel the pending deletion request for this file?" : "Delete this file? This action cannot be undone."}</p>}
              {dialogError ? <p className="uploads-dialog-error" role="alert">{dialogError}</p> : null}
              <footer><button type="button" className="uploads-secondary-button" onClick={closeDialog} disabled={isSaving}>Cancel</button><button type="submit" className={dialog.kind === "delete" ? "uploads-danger-button" : "uploads-primary-button"} disabled={isSaving}>{isSaving ? "Saving…" : dialog.kind === "edit" ? "Save details" : dialog.kind === "version" ? "Upload version" : dialog.kind === "request-delete" ? "Send request" : dialog.kind === "cancel-delete" ? "Cancel request" : "Delete"}</button></footer>
            </form>
          </section>
        </div>, document.body,
      ) : null}
    </section>
  );
}

function UploadRow({ resource, canDeleteDirect, onAction }: { resource: ResourceListItem; canDeleteDirect: boolean; onAction: (kind: NonNullable<UploadDialog>["kind"]) => void }) {
  const status = uploadStatus(resource);
  const hasDeletionRequest = Boolean(resource.pendingDeletionRequestId);
  const fileType = fileKind(resource);
  return <div className="uploads-table-row">
    <div className="uploads-file-cell"><FileTile type={fileType} /><div><Link href={`/resources/${resource.id}`}><strong>{resource.title}</strong></Link><small>Uploaded {dateLabel(resource.createdAt)}</small></div></div>
    <div className="uploads-placement"><span>{resource.semester ?? "No semester"}, {resource.course.name}</span>{resource.category ? <span className="uploads-category-chip">{resource.category}</span> : null}</div>
    <span><span className={`uploads-share-chip ${resource.audience.toLowerCase()}`}>{audienceLabel(resource.audience)}</span></span>
    <div className="uploads-status"><span className={`uploads-status-chip ${hasDeletionRequest ? "deletion" : status.toLowerCase()}`}>{hasDeletionRequest ? "Deletion requested" : status === "APPROVED" ? "Approved" : status === "REJECTED" ? "Rejected" : "In review"}</span><small className={status === "REJECTED" ? "rejected-detail" : ""}>{hasDeletionRequest ? "Waiting for your CR" : status === "APPROVED" ? "Approved by your CR" : status === "REJECTED" ? `Reason: ${resource.rejectionReason ?? "Not approved"}` : "Waiting for your CR"}</small></div>
    <span className="uploads-version">{resource.versionNo ? `v${resource.versionNo}` : "—"}</span>
    <UploadMenu resource={resource} canDeleteDirect={canDeleteDirect} onAction={onAction} />
  </div>;
}

function UploadCard({ resource, canDeleteDirect, onAction }: { resource: ResourceListItem; canDeleteDirect: boolean; onAction: (kind: NonNullable<UploadDialog>["kind"]) => void }) {
  const status = uploadStatus(resource);
  const hasDeletionRequest = Boolean(resource.pendingDeletionRequestId);
  const fileType = fileKind(resource);
  return <article className="uploads-mobile-card">
    <div className="uploads-mobile-heading"><FileTile type={fileType} /><div><Link href={`/resources/${resource.id}`}><strong>{resource.title}</strong></Link><small>Uploaded {dateLabel(resource.createdAt)}</small></div><UploadMenu resource={resource} canDeleteDirect={canDeleteDirect} onAction={onAction} /></div>
    <div className="uploads-mobile-chips"><span className="uploads-neutral-chip">{resource.semester ?? "No semester"}</span><span className="uploads-course-chip">{resource.course.name}</span>{resource.category ? <span className="uploads-category-chip">{resource.category}</span> : null}<span className={`uploads-share-chip ${resource.audience.toLowerCase()}`}>{audienceLabel(resource.audience)}</span></div>
    <div className="uploads-mobile-status"><span className={`uploads-status-chip ${hasDeletionRequest ? "deletion" : status.toLowerCase()}`}>{hasDeletionRequest ? "Deletion requested" : status === "APPROVED" ? "Approved" : status === "REJECTED" ? "Rejected" : "In review"}</span><small className={status === "REJECTED" ? "rejected-detail" : ""}>{hasDeletionRequest ? "Waiting for your CR" : status === "APPROVED" ? "Approved by your CR" : status === "REJECTED" ? `Reason: ${resource.rejectionReason ?? "Not approved"}` : "Waiting for your CR"}</small></div>
    <div className="uploads-mobile-footer"><span>v{resource.versionNo ?? 1}</span><span className="uploads-neutral-chip">{fileType}</span></div>
  </article>;
}

function FileTile({ type }: { type: string }) {
  return <span className={`uploads-file-tile ${type.toLowerCase()}`}>{type}</span>;
}

function UploadMenu({ resource, canDeleteDirect, onAction }: { resource: ResourceListItem; canDeleteDirect: boolean; onAction: (kind: NonNullable<UploadDialog>["kind"]) => void }) {
  const hasDeletionRequest = Boolean(resource.pendingDeletionRequestId);
  const directDelete = canDeleteDirect || resource.state === "PENDING" || resource.state === "REJECTED";
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><button type="button" className="uploads-more-button" aria-label={`Actions for ${resource.title}`}><MoreHorizontal aria-hidden /></button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {hasDeletionRequest ? <DropdownMenuItem onSelect={() => onAction("cancel-delete")}>Cancel deletion request</DropdownMenuItem> : <>
        <DropdownMenuItem onSelect={() => onAction("edit")}>Edit details</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction("version")}>Upload new version</DropdownMenuItem>
        <DropdownMenuItem className="danger-action" onSelect={() => onAction(directDelete ? "delete" : "request-delete")}>{directDelete ? "Delete" : "Request deletion"}</DropdownMenuItem>
      </>}
    </DropdownMenuContent>
  </DropdownMenu>;
}
