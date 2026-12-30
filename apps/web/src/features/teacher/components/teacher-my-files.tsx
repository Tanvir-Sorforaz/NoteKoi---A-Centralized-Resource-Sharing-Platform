"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import { MoreHorizontal, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useMe } from "@/features/auth/hooks/use-auth";
import { StatePanel } from "@/components/state-panel";
import { useAddTeacherCourse, useCatalogEntries, useFixedSemesters, useRemoveTeacherCourse, useSessionList, useTeacherCourses } from "@/features/academic/hooks";
import type { TeacherCourseView } from "@/features/academic/types";
import { useMyResources, useResourceDetail, useShareResources, useUpdateResourceMetadata, useUploadResource, useUploadResourceVersion } from "@/features/resources/hooks";
import { deleteTeacherResource, fetchResourceDetail } from "@/features/resources/api";
import type { ResourceListItem, ResourceType } from "@/features/resources/types";
import { getErrorMessage } from "@/lib/api";
import { ManageBatchesDialog, TeacherResourceAudienceDialog } from "./teacher-published";

function fileType(resource: ResourceListItem) {
  const mime = resource.mimeType?.toLowerCase() ?? "";
  if (mime.includes("pdf")) return "PDF";
  if (mime.includes("presentation")) return "PPTX";
  if (mime.includes("word") || mime.includes("document")) return "DOCX";
  return resource.title.split(".").pop()?.toUpperCase().slice(0, 4) ?? "FILE";
}

function audience(resource: ResourceListItem) {
  if (resource.audience === "PLATFORM") return { label: "Everyone", tone: "bg-[hsl(var(--success-soft))] text-[hsl(var(--success))]" };
  if (resource.audience === "PERMITTED") return { label: "Shared", tone: "bg-primary/10 text-primary" };
  return { label: "Private", tone: "bg-muted text-foreground" };
}

