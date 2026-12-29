"use client";

import {
  ChevronDown,
  Download,
  Eye,
  LockKeyhole,
  MoreHorizontal,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { getSpinePalette } from "@/lib/spine-palette";
import { EmptyPlaneIllustration } from "@/components/illustrations/empty-plane";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ErrorState, LoadingState } from "@/components/states";
import { useMe } from "@/features/auth/hooks/use-auth";
import { useChangeResourceVisibility, useDeleteResourceAsCr } from "@/features/resources/hooks";
import type { ResourceListItem, ResourceType } from "@/features/resources/types";
import { env } from "@/lib/env";
import { getErrorMessage } from "@/lib/api";
import { fetchBrowseFiles } from "../browse-api";
import {
  useCreateSemesterCategory,
  useRemoveSemesterCategory,
  useRenameSemesterCategory,
  useSemester,
  useSemesters,
} from "../semester-hooks";
import type { SemesterCategory } from "../semester-types";

type ManagedCategory = SemesterCategory & { id: string };

type DialogState =
  | { kind: "add-category" }
  | { kind: "rename-category"; category: ManagedCategory }
  | { kind: "remove-category"; category: ManagedCategory }
  | { kind: "delete-file"; item: ResourceListItem }
  | null;

function extension(item: ResourceListItem): string {
  const mime = item.mimeType?.toLowerCase() ?? "";
  if (mime.includes("pdf") || item.title.toLowerCase().endsWith(".pdf")) return "PDF";
  if (mime.includes("presentation") || item.title.toLowerCase().endsWith(".pptx")) return "PPTX";
  if (mime.includes("word") || item.title.toLowerCase().endsWith(".docx")) return "DOCX";
  if (mime.includes("image") || /\.(png|jpe?g|gif)$/i.test(item.title)) return "PNG";
  return "FILE";
}

