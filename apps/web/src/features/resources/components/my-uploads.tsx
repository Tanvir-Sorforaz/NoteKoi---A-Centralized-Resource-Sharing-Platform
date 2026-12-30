"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MoreHorizontal, Search, UploadCloud, X } from "lucide-react";
import { BlueShelfEmptyState } from "@/components/empty-state";
import { EmptyPlaneIllustration } from "@/components/illustrations/empty-plane";
import { SearchSheetIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Chip, ChipTab } from "@/components/ui/chip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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
import { Select } from "@/components/ui/select";
import { useMe } from "@/features/auth/hooks/use-auth";
import { useSemesters, useSemester } from "@/features/academic/semester-hooks";
import {
  useCancelDeletionRequest,
  useRequestResourceDeletion,
} from "@/features/governance/hooks";
import { getErrorMessage } from "@/lib/api";
import { useMyResources, useUpdateResourceMetadata } from "../hooks";
import { useUploadQueue } from "../upload-queue";
import type { ResourceListItem } from "../types";

type UploadFilter = "ALL" | "APPROVED" | "IN_REVIEW" | "REJECTED";
type UploadDialog = { kind: "edit" | "version" | "delete" | "request-delete" | "cancel-delete"; resource: ResourceListItem } | null;

const dateLabel = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });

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

const statusTone = (status: UploadFilter, hasDeletionRequest: boolean) => {
  if (hasDeletionRequest || status === "IN_REVIEW") return "warning" as const;
  if (status === "REJECTED") return "danger" as const;
  return "success" as const;
};