export function TeacherMyFiles() {
  const me = useMe();
  const semesters = useFixedSemesters(Boolean(me.data));
  const resources = useMyResources();
  const upload = useUploadResource();
  const addTeacherCourse = useAddTeacherCourse();
  const removeTeacherCourse = useRemoveTeacherCourse();
  const [activeCourseId, setActiveCourseId] = useState("");
  const [search, setSearch] = useState("");
  const [audienceFilter, setAudienceFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [batchDialog, setBatchDialog] = useState<{ resourceIds: string[]; departmentId: string } | null>(null);
  const [manageBatchesResourceId, setManageBatchesResourceId] = useState("");
  const [audienceDialog, setAudienceDialog] = useState<{ resources: ResourceListItem[]; action: "private" | "everyone" } | null>(null);
  const [courseDialog, setCourseDialog] = useState(false);
  const [removeCourseTarget, setRemoveCourseTarget] = useState<TeacherCourseView | null>(null);
  const [dialogSemesterId, setDialogSemesterId] = useState("");
  const [dialogDepartmentId, setDialogDepartmentId] = useState("");
  const [dialogCourseId, setDialogCourseId] = useState("");
  const [courseError, setCourseError] = useState("");
  const [removeCourseError, setRemoveCourseError] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const profileId = me.data?.profile?.kind === "teacher" ? me.data.profile.id : "";
  const teacherCourses = useTeacherCourses(Boolean(profileId));
  const courses = teacherCourses.data ?? [];
  const activeCourse = courses.find((entry) => entry.id === activeCourseId) ?? courses[0];
  const teacherDepartments = me.data?.profile?.kind === "teacher" ? me.data.profile.departments : [];
  const catalogCourses = useCatalogEntries(dialogSemesterId, dialogDepartmentId);
  const availableCatalogCourses = (catalogCourses.data ?? []).filter((entry) => !courses.some((course) => course.id === entry.id));
  const selectedCatalogCourse = availableCatalogCourses.find((entry) => entry.id === dialogCourseId);
  const courseResources = (resources.data ?? []).filter((resource) => resource.semesterCourseId === activeCourse?.id);
  const term = search.trim().toLowerCase();
  const rows = courseResources.filter((resource) =>
    (!term || [resource.title, ...resource.tags].some((value) => value.toLowerCase().includes(term))) &&
    (audienceFilter === "ALL" || resource.audience === audienceFilter),
  );
  const pendingVerification = me.data?.profile?.kind === "teacher" && me.data.profile.verificationStatus !== "ACTIVE";

  useEffect(() => {
    const clearSelectionOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedIds([]);
        setSelectMode(false);
      }
    };
    window.addEventListener("keydown", clearSelectionOnEscape);
    return () => window.removeEventListener("keydown", clearSelectionOnEscape);
  }, []);

  const toggleSelected = (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const submitUpload = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeCourse || !uploadFile) return;
    setUploadError("");
    try {
      await upload.mutateAsync({
        input: {
          title: uploadTitle.trim(), description: "", tags: uploadTags, resourceType: "OTHER",
          courseId: activeCourse.courseId, semesterCourseId: activeCourse.id,
          categoryId: "", audience: "PRIVATE",
        },
        file: uploadFile,
      });
      setUploadOpen(false);
      setUploadTitle("");
      setUploadTags("");
      setUploadFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch (error) {
      setUploadError(getErrorMessage(error));
    }
  };
  const openAddCourse = () => {
    setCourseError("");
    setDialogSemesterId("");
    setDialogDepartmentId("");
    setDialogCourseId("");
    setCourseDialog(true);
  };
  const saveCourseDialog = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!courseDialog || !selectedCatalogCourse) return;
    setCourseError("");
    try {
      const added = await addTeacherCourse.mutateAsync({
        semesterId: dialogSemesterId,
        departmentId: dialogDepartmentId,
        courseId: selectedCatalogCourse.courseId,
      });
      setActiveCourseId(added.id);
      setCourseDialog(false);
    } catch (error) {
      setCourseError(getErrorMessage(error));
    }
  };
  const removeCourse = async () => {
    if (!removeCourseTarget) return;
    setRemoveCourseError("");
    try {
      await removeTeacherCourse.mutateAsync(removeCourseTarget.id);
      setSelectedIds([]);
      setRemoveCourseTarget(null);
    } catch (error) {
      setRemoveCourseError(getErrorMessage(error));
    }
  };
  const updateSelectedVisibility = async (target: "PRIVATE" | "PLATFORM") => {
    const chosen = courseResources.filter((item) => selectedIds.includes(item.id));
    if (chosen.length) setAudienceDialog({ resources: chosen, action: target === "PLATFORM" ? "everyone" : "private" });
  };

  return (
    <section className="space-y-4 pb-20">
      {pendingVerification ? <div role="status" className="rounded-lg border border-[hsl(var(--warning))]/30 bg-[hsl(var(--warning-soft))] px-4 py-3 text-sm text-[hsl(var(--warning))]">Your account is waiting for verification</div> : null}
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-normal">My files</h1>
        <Button disabled={pendingVerification || !activeCourse} onClick={() => setUploadOpen(true)}><UploadCloud aria-hidden /> Upload</Button>
      </header>

      {teacherCourses.isPending || semesters.isPending ? <div className="space-y-2" aria-label="Loading courses"><div className="h-10 animate-pulse rounded-lg bg-muted" /><div className="h-24 animate-pulse rounded-xl bg-muted" /></div> : null}
      {teacherCourses.isError ? <StatePanel variant="error" title="Could not load courses" description={getErrorMessage(teacherCourses.error)} action={<Button type="button" variant="outline" onClick={() => void teacherCourses.refetch()}>Retry</Button>} /> : null}
      {!teacherCourses.isPending && courses.length === 0 ? <StatePanel variant="library" title="Add the courses you teach" description="Link your courses to organize private files, upload new versions, and share with batches." action={<Button variant="outline" className="border-dashed" disabled={pendingVerification} onClick={openAddCourse}>+ Add course</Button>} /> : null}

      {activeCourse ? <>
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Courses">
          {courses.map((entry) => <div key={entry.id} className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1.5 ${entry.id === activeCourse.id ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
            <button type="button" role="tab" aria-selected={entry.id === activeCourse.id} onClick={() => { setActiveCourseId(entry.id); setSelectedIds([]); }} className="min-w-0 max-w-48 px-1 text-left">
              <span className="block truncate text-[13px] font-semibold">{entry.courseName}</span><span className="block truncate text-xs opacity-85">Semester {entry.semesterNumber}, {entry.departmentName}</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={`Course actions for ${entry.courseName}`} disabled={pendingVerification} className="size-5 shrink-0 rounded-full text-current"><MoreHorizontal aria-hidden className="size-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" collisionPadding={8}>
                <DropdownMenuItem disabled={entry.fileCount > 0 || removeTeacherCourse.isPending} title={entry.fileCount > 0 ? "Only a course without your files can be removed. Delete its files first." : undefined} className="danger-action" onSelect={() => { setRemoveCourseError(""); setRemoveCourseTarget(entry); }}>
                  <span>Remove</span>
                  {entry.fileCount > 0 ? <small>Only a course without your files can be removed. Delete its files first.</small> : null}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>)}
          <Button variant="outline" className="shrink-0 border-dashed" disabled={pendingVerification} onClick={openAddCourse}>+ Add course</Button>
        </div>

        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b p-3">
            <Input className="min-w-0 flex-1 basis-full sm:basis-72" aria-label={`Search in ${activeCourse.courseName}`} placeholder={`Search in ${activeCourse.courseName}`} value={search} onChange={(event) => setSearch(event.target.value)} />
            <select className="h-9 min-w-0 max-w-full flex-1 rounded-lg border bg-background px-3 text-sm sm:flex-none" aria-label="Audience filter" value={audienceFilter} onChange={(event) => setAudienceFilter(event.target.value)}>
              <option value="ALL">Audience: All</option><option value="PRIVATE">Private</option><option value="PERMITTED">Shared</option><option value="PLATFORM">Everyone</option>
            </select>
            <Button type="button" variant={selectMode ? "default" : "outline"} className="flex-1 sm:flex-none" disabled={pendingVerification} onClick={() => { setSelectMode((value) => !value); setSelectedIds([]); }}>{selectMode ? "Done" : "Select"}</Button>
          </div>
          {resources.isPending ? <div className="space-y-3 p-4"><div className="h-10 animate-pulse rounded bg-muted" /><div className="h-10 animate-pulse rounded bg-muted" /></div> : null}
          {resources.isError ? <div role="alert" className="p-5 text-sm text-destructive">{getErrorMessage(resources.error)}</div> : null}
          {!resources.isPending && !resources.isError && rows.length === 0 ? <div className="p-4"><StatePanel variant="upload" className="border-0 py-8" title={courseResources.length === 0 ? "No files in this course yet" : "No files match your filter"} description={courseResources.length === 0 ? "New teacher uploads start as Private until you share them with a batch or everyone." : "Try clearing your search or changing the audience filter."} action={courseResources.length === 0 ? <Button variant="outline" disabled={pendingVerification} onClick={() => setUploadOpen(true)}><UploadCloud aria-hidden /> Upload</Button> : <Button variant="outline" onClick={() => { setSearch(""); setAudienceFilter("ALL"); }}>Clear filters</Button>} /></div> : null}
          {rows.length ? <>
            <div className={`hidden ${fileGrid(selectMode)} items-center gap-2 border-b bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground sm:grid`}>
              {selectMode ? <span /> : null}<span>File</span><span className="text-center">Audience</span><span className="text-center">Date added</span><span className="text-center">Size</span><span />
            </div>
            {rows.map((resource) => <TeacherMyFileRow key={resource.id} resource={resource} canManage={!pendingVerification} selectMode={selectMode} selected={selectedIds.includes(resource.id)} onToggleSelected={() => toggleSelected(resource.id)} onManageBatches={() => setManageBatchesResourceId(resource.id)} onVisibilityAction={(action) => setAudienceDialog({ resources: [resource], action })} />)}
          </> : null}
        </div>
      </> : null}

      {selectedIds.length ? <div className="fixed inset-x-3 bottom-20 z-40 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl bg-foreground px-4 py-2.5 text-background shadow-lg md:inset-x-auto md:bottom-4 md:left-[calc(var(--sidebar-width)+20px)] md:right-5 md:flex-nowrap">
        <div className="flex shrink-0 items-center gap-2"><strong className="whitespace-nowrap text-sm nk-tabular">{selectedIds.length} {selectedIds.length === 1 ? "file" : "files"} selected</strong><Button variant="ghost" size="sm" className="text-background hover:bg-background/15 hover:text-background" onClick={() => setSelectedIds(rows.map((row) => row.id))}>Select all</Button><Button variant="ghost" size="sm" className="text-background hover:bg-background/15 hover:text-background" onClick={() => { setSelectedIds([]); setSelectMode(false); }}>Clear</Button></div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1"><Button disabled={pendingVerification || !activeCourse} onClick={() => activeCourse && setBatchDialog({ resourceIds: selectedIds, departmentId: activeCourse.departmentId })} className="min-w-0 bg-primary text-primary-foreground"><span className="truncate">Give permission to batches</span></Button><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="More selection actions" className="shrink-0 text-background hover:bg-background/15 hover:text-background"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" collisionPadding={8}><DropdownMenuItem disabled={pendingVerification} onSelect={() => updateSelectedVisibility("PLATFORM")}>Make visible to everyone</DropdownMenuItem><DropdownMenuItem disabled={pendingVerification} onSelect={() => updateSelectedVisibility("PRIVATE")}>Make private</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
      </div> : null}
      {batchDialog ? <TeacherBatchDialog resourceIds={batchDialog.resourceIds} departmentId={batchDialog.departmentId} onClose={() => setBatchDialog(null)} onSaved={() => { setBatchDialog(null); setSelectedIds([]); setSelectMode(false); }} /> : null}
      {manageBatchesResourceId ? <ManageBatchesDialog resourceId={manageBatchesResourceId} onClose={() => setManageBatchesResourceId("")} /> : null}
      {audienceDialog ? <TeacherResourceAudienceDialog resource={audienceDialog.resources} initialAction={audienceDialog.action} onClose={() => setAudienceDialog(null)} onSaved={() => { setAudienceDialog(null); if (selectedIds.length) { setSelectedIds([]); setSelectMode(false); } }} /> : null}
      {courseDialog && typeof document !== "undefined" ? createPortal(<div className="nk-dialog-backdrop fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !addTeacherCourse.isPending) setCourseDialog(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="teacher-course-dialog-title" className="nk-dialog-surface w-full max-w-[420px] rounded-xl border bg-card p-5 shadow-xl max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-w-none max-sm:rounded-b-none">
          <header className="mb-4 flex items-center justify-between"><h2 id="teacher-course-dialog-title" className="text-lg font-semibold">Add course</h2><Button type="button" variant="ghost" size="icon" aria-label="Close course dialog" disabled={addTeacherCourse.isPending} onClick={() => setCourseDialog(false)}><X /></Button></header>
          <form className="space-y-4" onSubmit={(event) => void saveCourseDialog(event)}>
            <label className="block space-y-1 text-sm">Semester<Select value={dialogSemesterId} disabled={semesters.isPending || addTeacherCourse.isPending} onChange={(event) => { setDialogSemesterId(event.target.value); setDialogDepartmentId(""); setDialogCourseId(""); }}><option value="">Select a semester</option>{semesters.data?.map((semester) => <option key={semester.id} value={semester.id}>{semester.name}</option>)}</Select></label>
            <label className="block space-y-1 text-sm">Department<Select value={dialogDepartmentId} disabled={!dialogSemesterId || addTeacherCourse.isPending} onChange={(event) => { setDialogDepartmentId(event.target.value); setDialogCourseId(""); }}><option value="">Select a department</option>{teacherDepartments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</Select></label>
            <label className="block space-y-1 text-sm">Course<Select value={dialogCourseId} disabled={!dialogSemesterId || !dialogDepartmentId || catalogCourses.isPending || teacherCourses.isPending || addTeacherCourse.isPending} onChange={(event) => setDialogCourseId(event.target.value)}><option value="">Select a course</option>{availableCatalogCourses.map((entry) => <option key={entry.id} value={entry.id}>{entry.courseName}</option>)}</Select></label>
            {catalogCourses.isPending && dialogSemesterId && dialogDepartmentId ? <p className="text-xs text-muted-foreground">Loading courses…</p> : null}
            {catalogCourses.isError ? <p role="alert" className="text-sm text-destructive">{getErrorMessage(catalogCourses.error)}</p> : null}
            {!catalogCourses.isPending && dialogSemesterId && dialogDepartmentId && availableCatalogCourses.length === 0 ? <p className="text-sm text-muted-foreground">No courses yet for this semester and department. Ask the Platform Admin to add one.</p> : null}
            {courseError ? <p role="alert" className="text-sm text-destructive">{courseError}</p> : null}
            <footer className="flex justify-end gap-2 border-t pt-3"><Button type="button" variant="outline" disabled={addTeacherCourse.isPending} onClick={() => setCourseDialog(false)}>Cancel</Button><Button type="submit" disabled={!selectedCatalogCourse || catalogCourses.isPending || teacherCourses.isPending || addTeacherCourse.isPending}>{addTeacherCourse.isPending ? "Saving…" : "Save"}</Button></footer>
          </form>
        </section>
      </div>, document.body) : null}
      {removeCourseTarget && typeof document !== "undefined" ? createPortal(<div className="nk-dialog-backdrop fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !removeTeacherCourse.isPending) setRemoveCourseTarget(null); }}><section role="dialog" aria-modal="true" aria-labelledby="teacher-remove-course-title" className="nk-dialog-surface w-full max-w-[420px] rounded-xl border bg-card p-5 shadow-xl"><header className="mb-4 flex items-center justify-between"><h2 id="teacher-remove-course-title" className="text-lg font-semibold">Remove course</h2><Button type="button" variant="ghost" size="icon" aria-label="Close remove course dialog" disabled={removeTeacherCourse.isPending} onClick={() => setRemoveCourseTarget(null)}><X /></Button></header><p className="text-sm text-muted-foreground">Remove <strong>{removeCourseTarget.courseName}</strong> from your teaching list?</p>{removeCourseError ? <p role="alert" className="mt-3 text-sm text-destructive">{removeCourseError}</p> : null}<footer className="mt-5 flex justify-end gap-2"><Button type="button" variant="outline" disabled={removeTeacherCourse.isPending} onClick={() => setRemoveCourseTarget(null)}>Cancel</Button><Button type="button" variant="destructive" disabled={removeTeacherCourse.isPending} onClick={() => void removeCourse()}>{removeTeacherCourse.isPending ? "Removing…" : "Remove"}</Button></footer></section></div>, document.body) : null}
      {uploadOpen && typeof document !== "undefined" ? createPortal(<div className="nk-dialog-backdrop fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !upload.isPending) setUploadOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="teacher-upload-title" className="nk-dialog-surface w-full max-w-lg rounded-xl border bg-card p-5 shadow-xl"><header className="mb-4 flex items-center justify-between"><h2 id="teacher-upload-title" className="text-lg font-semibold">Upload to {activeCourse?.courseName}</h2><Button variant="ghost" size="icon" aria-label="Close upload dialog" onClick={() => setUploadOpen(false)}><X /></Button></header><form className="space-y-3" onSubmit={(event) => void submitUpload(event)}><label className="block space-y-1 text-sm">Title<Input required minLength={3} maxLength={200} value={uploadTitle} onChange={(event) => setUploadTitle(event.target.value)} /></label><label className="block space-y-1 text-sm">File<Input ref={fileInput} type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg" onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)} /></label><label className="block space-y-1 text-sm">Tags<Input maxLength={320} placeholder="Comma-separated" value={uploadTags} onChange={(event) => setUploadTags(event.target.value)} /></label><p className="text-xs text-muted-foreground">New teacher uploads start as Private.</p>{uploadError ? <p role="alert" className="text-sm text-destructive">{uploadError}</p> : null}<footer className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>Cancel</Button><Button type="submit" disabled={upload.isPending || !uploadFile}>{upload.isPending ? "Uploading…" : "Upload"}</Button></footer></form></section></div>, document.body) : null}
    </section>
  );
}

function TeacherMyFileRow({ resource, canManage, selectMode, selected, onToggleSelected, onManageBatches, onVisibilityAction }: {
  resource: ResourceListItem;
  canManage: boolean;
  selectMode: boolean;
  selected: boolean;
  onToggleSelected: () => void;
  onManageBatches: () => void;
  onVisibilityAction: (action: "private" | "everyone") => void;
}) {
  const detail = useResourceDetail(resource.id);
  const update = useUpdateResourceMetadata();
  const uploadVersion = useUploadResourceVersion();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"edit" | "version" | null>(null);
  const [title, setTitle] = useState(resource.title);
  const [tags, setTags] = useState(resource.tags.join(", "));
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const share = audience(resource);

  const saveEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    try {
      await update.mutateAsync({ id: resource.id, input: { title: title.trim(), description: resource.description ?? "", tags, resourceType: resource.resourceType as ResourceType } });
      setDialog(null);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  const saveVersion = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!versionFile) return;
    setError("");
    try {
      await uploadVersion.mutateAsync({ id: resource.id, file: versionFile });
      setDialog(null);
      setVersionFile(null);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete “${resource.title}”?`)) return;
    try {
      await deleteTeacherResource(resource.id);
      await queryClient.invalidateQueries({ queryKey: ["resources"] });
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  return <>
    <article className={`grid ${fileGrid(selectMode)} min-w-0 items-center gap-1 border-t px-2 py-2.5 sm:gap-2 sm:px-4 sm:py-3`}>
      {selectMode ? <input type="checkbox" aria-label={`Select ${resource.title}`} checked={selected} onChange={onToggleSelected} className="size-[18px] justify-self-center accent-primary" /> : null}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <span className={`grid size-[38px] shrink-0 place-items-center rounded-lg text-xs font-bold ${fileTypeStyle[fileType(resource)] ?? "bg-muted text-muted-foreground"}`}>{fileType(resource)}</span>
        <div className="min-w-0"><Link href={`/resources/${resource.id}`} className="block truncate text-xs font-semibold hover:underline sm:text-sm">{resource.title}</Link><span className="block truncate text-xs text-muted-foreground">{fileType(resource)}</span></div>
      </div>
      <span className={`flex min-w-0 max-w-full justify-center truncate rounded-full px-2 py-1 text-xs ${share.tone}`} title={resource.audience === "PERMITTED" ? detail.data?.grants.map((grant) => grant.sessionName).join(", ") : share.label}>{share.label}{resource.audience === "PERMITTED" ? `: ${detail.data?.grants.map((grant) => grant.sessionName).join(", ") || "Loading batches"}` : ""}</span>
      <span className="flex justify-center text-center text-xs text-muted-foreground nk-tabular">{displayDate(resource.createdAt)}</span>
      <span className="flex justify-center text-center text-xs text-muted-foreground nk-tabular">{resource.sizeBytes ? `${(resource.sizeBytes / 1024 / 1024).toFixed(1)} MB` : "—"}</span>
      <div className="flex justify-center"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${resource.title}`} disabled={!canManage} className="size-8"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" collisionPadding={8}>
        <DropdownMenuItem onSelect={() => { setTitle(resource.title); setTags(resource.tags.join(", ")); setError(""); setDialog("edit"); }}>Edit details</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => { setError(""); setDialog("version"); }}>Upload new version</DropdownMenuItem>
        <DropdownMenuItem onSelect={onManageBatches}>Manage batches</DropdownMenuItem>
        {resource.audience !== "PLATFORM" ? <DropdownMenuItem onSelect={() => onVisibilityAction("everyone")}>Make visible to everyone</DropdownMenuItem> : null}
        {resource.audience !== "PRIVATE" ? <DropdownMenuItem onSelect={() => onVisibilityAction("private")}>Make private</DropdownMenuItem> : null}
        <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => void remove()}>Delete</DropdownMenuItem>
      </DropdownMenuContent></DropdownMenu></div>
    </article>
    {error ? <p role="alert" className="border-t px-4 py-2 text-xs text-destructive">{error}</p> : null}
    {dialog && typeof document !== "undefined" ? createPortal(<div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !update.isPending && !uploadVersion.isPending) setDialog(null); }}><section role="dialog" aria-modal="true" aria-labelledby="teacher-file-dialog-title" className="w-full max-w-lg rounded-xl border bg-card p-5 shadow-xl"><header className="mb-4 flex items-center justify-between"><h2 id="teacher-file-dialog-title" className="text-lg font-semibold">{dialog === "edit" ? "Edit details" : "Upload new version"}</h2><Button variant="ghost" size="icon" aria-label="Close dialog" onClick={() => setDialog(null)}><X /></Button></header><form className="space-y-3" onSubmit={(event) => void (dialog === "edit" ? saveEdit(event) : saveVersion(event))}>{dialog === "edit" ? <><label className="block space-y-1 text-sm">Title<Input required minLength={3} maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} /></label><label className="block space-y-1 text-sm">Tags<Input maxLength={320} value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Comma-separated" /></label></> : <label className="block space-y-1 text-sm">Replacement file<Input type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg" onChange={(event) => setVersionFile(event.target.files?.[0] ?? null)} /></label>}{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}<footer className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button type="submit" disabled={update.isPending || uploadVersion.isPending || (dialog === "version" && !versionFile)}>{update.isPending || uploadVersion.isPending ? "Saving…" : dialog === "edit" ? "Save details" : "Upload version"}</Button></footer></form></section></div>, document.body) : null}
  </>;
}