function fileSize(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function fileRole(item: ResourceListItem, isCr: boolean, currentUserId?: string) {
  if (item.uploaderType === "TEACHER") return { label: "Teacher", className: "teacher" };
  if (item.uploaderType === "ADMIN") return { label: "Admin", className: "cr" };
  if (isCr && item.uploader.id === currentUserId) return { label: "CR", className: "cr" };
  return { label: "Student", className: "student" };
}

export function SemesterWorkspace({ semesterId }: { semesterId: string }) {
  const me = useMe();
  const user = me.data;
  const semestersQuery = useSemesters();
  const semesterQuery = useSemester(semesterId);
  const semester = semesterQuery.data;
  const isCr = user?.roles.some((role) => role.role === "CR" || role.role === "CO_CR") ?? false;
  const studentProfile = user?.profile?.kind === "student" ? user.profile : null;
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("auto");
  const [search, setSearch] = useState("");
  const [fileType, setFileType] = useState<ResourceType | "">("");
  const [addedBy, setAddedBy] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "title">("newest");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [categoryName, setCategoryName] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [visibilityItem, setVisibilityItem] = useState<ResourceListItem | null>(null);
  const [visibilityAnchor, setVisibilityAnchor] = useState<HTMLButtonElement | null>(null);
  const [visibilityAudience, setVisibilityAudience] = useState<"COLLEGE" | "PLATFORM">("COLLEGE");
  const [visibilityError, setVisibilityError] = useState("");
  const [visibilityPosition, setVisibilityPosition] = useState({ left: 0, top: 0 });
  const visibilityPopoverRef = useRef<HTMLDivElement>(null);

  const selectedCourse = semester?.courses.find((course) => course.id === selectedCourseId) ?? semester?.courses[0];
  const categories = (selectedCourse?.categories ?? []).filter((category): category is ManagedCategory => category.id !== null && !category.isSystem);
  const activeCategory = selectedCategoryId === "auto" ? null : categories.find((category) => category.id === selectedCategoryId) ?? null;
  const browseScope = studentProfile && semester ? {
    collegeId: studentProfile.college.id,
    departmentId: studentProfile.department.id,
    semester: semester.name,
  } : null;
  const categoryNameForQuery = activeCategory?.name ?? "Sir's slides";
  const resources = useQuery<ResourceListItem[]>({
    queryKey: ["resources", "semester-browse", browseScope, selectedCourse?.id, categoryNameForQuery],
    queryFn: ({ signal }) => fetchBrowseFiles({
      ...(browseScope as NonNullable<typeof browseScope>),
      courseId: selectedCourse?.courseId as string,
      teacherProfileId: null,
      categoryName: categoryNameForQuery,
    }, signal),
    enabled: Boolean(browseScope && selectedCourse),
  });

  const addCategory = useCreateSemesterCategory();
  const updateCategory = useRenameSemesterCategory();
  const removeCategory = useRemoveSemesterCategory();
  const deleteResource = useDeleteResourceAsCr();
  const changeVisibilityMutation = useChangeResourceVisibility();

  const closeVisibilityPopover = () => {
    setVisibilityItem(null);
    setVisibilityAnchor(null);
    setVisibilityError("");
  };

  useEffect(() => {
    if (!visibilityAnchor) return;
    const updatePosition = () => {
      const bounds = visibilityAnchor.getBoundingClientRect();
      setVisibilityPosition({ left: Math.max(8, Math.min(bounds.left, window.innerWidth - 318)), top: bounds.bottom + 6 });
    };
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !visibilityPopoverRef.current?.contains(target) && !visibilityAnchor.contains(target)) closeVisibilityPopover();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeVisibilityPopover();
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [visibilityAnchor]);

  useEffect(() => {
    if (!semester?.courses.length) {
      setSelectedCourseId("");
      setSelectedCategoryId("auto");
      return;
    }
    if (!semester.courses.some((course) => course.id === selectedCourseId)) {
      setSelectedCourseId(semester.courses[0]?.id ?? "");
      setSelectedCategoryId("auto");
    }
  }, [semester, selectedCourseId]);

  const visibleResources = useMemo(() => {
    let rows = resources.data ?? [];
    const term = search.trim().toLowerCase();
    if (term) rows = rows.filter((item) => [item.title, item.description ?? "", ...item.tags].some((value) => value.toLowerCase().includes(term)));
    if (fileType) rows = rows.filter((item) => item.resourceType === fileType);
    if (addedBy) rows = rows.filter((item) => item.uploaderType === addedBy);
    if (dateFilter) {
      const cutoff = Date.now() - (dateFilter === "7" ? 7 : 30) * 24 * 60 * 60 * 1000;
      rows = rows.filter((item) => new Date(item.createdAt).getTime() >= cutoff);
    }
    return [...rows].sort((a, b) => sort === "newest"
      ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      : sort === "oldest"
        ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        : a.title.localeCompare(b.title));
  }, [resources.data, search, fileType, addedBy, dateFilter, sort]);

  const openDialog = (next: DialogState) => {
    setDialogError("");
    setCategoryName(next?.kind === "rename-category" ? next.category.name : "");
    setDialog(next);
  };

  const closeDialog = () => {
    if (dialogBusy) return;
    setDialog(null);
    setDialogError("");
  };

  const dialogBusy = addCategory.isPending || updateCategory.isPending || removeCategory.isPending || deleteResource.isPending;
  const dialogSaveDisabled = dialogBusy || ((dialog?.kind === "add-category" || dialog?.kind === "rename-category") && categoryName.trim().length < 2);

  const submitDialog = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dialog || !semester || (!selectedCourse && dialog.kind !== "delete-file")) return;
    setDialogError("");
    try {
      if (dialog.kind === "add-category") {
        if (!selectedCourse) return;
        await addCategory.mutateAsync({ semesterCourseId: selectedCourse.id, name: categoryName.trim() });
      } else if (dialog.kind === "rename-category") {
        if (!selectedCourse) return;
        await updateCategory.mutateAsync({ semesterCourseId: selectedCourse.id, categoryId: dialog.category.id, name: categoryName.trim() });
      } else if (dialog.kind === "remove-category") {
        if (!selectedCourse) return;
        await removeCategory.mutateAsync({ semesterCourseId: selectedCourse.id, categoryId: dialog.category.id });
        if (selectedCategoryId === dialog.category.id) setSelectedCategoryId("auto");
      } else if (dialog.kind === "delete-file") {
        await deleteResource.mutateAsync(dialog.item.id);
        await resources.refetch();
      }
      setDialog(null);
    } catch (error) {
      setDialogError(getErrorMessage(error));
    }
  };

  const onRemoveCategory = async (category: ManagedCategory) => {
    if (category.fileCount > 0 || !selectedCourse) return;
    openDialog({ kind: "remove-category", category });
  };

  const onDeleteFile = async (item: ResourceListItem) => {
    openDialog({ kind: "delete-file", item });
  };

  const canPromoteFile = (item: ResourceListItem) => {
    if (!user || !studentProfile || item.uploaderType === "TEACHER" || (item.audience !== "COLLEGE" && item.audience !== "PLATFORM")) return false;
    const { college, department, session } = studentProfile;
    return item.collegeId === college.id && item.department.id === department.id && item.sessionId === session.id &&
      user.roles.some((role) =>
        (role.role === "CR" || role.role === "CO_CR") &&
        role.college?.id === college.id && role.department?.id === department.id && role.session?.id === session.id,
      );
  };

  const renderVisibilityChip = (item: ResourceListItem) => {
    const audience = item.audience === "PLATFORM" ? "platform" : item.audience === "PERMITTED" ? "permitted" : "college";
    const label = item.audience === "PLATFORM" ? "Everyone" : item.audience === "PERMITTED" ? "Your batch" : item.audience === "PRIVATE" ? "Private" : "My college";
    if (!canPromoteFile(item)) return <span className={`visibility-chip ${audience}`}>{label}</span>;
    return (
      <button
        type="button"
        className={`visibility-chip ${audience} clickable`}
        aria-haspopup="dialog"
        aria-expanded={visibilityItem?.id === item.id}
        aria-controls="resource-visibility-dialog"
        onClick={(event) => {
          if (visibilityItem?.id === item.id) closeVisibilityPopover();
          else {
            setVisibilityItem(item);
            setVisibilityAnchor(event.currentTarget);
            setVisibilityAudience(item.audience === "PLATFORM" ? "PLATFORM" : "COLLEGE");
            setVisibilityError("");
          }
        }}
      >
        {label}<ChevronDown aria-hidden="true" />
      </button>
    );
  };

  const changeVisibility = async () => {
    if (!visibilityItem || visibilityAudience === visibilityItem.audience) return;
    setVisibilityError("");
    try {
      await changeVisibilityMutation.mutateAsync({ id: visibilityItem.id, audience: visibilityAudience });
      await resources.refetch();
      closeVisibilityPopover();
    } catch (error) {
      setVisibilityError(getErrorMessage(error));
    }
  };

  if (semesterQuery.isPending) return <LoadingState label="Loading semester…" />;
  if (semesterQuery.isError || !semester) {
    return <ErrorState title="Could not load semester" description={semesterQuery.error instanceof Error ? semesterQuery.error.message : undefined} onRetry={() => void semesterQuery.refetch()} />;
  }

  const renderResourceRow = (item: ResourceListItem, mobile = false) => {
    const ext = extension(item);
    const role = fileRole(item, isCr, user?.id);
    const teacherFile = item.uploaderType === "TEACHER";
    return mobile ? (
      <article className="mobile-resource-card" key={item.id}>
        <div className="mobile-resource-main">
          <span className={`file-tile ${ext.toLowerCase()}`}>{ext}</span>
          <div className="mobile-resource-title"><strong>{item.title}</strong><p>{item.uploader.name}, {new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}, {fileSize(item.sizeBytes)}</p></div>
        </div>
        <div className="mobile-resource-visibility"><span>Visibility</span>{teacherFile ? <LockKeyhole aria-label="Teacher file" /> : null}{renderVisibilityChip(item)}</div>
        <div className="mobile-resource-actions">
          <Link href={`/resources/${item.id}`}>View</Link>
          <a href={`${env.apiBaseUrl}/resources/${item.id}/download`}>Download</a>
        </div>
      </article>
    ) : (
      <div className="semester-row" key={item.id}>
        <div className="file-cell">
          <span className={`file-tile ${ext.toLowerCase()}`}>{ext}</span>
          <div className="file-title-cell">
            <strong>{item.title}</strong>
            <div className="file-chips">
              {activeCategory ? <span className="category-chip">{activeCategory.name}</span> : <span className="category-chip">Sir&apos;s slides</span>}
              <span className={`type-chip ${ext.toLowerCase()}`}>{ext}</span>
              {item.versionNo ? <span className="version-chip">v{item.versionNo}</span> : null}
            </div>
          </div>
        </div>
        <div className="added-by">
          <span className={`avatar ${role.className}`}>{item.uploader.name.slice(0, 1).toUpperCase()}</span>
          <div><strong>{item.uploader.name}</strong><span className={`role-chip-small ${role.className}`}>{role.label}</span></div>
        </div>
        <div className="resource-visibility-cell">{renderVisibilityChip(item)}</div>
        <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</time>
        <span>{fileSize(item.sizeBytes)}</span>
        <div className="row-actions">
          <Link href={`/resources/${item.id}`} aria-label={`View ${item.title}`} className="row-action"><Eye /></Link>
          <a href={`${env.apiBaseUrl}/resources/${item.id}/download`} aria-label={`Download ${item.title}`} className="row-action"><Download /></a>
          {isCr && teacherFile ? <span className="row-lock" title="Teacher files cannot be deleted by a CR"><LockKeyhole /></span> : null}
          {isCr && !teacherFile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button type="button" className="row-action" aria-label={`More actions for ${item.title}`}><MoreHorizontal /></button></DropdownMenuTrigger>
              <DropdownMenuContent><DropdownMenuItem className="danger-action" onSelect={() => void onDeleteFile(item)}>Delete file</DropdownMenuItem></DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header row: H1 + Apple-style segmented semester tray + Upload button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[42px]">
          {semester.name}
        </h1>
        {semestersQuery.data?.length ? (
          <nav
            className="inline-flex flex-wrap items-center gap-0.5 rounded-[16px] border border-[var(--border-c)] bg-[var(--panel)] p-1"
            aria-label="Choose semester"
          >
            {semestersQuery.data.slice(0, 8).map((sem, idx) => {
              const active = sem.id === semester.id;
              return (
                <Link
                  key={sem.id}
                  href={`/semesters/${sem.id}`}
                  aria-current={active ? "page" : undefined}
                  aria-label={sem.name}
                  className={`inline-flex h-[38px] min-w-[38px] items-center justify-center rounded-[12px] font-display text-[15px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] ${
                    active
                      ? "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]"
                      : "text-[var(--text-2)] hover:bg-[var(--app)] hover:text-[var(--ink)]"
                  }`}
                >
                  {idx + 1}
                </Link>
              );
            })}
          </nav>
        ) : null}
        <Button asChild>
          <Link href={`/upload?semesterId=${semester.id}`}>
            <Upload className="size-4" aria-hidden="true" />
            Upload
          </Link>
        </Button>
      </div>

      {semester.courses.length === 0 ? (
        <section className="bs-panel flex flex-col items-center gap-3 p-10 text-center">
          <EmptyPlaneIllustration />
          <h2 className="font-display text-[24px] font-bold text-[var(--ink)]">
            No courses in this semester yet.
          </h2>
          <p className="text-[15px] text-[var(--text-2)]">
            Courses will appear here once added for this semester.
          </p>
        </section>
      ) : (
        <>
          {/* Calm single-row course switcher: selected card wears its rich color; unselected stay crisp white with a subtle colored spine */}
          <div
            className="flex flex-nowrap gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="Courses in this semester"
          >
            {semester.courses.map((course, index) => {
              const palette = getSpinePalette(index);
              const isSelected = course.id === selectedCourse?.id;
              return (
                <button
                  type="button"
                  key={course.id}
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedCourseId(course.id);
                    setSelectedCategoryId("auto");
                  }}
                  className={`relative shrink-0 overflow-hidden rounded-l-[5px] rounded-r-[12px] border border-l-[5px] py-3 pl-4 pr-5 text-left transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.2,0,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app)] ${
                    isSelected
                      ? "border-transparent shadow-[var(--shadow-tile-hover)]"
                      : "border-[var(--border-c)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--control)] hover:-translate-y-0.5"
                  }`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: palette.bg,
                          color: palette.fg,
                          borderLeftColor: "rgba(0, 0, 0, 0.22)",
                        }
                      : { borderLeftColor: palette.bg }
                  }
                >
                  <b className="font-display block whitespace-nowrap text-[16px] font-bold leading-tight">
                    {course.name}
                  </b>
                  <span className="mt-0.5 block whitespace-nowrap text-[13px] opacity-80">
                    {course.teacherNames.length ? course.teacherNames.join(", ") : "No teacher yet"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* One unified calm Panel: underline category tabs -> toolbar -> files / empty state */}
          <section className="bs-panel overflow-hidden">
            {/* Quiet hairline category underline tabs */}
            <div
              className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-c)] px-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              hidden={!selectedCourse}
              role="tablist"
              aria-label="Course categories"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategoryId === "auto"}
                onClick={() => setSelectedCategoryId("auto")}
                className={`group relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 pb-3 pt-2 text-[14px] font-semibold transition-colors ${
                  selectedCategoryId === "auto"
                    ? "text-[var(--ink)]"
                    : "text-[var(--text-3)] hover:text-[var(--ink)]"
                }`}
              >
                <span>Sir&apos;s slides</span>
                <LockKeyhole className="size-3.5 opacity-70" aria-hidden="true" />
                {selectedCategoryId === "auto" ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[var(--primary-c)]"
                  />
                ) : null}
              </button>

              {categories.map((category) => {
                const active = selectedCategoryId === category.id;
                return (
                  <div
                    key={category.id}
                    className="group relative inline-flex shrink-0 items-center"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategoryId(category.id)}
                      className={`whitespace-nowrap px-3 pb-3 pt-2 text-[14px] font-semibold transition-colors ${
                        active
                          ? "text-[var(--ink)]"
                          : "text-[var(--text-3)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {category.name}
                    </button>
                    {isCr && !category.isSystem ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="-ml-1.5 mr-1 mb-1 grid size-6 place-items-center rounded-full text-[var(--text-3)] opacity-0 transition-opacity hover:bg-[var(--app)] hover:text-[var(--ink)] focus-visible:opacity-100 group-hover:opacity-100"
                            aria-label={`Manage ${category.name}`}
                          >
                            <MoreHorizontal className="size-3.5" aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem onSelect={() => openDialog({ kind: "rename-category", category })}>
                            Rename category
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="danger-action"
                            disabled={category.fileCount > 0 || removeCategory.isPending}
                            onSelect={() => void onRemoveCategory(category)}
                          >
                            Remove
                            {category.fileCount > 0 ? (
                              <small>Only an empty category can be removed. Delete its files first.</small>
                            ) : null}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[var(--primary-c)]"
                      />
                    ) : null}
                  </div>
                );
              })}

              {isCr ? (
                <button
                  type="button"
                  disabled={!selectedCourse}
                  onClick={() => openDialog({ kind: "add-category" })}
                  className="ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-3 pb-3 pt-2 text-[13px] font-semibold text-[var(--primary-c)] transition-opacity hover:opacity-80 disabled:opacity-40"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add category
                </button>
              ) : null}
            </div>

            {/* Quiet toolbar */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-c)] px-5 py-3">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search files"
                placeholder={`Search in ${selectedCategoryId === "auto" ? "Sir's slides" : activeCategory?.name ?? "course"}`}
                className="h-[40px] min-w-[180px] flex-1 sm:max-w-[260px] rounded-full border border-[var(--border-c)] bg-[var(--app)] px-4 text-[14px] text-[var(--ink)] placeholder:text-[var(--text-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
              />
              <label className="relative inline-flex h-[40px] items-center rounded-full border border-[var(--border-c)] bg-[var(--panel)] px-3.5">
                <select
                  value={fileType}
                  aria-label="Filter file type"
                  onChange={(event) => setFileType(event.target.value as ResourceType | "")}
                  className="appearance-none bg-transparent pr-5 text-[13px] font-semibold text-[var(--text-2)] focus:outline-none"
                >
                  <option value="">File type</option>
                  <option value="SLIDES">Slides</option>
                  <option value="NOTES">Notes</option>
                  <option value="QUESTION_BANK">Question bank</option>
                  <option value="ASSIGNMENT">Assignments</option>
                  <option value="BOOK">Books</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-[var(--text-3)]" aria-hidden="true" />
              </label>
              <label className="relative inline-flex h-[40px] items-center rounded-full border border-[var(--border-c)] bg-[var(--panel)] px-3.5">
                <select
                  value={addedBy}
                  aria-label="Filter added by"
                  onChange={(event) => setAddedBy(event.target.value)}
                  className="appearance-none bg-transparent pr-5 text-[13px] font-semibold text-[var(--text-2)] focus:outline-none"
                >
                  <option value="">Added by</option>
                  <option value="TEACHER">Teacher</option>
                  <option value="STUDENT">Student</option>
                  <option value="ADMIN">Admin</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-[var(--text-3)]" aria-hidden="true" />
              </label>
              <label className="relative inline-flex h-[40px] items-center rounded-full border border-[var(--border-c)] bg-[var(--panel)] px-3.5">
                <select
                  value={dateFilter}
                  aria-label="Filter by date"
                  onChange={(event) => setDateFilter(event.target.value)}
                  className="appearance-none bg-transparent pr-5 text-[13px] font-semibold text-[var(--text-2)] focus:outline-none"
                >
                  <option value="">Date</option>
                  <option value="7">Last 7 days</option>
                  <option value="30">Last 30 days</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-[var(--text-3)]" aria-hidden="true" />
              </label>
              <span className="hidden flex-1 md:block" />
              <label className="relative inline-flex h-[40px] items-center rounded-full border border-[var(--border-c)] bg-[var(--panel)] px-3.5">
                <select
                  value={sort}
                  aria-label="Sort files"
                  onChange={(event) => setSort(event.target.value as typeof sort)}
                  className="appearance-none bg-transparent pr-5 text-[13px] font-semibold text-[var(--text-2)] focus:outline-none"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title A-Z</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-[var(--text-3)]" aria-hidden="true" />
              </label>
            </div>

            {/* Informational Notice Band — shown only when files exist so it never duplicates the empty state */}
            {selectedCategoryId === "auto" && visibleResources.length > 0 ? (
              <div className="bs-notice border-b border-[var(--border-c)]">
                <LockKeyhole className="size-4 shrink-0" aria-hidden="true" />
                <span>Files your teacher shares with your batch appear here automatically.</span>
              </div>
            ) : null}

            {/* Desktop table (column headers shown only when files exist or while loading) */}
            {resources.isPending || resources.isError || visibleResources.length > 0 ? (
              <div className="semester-table desktop-resource-table">
                <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)_1fr_1fr_1fr_1fr] items-center gap-3 border-b border-[var(--border-c)] px-5 py-3 text-[13px] font-semibold text-[var(--text-3)]">
                  <span>File</span>
                  <span>Added by</span>
                  <span>Visibility</span>
                  <span>Date added</span>
                  <span>Size</span>
                  <span className="text-center">Open</span>
                </div>
                {resources.isPending ? (
                  <div className="flex flex-col divide-y divide-[var(--border-c)] p-2" role="status" aria-label="Loading files">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div key={idx} className="flex h-[56px] items-center gap-3 px-3">
                        <div className="bs-skeleton h-9 w-9 shrink-0" />
                        <div className="bs-skeleton h-4 w-2/5" />
                        <div className="bs-skeleton ml-auto h-4 w-1/5" />
                      </div>
                    ))}
                  </div>
                ) : null}
                {resources.isError ? (
                  <div className="semester-inline-error">
                    {resources.error instanceof Error ? resources.error.message : "Could not load files."}
                    <button type="button" onClick={() => void resources.refetch()}>
                      Retry
                    </button>
                  </div>
                ) : null}
                {visibleResources.map((item) => renderResourceRow(item))}
              </div>
            ) : null}

            {/* Mobile list */}
            <div className="mobile-resource-list pt-3">
              {resources.isPending ? (
                <div className="flex flex-col gap-2 px-4 pb-2" role="status" aria-label="Loading files">
                  {Array.from({ length: 2 }).map((_, idx) => (
                    <div key={idx} className="bs-skeleton h-24 w-full" />
                  ))}
                </div>
              ) : null}
              {resources.isError ? (
                <div className="semester-inline-error">
                  {resources.error instanceof Error ? resources.error.message : "Could not load files."}
                  <button type="button" onClick={() => void resources.refetch()}>
                    Retry
                  </button>
                </div>
              ) : null}
              {visibleResources.map((item) => renderResourceRow(item, true))}
            </div>

            {/* Empty state with single-play paper plane illustration */}
            {!resources.isPending && !resources.isError && visibleResources.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                <EmptyPlaneIllustration />
                <h2 className="font-display text-[22px] font-bold text-[var(--ink)]">
                  No files in this category yet.
                </h2>
                <p className="max-w-sm text-[15px] text-[var(--text-2)]">
                  {selectedCategoryId === "auto"
                    ? "Slides your teacher shares with your batch will appear here automatically."
                    : "Share notes, slides, or past papers to start filling this category."}
                </p>
                {selectedCategoryId !== "auto" ? (
                  <Button asChild variant="secondary" className="mt-1">
                    <Link
                      href={`/upload?semesterId=${semester.id}&semesterCourseId=${selectedCourse?.id ?? ""}&categoryId=${activeCategory?.id ?? ""}`}
                    >
                      <Upload className="size-4" aria-hidden="true" />
                      Upload to {activeCategory?.name ?? "category"}
                    </Link>
                  </Button>
                ) : null}
              </div>
            ) : null}
          </section>
        </>
      )}

      {visibilityItem && visibilityAnchor && typeof document !== "undefined" ? createPortal(
        <div className="visibility-popover-layer" onMouseDown={(event) => { if (event.target === event.currentTarget) closeVisibilityPopover(); }}>
          <div
            ref={visibilityPopoverRef}
            id="resource-visibility-dialog"
            className="visibility-popover"
            role="dialog"
            aria-labelledby="visibility-popover-title"
            style={visibilityPosition}
          >
            <h2 id="visibility-popover-title">Who can see this file</h2>
            <label className={`visibility-option ${visibilityAudience === "COLLEGE" ? "selected" : ""}`}>
              <input type="radio" name="resource-visibility" checked={visibilityAudience === "COLLEGE"} onChange={() => setVisibilityAudience("COLLEGE")} />
              <span><strong>My college only</strong><small>Students of your college</small></span>
            </label>
            <label className={`visibility-option ${visibilityAudience === "PLATFORM" ? "selected" : ""}`}>
              <input type="radio" name="resource-visibility" checked={visibilityAudience === "PLATFORM"} onChange={() => setVisibilityAudience("PLATFORM")} />
              <span><strong>Platform</strong><small>Everyone, including other colleges</small></span>
            </label>
            {visibilityAudience === "PLATFORM" ? <p className="visibility-notice">If you change this to Platform, all students of other colleges can also see and download this file. You can change it back at any time.</p> : null}
            {visibilityAudience === "COLLEGE" && visibilityItem.audience === "PLATFORM" ? <p className="visibility-notice">Students of other colleges will no longer see this file.</p> : null}
            {visibilityError ? <p className="visibility-error" role="alert">{visibilityError}</p> : null}
            <div className="visibility-actions">
              <button type="button" className="visibility-cancel" onClick={closeVisibilityPopover} disabled={changeVisibilityMutation.isPending}>Cancel</button>
              <button type="button" className="visibility-confirm" onClick={() => void changeVisibility()} disabled={visibilityAudience === visibilityItem.audience || changeVisibilityMutation.isPending}>
                {changeVisibilityMutation.isPending ? "Changing…" : visibilityAudience === "PLATFORM" ? "Change to Platform" : "Change to My college only"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}

      {dialog ? <div className="semester-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
        <section className="semester-dialog" role="dialog" aria-modal="true" aria-labelledby="semester-dialog-title">
          <div className="semester-dialog-header"><h2 id="semester-dialog-title">{dialog.kind === "add-category" ? "Add category" : dialog.kind === "rename-category" ? "Rename category" : dialog.kind === "remove-category" ? "Remove category" : "Delete file"}</h2><button type="button" aria-label="Close dialog" onClick={closeDialog} disabled={dialogBusy}><X /></button></div>
          <form onSubmit={submitDialog}>
            {dialog.kind === "add-category" || dialog.kind === "rename-category" ? <label className="dialog-field"><span>Category name</span><input autoFocus value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required /></label> : null}
            {dialog.kind === "remove-category" ? <p className="dialog-confirm-copy">Remove <strong>{dialog.category.name}</strong> from this course?</p> : null}
            {dialog.kind === "delete-file" ? <p className="dialog-confirm-copy">Delete <strong>{dialog.item.title}</strong>? This action cannot be undone.</p> : null}
            {dialogError ? <p className="dialog-error" role="alert">{dialogError}</p> : null}
            <div className="semester-dialog-actions"><Button type="button" variant="outline" onClick={closeDialog} disabled={dialogBusy}>Cancel</Button><Button type="submit" variant={dialog.kind === "delete-file" || dialog.kind === "remove-category" ? "destructive" : "default"} disabled={dialogSaveDisabled}>{dialogBusy ? "Saving…" : dialog.kind === "delete-file" ? "Delete file" : dialog.kind === "remove-category" ? "Remove" : "Save"}</Button></div>
          </form>
        </section>
      </div> : null}
    </div>
  );
}