export function MyUploads() {
  const me = useMe();
  const resources = useMyResources();
  const updateMetadata = useUpdateResourceMetadata();
  const { enqueueVersionUpload } = useUploadQueue();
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

  const allItems = resources.data ?? [];
  const counts: Record<UploadFilter, number> = {
    ALL: allItems.length,
    APPROVED: allItems.filter((item) => uploadStatus(item) === "APPROVED").length,
    IN_REVIEW: allItems.filter((item) => uploadStatus(item) === "IN_REVIEW").length,
    REJECTED: allItems.filter((item) => uploadStatus(item) === "REJECTED").length,
  };

  const rows = allItems.filter((item) => {
    const matchesStatus = filter === "ALL" || uploadStatus(item) === filter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      [item.title, item.course.name, item.category ?? "", item.semester ?? ""].some((value) =>
        value.toLowerCase().includes(term),
      );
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
  const placementChanged =
    dialog?.kind === "edit" &&
    (editSemesterCourseId !== (dialog.resource.semesterCourseId ?? "") ||
      editCategoryId !== (dialog.resource.categoryId ?? ""));

  useEffect(() => {
    if (!dialog) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDialog();
    };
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
            resourceType: dialog.resource.resourceType as
              | "NOTES"
              | "SLIDES"
              | "ASSIGNMENT"
              | "QUESTION_BANK"
              | "BOOK"
              | "OTHER",
            ...(placementChanged
              ? { semesterCourseId: editSemesterCourseId || null, categoryId: editCategoryId || null }
              : {}),
          },
        });
      } else if (dialog.kind === "version") {
        if (!versionFile) {
          setDialogError("Choose a file for the new version.");
          return;
        }
        enqueueVersionUpload(dialog.resource.id, dialog.resource.title, versionFile);
        closeDialog();
        return;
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

  const isSaving =
    updateMetadata.isPending ||
    deleteRequest.isPending ||
    cancelRequest.isPending;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="My uploads"
        description="Track review status, update file details, and upload new versions."
        actions={
          <Button asChild>
            <Link href="/upload">
              <UploadCloud className="size-4" aria-hidden="true" />
              Upload
            </Link>
          </Button>
        }
      />

      <Panel>
        <PanelToolbar>
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter uploads">
            {(["ALL", "APPROVED", "IN_REVIEW", "REJECTED"] as const).map((value) => {
              const label =
                value === "ALL"
                  ? "All"
                  : value === "APPROVED"
                    ? "Approved"
                    : value === "IN_REVIEW"
                      ? "In review"
                      : "Rejected";
              return (
                <ChipTab key={value} active={filter === value} onClick={() => setFilter(value)}>
                  <span>{label}</span>
                  {!resources.isPending ? (
                    <span className="text-[12px] opacity-80 tnum">{counts[value]}</span>
                  ) : null}
                </ChipTab>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--text-3)]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search my uploads"
              placeholder="Search my uploads"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="bs-search-input h-[44px] pl-10"
            />
          </div>
        </PanelToolbar>

        {resources.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading your uploads…" />
          </div>
        ) : null}

        {resources.isError ? (
          <div className="p-6">
            <StatePanel
              variant="error"
              className="border-0 p-4"
              title="Could not load your uploads"
              description={getErrorMessage(resources.error)}
              action={
                <Button type="button" variant="secondary" onClick={() => void resources.refetch()}>
                  Retry
                </Button>
              }
            />
          </div>
        ) : null}

        {!resources.isPending && !resources.isError && allItems.length === 0 ? (
          <BlueShelfEmptyState
            illustration={<EmptyPlaneIllustration />}
            title="You haven't uploaded anything yet."
            description="Share course notes, slides, or past papers with your batch."
            action={
              <Button asChild>
                <Link href="/upload">
                  <UploadCloud className="size-4" aria-hidden="true" />
                  Upload a file
                </Link>
              </Button>
            }
          />
        ) : null}

        {!resources.isPending && !resources.isError && allItems.length > 0 && rows.length === 0 ? (
          <BlueShelfEmptyState
            illustration={<SearchSheetIllustration />}
            title="No uploads match this filter."
            description="Try switching status tabs or clearing your search."
            action={
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setFilter("ALL");
                  setSearch("");
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : null}

        {rows.length > 0 ? (
          <>
            <div className="hidden md:block">
              <DataTable>
                <DataTableHead>
                  <tr>
                    <DataTableHeaderCell>File</DataTableHeaderCell>
                    <DataTableHeaderCell>Semester and course</DataTableHeaderCell>
                    <DataTableHeaderCell>Shared with</DataTableHeaderCell>
                    <DataTableHeaderCell>Status</DataTableHeaderCell>
                    <DataTableHeaderCell>Ver.</DataTableHeaderCell>
                    <DataTableHeaderCell className="text-right">Actions</DataTableHeaderCell>
                  </tr>
                </DataTableHead>
                <DataTableBody>
                  {rows.map((resource) => (
                    <UploadRow
                      key={resource.id}
                      resource={resource}
                      canDeleteDirect={Boolean(canDeleteDirect)}
                      onAction={(kind) => openDialog(kind, resource)}
                    />
                  ))}
                </DataTableBody>
              </DataTable>
            </div>

            <ul className="divide-y divide-[var(--border-c)] md:hidden">
              {rows.map((resource) => (
                <li key={resource.id} className="p-4">
                  <UploadCard
                    resource={resource}
                    canDeleteDirect={Boolean(canDeleteDirect)}
                    onAction={(kind) => openDialog(kind, resource)}
                  />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </Panel>

      {dialog && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-[var(--backdrop)] p-4"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !isSaving) closeDialog();
              }}
            >
              <section
                className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-6 shadow-[var(--shadow-elevated)]"
                role="dialog"
                aria-modal="true"
                aria-labelledby="uploads-dialog-title"
              >
                <header className="mb-4 flex items-center justify-between gap-3">
                  <h2 id="uploads-dialog-title" className="font-display text-[22px] font-bold text-[var(--ink)]">
                    {dialog.kind === "edit"
                      ? "Edit details"
                      : dialog.kind === "version"
                        ? "Upload new version"
                        : dialog.kind === "request-delete"
                          ? "Request deletion"
                          : dialog.kind === "cancel-delete"
                            ? "Cancel deletion request"
                            : "Delete file"}
                  </h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close dialog"
                    onClick={closeDialog}
                    disabled={isSaving}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </Button>
                </header>

                <form className="flex flex-col gap-4" onSubmit={submitDialog}>
                  {dialog.kind === "edit" ? (
                    <>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[13px] font-semibold text-[var(--text-2)]">Title</span>
                        <Input
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                          minLength={3}
                          maxLength={200}
                          required
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[13px] font-semibold text-[var(--text-2)]">Description</span>
                        <textarea
                          value={editDescription}
                          onChange={(event) => setEditDescription(event.target.value)}
                          maxLength={2000}
                          rows={3}
                          className="w-full rounded-[16px] border border-[var(--control)] bg-[var(--app)] px-4 py-3 text-[14px] text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[13px] font-semibold text-[var(--text-2)]">Tags</span>
                        <Input
                          value={editTags}
                          onChange={(event) => setEditTags(event.target.value)}
                          maxLength={320}
                          placeholder="Comma-separated"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[13px] font-semibold text-[var(--text-2)]">Semester</span>
                        <Select
                          value={editSemesterId}
                          onChange={(event) => {
                            setEditSemesterId(event.target.value);
                            setEditSemesterCourseId("");
                            setEditCategoryId("");
                            setDidChooseSemester(true);
                          }}
                        >
                          <option value="">No semester</option>
                          {semesters.data?.map((semester) => (
                            <option key={semester.id} value={semester.id}>
                              {semester.name}
                            </option>
                          ))}
                        </Select>
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[13px] font-semibold text-[var(--text-2)]">Course</span>
                        <Select
                          value={editSemesterCourseId}
                          onChange={(event) => {
                            setEditSemesterCourseId(event.target.value);
                            setEditCategoryId("");
                          }}
                          disabled={!editSemesterId}
                        >
                          <option value="">Choose a course</option>
                          {selectedSemester.data?.courses.map((course) => (
                            <option key={course.id} value={course.id}>
                              {course.name}
                            </option>
                          ))}
                        </Select>
                      </label>
                      {dialog.resource.uploaderType !== "TEACHER" ? (
                        <label className="flex flex-col gap-1.5">
                          <span className="text-[13px] font-semibold text-[var(--text-2)]">Category</span>
                          <Select
                            value={editCategoryId}
                            onChange={(event) => setEditCategoryId(event.target.value)}
                            disabled={!editSemesterCourseId}
                          >
                            <option value="">No category</option>
                            {selectedCourse?.categories
                              .filter((category) => !category.isSystem && category.id !== null)
                              .map((category) => (
                                <option key={category.id} value={category.id!}>
                                  {category.name}
                                </option>
                              ))}
                          </Select>
                        </label>
                      ) : null}
                      {placementChanged ? (
                        <p className="rounded-[12px] bg-[var(--notice)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--warning-c)]">
                          Changing course or category sends this file back to your CR for review.
                        </p>
                      ) : null}
                    </>
                  ) : dialog.kind === "version" ? (
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[13px] font-semibold text-[var(--text-2)]">Replacement file</span>
                      <input
                        ref={fileInput}
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg"
                        onChange={(event) => setVersionFile(event.target.files?.[0] ?? null)}
                        required
                        className="rounded-[16px] border border-dashed border-[var(--control)] bg-[var(--app)] px-4 py-4 text-[14px] text-[var(--ink)] file:mr-3 file:rounded-full file:border-0 file:bg-[var(--primary-c)] file:px-4 file:py-1.5 file:text-[13px] file:font-semibold file:text-[var(--primary-on)]"
                      />
                      <small className="text-[13px] text-[var(--text-3)]">
                        The current approved version stays live until review is complete.
                      </small>
                    </label>
                  ) : dialog.kind === "request-delete" ? (
                    <>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[13px] font-semibold text-[var(--text-2)]">Reason</span>
                        <textarea
                          name="reason"
                          rows={3}
                          minLength={10}
                          maxLength={500}
                          required
                          placeholder="Why should this file be removed?"
                          className="w-full rounded-[16px] border border-[var(--control)] bg-[var(--app)] px-4 py-3 text-[14px] text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                        />
                      </label>
                      <p className="rounded-[12px] bg-[var(--notice)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--warning-c)]">
                        Your CR will review this request.
                      </p>
                    </>
                  ) : (
                    <p className="text-[15px] leading-relaxed text-[var(--text-2)]">
                      {dialog.kind === "cancel-delete"
                        ? "Cancel the pending deletion request for this file?"
                        : "Delete this file? This action cannot be undone."}
                    </p>
                  )}

                  {dialogError ? (
                    <p className="text-[13px] font-semibold text-[var(--danger-c)]" role="alert">
                      {dialogError}
                    </p>
                  ) : null}

                  <footer className="mt-2 flex justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={closeDialog} disabled={isSaving}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant={dialog.kind === "delete" ? "destructive" : "default"}
                      disabled={isSaving}
                    >
                      {isSaving
                        ? "Saving…"
                        : dialog.kind === "edit"
                          ? "Save details"
                          : dialog.kind === "version"
                            ? "Upload version"
                            : dialog.kind === "request-delete"
                              ? "Send request"
                              : dialog.kind === "cancel-delete"
                                ? "Cancel request"
                                : "Delete"}
                    </Button>
                  </footer>
                </form>
              </section>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function UploadRow({
  resource,
  canDeleteDirect,
  onAction,
}: {
  resource: ResourceListItem;
  canDeleteDirect: boolean;
  onAction: (kind: NonNullable<UploadDialog>["kind"]) => void;
}) {
  const status = uploadStatus(resource);
  const hasDeletionRequest = Boolean(resource.pendingDeletionRequestId);
  const fileType = fileKind(resource);
  const statusText = hasDeletionRequest
    ? "Deletion requested"
    : status === "APPROVED"
      ? "Approved"
      : status === "REJECTED"
        ? "Rejected"
        : "In review";
  const statusHint = hasDeletionRequest
    ? "Waiting for your CR"
    : status === "APPROVED"
      ? "Approved by your CR"
      : status === "REJECTED"
        ? `Reason: ${resource.rejectionReason ?? "Not approved"}`
        : "Waiting for your CR";

  return (
    <DataTableRow>
      <DataTableCell>
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-7 min-w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-2)]">
            {fileType}
          </span>
          <div className="min-w-0">
            <Link
              href={`/resources/${resource.id}`}
              className="block truncate text-[14px] font-semibold text-[var(--ink)] hover:text-[var(--primary-c)] hover:underline"
            >
              {resource.title}
            </Link>
            <span className="block text-[13px] text-[var(--text-3)] tnum">
              Uploaded {dateLabel(resource.createdAt)}
            </span>
          </div>
        </div>
      </DataTableCell>

      <DataTableCell>
        <p className="text-[14px] text-[var(--ink)]">
          {resource.semester ?? "No semester"}, {resource.course.name}
        </p>
        {resource.category ? (
          <Chip tone="neutral" className="mt-1 min-h-[24px] px-2.5 text-[12px]">
            {resource.category}
          </Chip>
        ) : null}
      </DataTableCell>

      <DataTableCell>
        <Chip tone={resource.audience === "PLATFORM" ? "success" : "neutral"} dot>
          {audienceLabel(resource.audience)}
        </Chip>
      </DataTableCell>

      <DataTableCell>
        <div className="flex flex-col items-start gap-1">
          <Chip tone={statusTone(status, hasDeletionRequest)} dot>
            {statusText}
          </Chip>
          <span
            className={`text-[13px] ${
              status === "REJECTED" && !hasDeletionRequest
                ? "font-semibold text-[var(--danger-c)]"
                : "text-[var(--text-3)]"
            }`}
          >
            {statusHint}
          </span>
        </div>
      </DataTableCell>

      <DataTableCell className="whitespace-nowrap text-[var(--text-2)] tnum">
        {resource.versionNo ? `v${resource.versionNo}` : "—"}
      </DataTableCell>

      <DataTableCell className="text-right">
        <UploadMenu resource={resource} canDeleteDirect={canDeleteDirect} onAction={onAction} />
      </DataTableCell>
    </DataTableRow>
  );
}

function UploadCard({
  resource,
  canDeleteDirect,
  onAction,
}: {
  resource: ResourceListItem;
  canDeleteDirect: boolean;
  onAction: (kind: NonNullable<UploadDialog>["kind"]) => void;
}) {
  const status = uploadStatus(resource);
  const hasDeletionRequest = Boolean(resource.pendingDeletionRequestId);
  const fileType = fileKind(resource);
  const statusText = hasDeletionRequest
    ? "Deletion requested"
    : status === "APPROVED"
      ? "Approved"
      : status === "REJECTED"
        ? "Rejected"
        : "In review";
  const statusHint = hasDeletionRequest
    ? "Waiting for your CR"
    : status === "APPROVED"
      ? "Approved by your CR"
      : status === "REJECTED"
        ? `Reason: ${resource.rejectionReason ?? "Not approved"}`
        : "Waiting for your CR";

  return (
    <article className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-7 min-w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2 text-[11px] font-semibold uppercase text-[var(--text-2)]">
          {fileType}
        </span>
        <div className="min-w-0 flex-1">
          <Link
            href={`/resources/${resource.id}`}
            className="block font-semibold text-[var(--ink)] hover:text-[var(--primary-c)]"
          >
            {resource.title}
          </Link>
          <p className="mt-0.5 text-[13px] text-[var(--text-3)] tnum">
            Uploaded {dateLabel(resource.createdAt)} · v{resource.versionNo ?? 1}
          </p>
        </div>
        <UploadMenu resource={resource} canDeleteDirect={canDeleteDirect} onAction={onAction} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Chip tone="neutral">{resource.semester ?? "No semester"}</Chip>
        <Chip tone="neutral">{resource.course.name}</Chip>
        {resource.category ? <Chip tone="neutral">{resource.category}</Chip> : null}
        <Chip tone={resource.audience === "PLATFORM" ? "success" : "neutral"} dot>
          {audienceLabel(resource.audience)}
        </Chip>
      </div>

      <div className="flex flex-col items-start gap-1">
        <Chip tone={statusTone(status, hasDeletionRequest)} dot>
          {statusText}
        </Chip>
        <span
          className={`text-[13px] ${
            status === "REJECTED" && !hasDeletionRequest
              ? "font-semibold text-[var(--danger-c)]"
              : "text-[var(--text-3)]"
          }`}
        >
          {statusHint}
        </span>
      </div>
    </article>
  );
}

function UploadMenu({
  resource,
  canDeleteDirect,
  onAction,
}: {
  resource: ResourceListItem;
  canDeleteDirect: boolean;
  onAction: (kind: NonNullable<UploadDialog>["kind"]) => void;
}) {
  const hasDeletionRequest = Boolean(resource.pendingDeletionRequestId);
  const directDelete = canDeleteDirect || resource.state === "PENDING" || resource.state === "REJECTED";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={`Actions for ${resource.title}`}
        >
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {hasDeletionRequest ? (
          <DropdownMenuItem onSelect={() => onAction("cancel-delete")}>
            Cancel deletion request
          </DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuItem onSelect={() => onAction("edit")}>Edit details</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction("version")}>Upload new version</DropdownMenuItem>
            <DropdownMenuItem
              className="danger-action"
              onSelect={() => onAction(directDelete ? "delete" : "request-delete")}
            >
              {directDelete ? "Delete" : "Request deletion"}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