function TeacherBatchDialog({ resourceIds, departmentId, onClose, onSaved }: {
  resourceIds: string[];
  departmentId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const sessions = useSessionList({ departmentId, status: "active" });
  const share = useShareResources();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [grantsByResource, setGrantsByResource] = useState<Record<string, string[]>>({});
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [error, setError] = useState("");
  const resourceKey = resourceIds.join(",");

  useEffect(() => {
    let active = true;
    setLoadingDetails(true);
    Promise.all(resourceIds.map(async (id) => [id, (await fetchResourceDetail(id)).grants.map((grant) => grant.sessionId)] as const))
      .then((entries) => {
        if (!active) return;
        const grants = Object.fromEntries(entries);
        setGrantsByResource(grants);
        const common = (sessions.data ?? []).filter((session) => resourceIds.every((id) => grants[id]?.includes(session.id))).map((session) => session.id);
        setSelectedIds(common);
      })
      .catch((reason) => { if (active) setError(getErrorMessage(reason)); })
      .finally(() => { if (active) setLoadingDetails(false); });
    return () => { active = false; };
  }, [resourceKey, sessions.data]);

  const sharedByAll = (sessions.data ?? []).filter((session) => resourceIds.every((id) => grantsByResource[id]?.includes(session.id))).map((session) => session.id);
  const pending = share.isPending;

  const toggleSession = (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const submit = async () => {
    setError("");
    try {
      const newSessionIds = selectedIds.filter((id) => !sharedByAll.includes(id));
      await share.mutateAsync({ resourceIds, sessionIds: newSessionIds });
      onSaved();
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  if (typeof document === "undefined") return null;
  return createPortal(<div className="fixed inset-0 z-[60] grid place-items-center bg-foreground/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="teacher-batches-title" className="flex max-h-[min(90vh,520px)] w-full max-w-[420px] flex-col overflow-hidden rounded-xl border bg-card shadow-xl max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[85vh] max-sm:max-w-none max-sm:rounded-b-none">
      <header className="flex items-start justify-between gap-3 border-b p-4"><div><h2 id="teacher-batches-title" className="font-semibold">Give permission to batches</h2><p className="mt-1 text-sm text-muted-foreground">{resourceIds.length} files selected. Tick the batches that can see them.</p></div><Button type="button" variant="ghost" size="icon" aria-label="Close batches dialog" disabled={pending} onClick={onClose}><X /></Button></header>
      <div className="max-h-[220px] min-h-12 overflow-y-auto overflow-x-hidden px-4 py-1">
        {loadingDetails || sessions.isPending ? <div className="h-10 animate-pulse rounded bg-muted" aria-label="Loading batches" /> : null}
        {!loadingDetails && !sessions.isPending && !sessions.isError && !sessions.data?.length ? <p className="py-4 text-sm text-muted-foreground">No batches found.</p> : null}
        {!loadingDetails && !sessions.isPending ? [...(sessions.data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((session) => {
          const alreadyShared = sharedByAll.includes(session.id);
          return <label key={session.id} className={`flex min-h-10 items-center gap-3 border-b last:border-0 ${alreadyShared ? "cursor-not-allowed text-muted-foreground" : "cursor-pointer"}`}><input type="checkbox" checked={selectedIds.includes(session.id)} disabled={alreadyShared || pending} onChange={() => toggleSession(session.id)} className="size-[18px] shrink-0 accent-primary" /><span className="min-w-0 flex-1 truncate text-sm">{session.name}</span>{alreadyShared ? <span className="shrink-0 text-xs text-muted-foreground">Already shared</span> : null}</label>;
        }) : null}
        {sessions.isError ? <p role="alert" className="py-3 text-sm text-destructive">{getErrorMessage(sessions.error)}</p> : null}
      </div>
      {error ? <p role="alert" className="mx-4 mb-2 text-sm text-destructive">{error}</p> : null}
      <footer className="mt-auto flex justify-end gap-2 border-t bg-card p-3"><Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancel</Button><Button type="button" disabled={pending || loadingDetails || sessions.isPending || selectedIds.every((id) => sharedByAll.includes(id))} onClick={() => void submit()}>{pending ? "Saving…" : "Save"}</Button></footer>
    </section>
  </div>, document.body);
}

const fileTypeStyle: Record<string, string> = {
  PPTX: "bg-[hsl(var(--tile-pptx-bg))] text-[hsl(var(--tile-pptx-fg))]",
  PDF: "bg-[hsl(var(--tile-pdf-bg))] text-[hsl(var(--tile-pdf-fg))]",
  DOCX: "bg-[hsl(var(--tile-docx-bg))] text-[hsl(var(--tile-docx-fg))]",
};

const fileGrid = (selectMode: boolean) => selectMode
  ? "grid-cols-[24px_minmax(75px,2.4fr)_minmax(50px,1.6fr)_minmax(65px,1.4fr)_minmax(42px,.8fr)_32px] sm:grid-cols-[24px_minmax(0,2.4fr)_minmax(0,1.6fr)_120px_90px_56px]"
  : "grid-cols-[minmax(75px,2.4fr)_minmax(50px,1.6fr)_minmax(65px,1.4fr)_minmax(42px,.8fr)_32px] sm:grid-cols-[minmax(0,2.4fr)_minmax(0,1.6fr)_120px_90px_56px]";

function displayDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}