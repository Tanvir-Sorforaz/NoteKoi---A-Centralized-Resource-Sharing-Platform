"use client";

import { AnimatePresence, m } from "motion/react";
import {
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Share2,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useSessionList, useTeacherCourses } from "@/features/academic/hooks";
import {
  useAddFolderGrants,
  useCreateFolder,
  useDeleteFolder,
  useFolderGrants,
  useFolderTree,
  useRemoveFolderGrant,
  useUpdateFolder,
} from "@/features/folders/hooks";
import type { FolderTreeItem } from "@/features/folders/types";
import { fileTileMeta, formatFileSize } from "@/features/resources/format";
import { useMoveResourceToFolder, useMyResources } from "@/features/resources/hooks";
import { useUploadQueue } from "@/features/resources/upload-queue";
import type { ResourceListItem } from "@/features/resources/types";
import { getErrorMessage } from "@/lib/api";
import { motionTokens } from "@/lib/motion";
import { TeacherResourceAudienceDialog } from "./teacher-published";

export function flattenFolderTree(nodes: FolderTreeItem[]): FolderTreeItem[] {
  const result: FolderTreeItem[] = [];
  const seen = new Set<string>();
  const walk = (list: FolderTreeItem[]) => {
    for (const folder of list) {
      if (seen.add(folder.id)) result.push(folder);
      if (folder.children.length > 0) walk(folder.children);
    }
  };
  walk(nodes);
  return result;
}

export function buildFolderPathMap(flat: FolderTreeItem[]): Map<string, string> {
  const byId = new Map(flat.map((f) => [f.id, f]));
  const paths = new Map<string, string>();
  for (const folder of flat) {
    const chain: string[] = [];
    let cursor: FolderTreeItem | undefined = folder;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor.id)) {
      visited.add(cursor.id);
      chain.push(cursor.name);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
    }
    paths.set(folder.id, chain.reverse().join(" / "));
  }
  return paths;
}

function buildBreadcrumb(activeId: string | null, flat: FolderTreeItem[]): FolderTreeItem[] {
  if (!activeId) return [];
  const byId = new Map(flat.map((f) => [f.id, f]));
  const trail: FolderTreeItem[] = [];
  let cursor = byId.get(activeId);
  const visited = new Set<string>();
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    trail.push(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }
  return trail.reverse();
}

/**
 * Full teacher Folders workspace matching Android's `MySpaceScreen` + `MySpaceViewModel`:
 * - Root folders & nested subfolders (`parentId`)
 * - Breadcrumb drill-down + files inside active folder
 * - Upload directly into the open folder (`folderId`)
 * - Rename & delete (both from row menu AND inside open folder)
 * - Share entire folder with student batches (`applyToExisting: true`)
 * - Move file to / unlink from folder without deleting
 * - Fluid, critically damped motion via `motionTokens`
 */
export function TeacherFoldersPanel({ canManage }: { canManage: boolean }) {
  const folderTree = useFolderTree(undefined, canManage);
  const teacherCourses = useTeacherCourses(canManage);
  const createFolder = useCreateFolder();
  const updateFolder = useUpdateFolder();
  const deleteFolder = useDeleteFolder();
  const moveFile = useMoveResourceToFolder();
  const { enqueueUpload } = useUploadQueue();

  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newError, setNewError] = useState("");
  const [editingFolder, setEditingFolder] = useState<FolderTreeItem | null>(null);
  const [renameText, setRenameText] = useState("");
  const [renameError, setRenameError] = useState("");
  const [deletingFolder, setDeletingFolder] = useState<FolderTreeItem | null>(null);
  const [sharingFolder, setSharingFolder] = useState<FolderTreeItem | null>(null);
  const [movingResource, setMovingResource] = useState<ResourceListItem | null>(null);
  const [audienceDialog, setAudienceDialog] = useState<{
    resource: ResourceListItem;
    action: "manage" | "private" | "everyone";
  } | null>(null);

  // Upload directly into open folder
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploadCourseId, setUploadCourseId] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const flatFolders = useMemo(() => flattenFolderTree(folderTree.data ?? []), [folderTree.data]);
  const folderPaths = useMemo(() => buildFolderPathMap(flatFolders), [flatFolders]);
  const breadcrumb = useMemo(() => buildBreadcrumb(activeFolderId, flatFolders), [activeFolderId, flatFolders]);
  const activeFolder = activeFolderId ? flatFolders.find((f) => f.id === activeFolderId) ?? null : null;

  const visibleFolders = useMemo(() => {
    if (!activeFolderId) return folderTree.data ?? [];
    return flatFolders.filter((f) => f.parentId === activeFolderId);
  }, [activeFolderId, flatFolders, folderTree.data]);

  const folderResources = useMyResources(undefined, activeFolderId ?? undefined, Boolean(activeFolderId && canManage));
  const courses = teacherCourses.data ?? [];

  const navigateToFolder = (nextId: string | null) => {
    if (nextId === activeFolderId) return;
    if (nextId === null) {
      setNavDirection(-1);
    } else if (breadcrumb.some((item) => item.id === nextId)) {
      setNavDirection(-1);
    } else {
      setNavDirection(1);
    }
    setActiveFolderId(nextId);
  };

  const openUploadDialog = () => {
    setUploadError("");
    setUploadTitle("");
    setUploadTags("");
    setUploadFile(null);
    setUploadCourseId(courses[0]?.id ?? "");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setUploadOpen(true);
  };

  const submitFolderUpload = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeFolder || !uploadFile) return;
    const selectedCourse = courses.find((c) => c.id === uploadCourseId);
    if (!selectedCourse) {
      setUploadError("Select one of your courses first.");
      return;
    }
    setUploadError("");
    enqueueUpload(
      {
        title: uploadTitle.trim(),
        description: "",
        tags: uploadTags,
        resourceType: "OTHER",
        courseId: selectedCourse.courseId,
        semesterCourseId: selectedCourse.id,
        categoryId: "",
        audience: "PRIVATE",
        folderId: activeFolder.id,
      },
      uploadFile,
    );
    setUploadOpen(false);
  };

  const submitNewFolder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setNewError("");
    try {
      await createFolder.mutateAsync({
        name: trimmed,
        ...(activeFolderId ? { parentId: activeFolderId } : {}),
      });
      setNewName("");
      setNewDialogOpen(false);
    } catch (error) {
      setNewError(getErrorMessage(error));
    }
  };

  const submitRename = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingFolder) return;
    const trimmed = renameText.trim();
    if (!trimmed) return;
    setRenameError("");
    try {
      await updateFolder.mutateAsync({ id: editingFolder.id, input: { name: trimmed } });
      setEditingFolder(null);
    } catch (error) {
      setRenameError(getErrorMessage(error));
    }
  };

  const confirmDelete = async () => {
    if (!deletingFolder) return;
    try {
      await deleteFolder.mutateAsync(deletingFolder.id);
      if (activeFolderId === deletingFolder.id) {
        navigateToFolder(deletingFolder.parentId);
      }
      setDeletingFolder(null);
    } catch {
      setDeletingFolder(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Breadcrumb + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex min-w-0 flex-wrap items-center gap-1 text-[14px]" aria-label="Folder path">
          <button
            type="button"
            onClick={() => navigateToFolder(null)}
            className="rounded-lg px-2 py-1 font-semibold text-[var(--ink)] transition-[transform,colors] duration-[120ms] hover:bg-[var(--app)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
          >
            All folders
          </button>
          {breadcrumb.map((node, index) => {
            const isCurrent = index === breadcrumb.length - 1;
            return (
              <span key={node.id} className="inline-flex min-w-0 items-center gap-1">
                <ChevronRight className="size-3.5 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => navigateToFolder(node.id)}
                  aria-current={isCurrent ? "location" : undefined}
                  className={
                    isCurrent
                      ? "max-w-[200px] truncate rounded-lg bg-[var(--app)] px-2.5 py-1 font-semibold text-[var(--primary-c)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                      : "max-w-[180px] truncate rounded-lg px-2 py-1 font-semibold text-[var(--ink)] transition-[transform,colors] duration-[120ms] hover:bg-[var(--app)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                  }
                >
                  {node.name}
                </button>
              </span>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          {activeFolder ? (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!canManage}
                onClick={() => setSharingFolder(activeFolder)}
                className="transition-transform duration-[120ms] active:scale-[0.97]"
              >
                <Share2 className="size-4" aria-hidden="true" />
                Share folder
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!canManage || courses.length === 0}
                title={courses.length === 0 ? "Add a course in the Courses tab first" : undefined}
                onClick={openUploadDialog}
                className="transition-transform duration-[120ms] active:scale-[0.97]"
              >
                <UploadCloud className="size-4" aria-hidden="true" />
                Upload here
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={!canManage}
                    aria-label={`More actions for ${activeFolder.name}`}
                    className="size-9"
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" collisionPadding={8}>
                  <DropdownMenuItem
                    onSelect={() => {
                      setRenameText(activeFolder.name);
                      setRenameError("");
                      setEditingFolder(activeFolder);
                    }}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                    Rename folder
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setDeletingFolder(activeFolder)}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Delete folder
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : null}
          <Button
            type="button"
            size="sm"
            disabled={!canManage}
            onClick={() => {
              setNewName("");
              setNewError("");
              setNewDialogOpen(true);
            }}
            className="transition-transform duration-[120ms] active:scale-[0.97]"
          >
            <FolderPlus className="size-4" aria-hidden="true" />
            {activeFolder ? "New subfolder" : "New folder"}
          </Button>
        </div>
      </div>

      {/* Spatial drill-down transition */}
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={activeFolderId ?? "root"}
          initial={{ opacity: 0, x: navDirection * 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: navDirection * -8 }}
          transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
          className="space-y-4"
        >
          {folderTree.isPending ? (
            <div className="bs-panel space-y-2 p-5" role="status" aria-label="Loading folders">
              <div className="bs-skeleton h-12 w-full rounded-xl" />
              <div className="bs-skeleton h-12 w-full rounded-xl" />
            </div>
          ) : null}

          {folderTree.isError ? (
            <StatePanel
              variant="error"
              title="Couldn't load folders"
              description={getErrorMessage(folderTree.error)}
              action={
                <Button type="button" variant="secondary" onClick={() => void folderTree.refetch()}>
                  Retry
                </Button>
              }
            />
          ) : null}

          {!folderTree.isPending && !folderTree.isError && visibleFolders.length === 0 && !activeFolder ? (
            <StatePanel
              variant="folder"
              title="No folders yet"
              description="Create personal folders to organize your uploads across courses and share whole folders with batches."
              action={
                <Button
                  type="button"
                  disabled={!canManage}
                  onClick={() => {
                    setNewName("");
                    setNewError("");
                    setNewDialogOpen(true);
                  }}
                >
                  <FolderPlus className="size-4" aria-hidden="true" />
                  New folder
                </Button>
              }
            />
          ) : null}

          {/* Folders / Subfolders list */}
          {visibleFolders.length > 0 ? (
            <section className="bs-panel overflow-hidden" aria-label={activeFolder ? "Subfolders" : "Personal folders"}>
              <div className="flex items-center justify-between border-b border-[var(--border-c)] px-5 py-2.5 text-[12.5px] font-semibold text-[var(--text-3)]">
                <span>{activeFolder ? "Subfolders" : "Folders"}</span>
                <span className="tnum">{visibleFolders.length}</span>
              </div>
              <ul className="divide-y divide-[var(--border-c)]">
                {visibleFolders.map((folder) => (
                  <li
                    key={folder.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition-colors duration-[120ms] hover:bg-[var(--app)]"
                  >
                    <button
                      type="button"
                      onClick={() => navigateToFolder(folder.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left transition-transform duration-[120ms] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] border border-[var(--border-c)] bg-[var(--app)] text-[var(--primary-c)]">
                        <Folder className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-[var(--ink)]">
                          {folder.name}
                        </span>
                        <span className="block text-[12.5px] text-[var(--text-3)] tnum">
                          {folder.resourceCount} {folder.resourceCount === 1 ? "file" : "files"}
                          {folder.childCount > 0
                            ? ` · ${folder.childCount} ${folder.childCount === 1 ? "subfolder" : "subfolders"}`
                            : ""}
                        </span>
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={!canManage}
                        onClick={() => setSharingFolder(folder)}
                        className="transition-transform duration-[120ms] active:scale-[0.97]"
                      >
                        <Share2 className="size-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Share</span>
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={!canManage}
                            aria-label={`Folder actions for ${folder.name}`}
                          >
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" collisionPadding={8}>
                          <DropdownMenuItem onSelect={() => navigateToFolder(folder.id)}>
                            <FolderOpen className="size-4" aria-hidden="true" />
                            Open
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setSharingFolder(folder)}>
                            <Share2 className="size-4" aria-hidden="true" />
                            Share with batches
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              setRenameText(folder.name);
                              setRenameError("");
                              setEditingFolder(folder);
                            }}
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                            Rename
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onSelect={() => setDeletingFolder(folder)}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Files inside active folder */}
          {activeFolder ? (
            <section className="bs-panel overflow-hidden" aria-label={`Files in ${activeFolder.name}`}>
              <div className="flex items-center justify-between border-b border-[var(--border-c)] px-5 py-2.5 text-[12.5px] font-semibold text-[var(--text-3)]">
                <span>Files in {activeFolder.name}</span>
                {folderResources.data ? (
                  <span className="tnum">
                    {folderResources.data.length} {folderResources.data.length === 1 ? "file" : "files"}
                  </span>
                ) : null}
              </div>

              {folderResources.isPending ? (
                <div className="space-y-2 p-5" role="status">
                  <div className="bs-skeleton h-10 w-full rounded-lg" />
                  <div className="bs-skeleton h-10 w-full rounded-lg" />
                </div>
              ) : null}

              {folderResources.isError ? (
                <div className="flex items-center justify-between gap-2 p-5 text-[14px] text-destructive">
                  <span>{getErrorMessage(folderResources.error)}</span>
                  <Button type="button" variant="secondary" size="sm" onClick={() => void folderResources.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : null}

              {!folderResources.isPending && !folderResources.isError && (folderResources.data?.length ?? 0) === 0 ? (
                <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
                  <p className="max-w-md text-[14px] text-[var(--text-2)]">
                    This folder has no files yet. Upload directly into <strong>{activeFolder.name}</strong> or move an existing file from the <strong>Courses</strong> tab.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={!canManage || courses.length === 0}
                      onClick={openUploadDialog}
                    >
                      <UploadCloud className="size-4" aria-hidden="true" />
                      Upload here
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canManage}
                      onClick={() => {
                        setNewName("");
                        setNewError("");
                        setNewDialogOpen(true);
                      }}
                    >
                      <FolderPlus className="size-4" aria-hidden="true" />
                      New subfolder
                    </Button>
                  </div>
                </div>
              ) : null}

              {!folderResources.isPending && !folderResources.isError && (folderResources.data?.length ?? 0) > 0 ? (
                <ul className="divide-y divide-[var(--border-c)]">
                  {folderResources.data?.map((resource) => {
                    const tile = fileTileMeta(resource.mimeType);
                    return (
                      <li
                        key={resource.id}
                        className="flex items-center justify-between gap-3 px-5 py-3 transition-colors duration-[120ms] hover:bg-[var(--app)]"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span className="inline-flex h-7 min-w-[44px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-2)]">
                            {tile.label}
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/resources/${resource.id}`}
                              className="block truncate text-[14.5px] font-semibold text-[var(--ink)] hover:text-[var(--primary-c)] hover:underline"
                            >
                              {resource.title}
                            </Link>
                            <p className="truncate text-[12.5px] text-[var(--text-3)] tnum">
                              {resource.course.name} · {formatFileSize(resource.sizeBytes)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Badge variant="outline">
                            {resource.audience === "PLATFORM"
                              ? "Everyone"
                              : resource.audience === "PERMITTED"
                                ? "Shared"
                                : "Private"}
                          </Badge>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${resource.title}`}>
                                <MoreHorizontal className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" collisionPadding={8}>
                              <DropdownMenuItem asChild>
                                <Link href={`/resources/${resource.id}`}>Open details</Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => setAudienceDialog({ resource, action: "manage" })}>
                                Share with batches
                              </DropdownMenuItem>
                              {resource.audience !== "PLATFORM" ? (
                                <DropdownMenuItem onSelect={() => setAudienceDialog({ resource, action: "everyone" })}>
                                  Make visible to everyone
                                </DropdownMenuItem>
                              ) : null}
                              {resource.audience !== "PRIVATE" ? (
                                <DropdownMenuItem onSelect={() => setAudienceDialog({ resource, action: "private" })}>
                                  Make private
                                </DropdownMenuItem>
                              ) : null}
                              <DropdownMenuItem onSelect={() => setMovingResource(resource)}>
                                Move to another folder
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onSelect={() => void moveFile.mutateAsync({ id: resource.id, folderId: null })}
                              >
                                Remove from folder
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </section>
          ) : null}
        </m.div>
      </AnimatePresence>

      {/* New Folder / Subfolder Dialog */}
      <AnimatedModal
        open={newDialogOpen}
        onClose={() => !createFolder.isPending && setNewDialogOpen(false)}
        titleId="new-folder-title"
        title={activeFolder ? `New subfolder in ${activeFolder.name}` : "New personal folder"}
      >
        <form className="space-y-4" onSubmit={(event) => void submitNewFolder(event)}>
          <label className="block space-y-1 text-sm">
            {activeFolder ? "Subfolder name" : "Folder name"}
            <Input
              required
              maxLength={120}
              autoFocus
              placeholder={activeFolder ? "e.g. Week 1 Slides" : "e.g. Midterm Prep"}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
          </label>
          {newError ? <p role="alert" className="text-sm text-destructive">{newError}</p> : null}
          <footer className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setNewDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createFolder.isPending || !newName.trim()}>
              {createFolder.isPending ? "Creating…" : "Create"}
            </Button>
          </footer>
        </form>
      </AnimatedModal>

      {/* Rename Folder Dialog */}
      <AnimatedModal
        open={Boolean(editingFolder)}
        onClose={() => !updateFolder.isPending && setEditingFolder(null)}
        titleId="rename-folder-title"
        title="Rename folder"
      >
        <form className="space-y-4" onSubmit={(event) => void submitRename(event)}>
          <label className="block space-y-1 text-sm">
            New folder name
            <Input
              required
              maxLength={120}
              autoFocus
              value={renameText}
              onChange={(event) => setRenameText(event.target.value)}
            />
          </label>
          {renameError ? <p role="alert" className="text-sm text-destructive">{renameError}</p> : null}
          <footer className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setEditingFolder(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateFolder.isPending || !renameText.trim()}>
              {updateFolder.isPending ? "Saving…" : "Rename"}
            </Button>
          </footer>
        </form>
      </AnimatedModal>

      {/* Delete Folder Confirmation */}
      <AnimatedModal
        open={Boolean(deletingFolder)}
        onClose={() => !deleteFolder.isPending && setDeletingFolder(null)}
        titleId="delete-folder-title"
        title="Delete folder"
      >
        <p className="text-sm text-muted-foreground">
          Delete <strong>{deletingFolder?.name}</strong>? Uploads in this folder will not be deleted; they will simply become unassigned.
        </p>
        <footer className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setDeletingFolder(null)}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" disabled={deleteFolder.isPending} onClick={() => void confirmDelete()}>
            {deleteFolder.isPending ? "Deleting…" : "Delete"}
          </Button>
        </footer>
      </AnimatedModal>

      {/* Upload Directly into Folder */}
      <AnimatedModal
        open={uploadOpen && Boolean(activeFolder)}
        onClose={() => setUploadOpen(false)}
        titleId="folder-upload-title"
        title={`Upload to ${activeFolder?.name ?? "folder"}`}
      >
        <form className="space-y-3" onSubmit={submitFolderUpload}>
          <label className="block space-y-1 text-sm">
            Course
            <Select required value={uploadCourseId} onChange={(event) => setUploadCourseId(event.target.value)}>
              <option value="">Select a course</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.courseName} (Semester {course.semesterNumber})
                </option>
              ))}
            </Select>
          </label>
          <label className="block space-y-1 text-sm">
            Title
            <Input
              required
              minLength={3}
              maxLength={200}
              value={uploadTitle}
              onChange={(event) => setUploadTitle(event.target.value)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            File
            <Input
              ref={fileInputRef}
              type="file"
              required
              accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg"
              onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            Tags
            <Input
              maxLength={320}
              placeholder="Comma-separated"
              value={uploadTags}
              onChange={(event) => setUploadTags(event.target.value)}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Starts as Private, uploads in the background, and is placed inside <strong>{activeFolder?.name}</strong>.
          </p>
          {uploadError ? <p role="alert" className="text-sm text-destructive">{uploadError}</p> : null}
          <footer className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!uploadFile || !uploadCourseId}>
              Upload
            </Button>
          </footer>
        </form>
      </AnimatedModal>

      {/* Folder Sharing Dialog (matches Android FolderSharingBottomSheet) */}
      {sharingFolder ? (
        <FolderSharingDialog folder={sharingFolder} onClose={() => setSharingFolder(null)} />
      ) : null}

      {/* Move Single File Dialog */}
      {movingResource ? (
        <FolderPickerDialog
          title={`Move “${movingResource.title}”`}
          folders={flatFolders}
          folderPaths={folderPaths}
          onSelect={async (targetFolderId) => {
            await moveFile.mutateAsync({ id: movingResource.id, folderId: targetFolderId });
            setMovingResource(null);
          }}
          onClose={() => setMovingResource(null)}
        />
      ) : null}

      {/* Share / Change Visibility of Individual File Inside Folder */}
      {audienceDialog ? (
        <TeacherResourceAudienceDialog
          resource={audienceDialog.resource}
          initialAction={audienceDialog.action}
          onClose={() => setAudienceDialog(null)}
        />
      ) : null}
    </div>
  );
}

function AnimatedModal({
  open,
  onClose,
  titleId,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  titleId: string;
  title: string;
  children: React.ReactNode;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionTokens.duration.micro, ease: motionTokens.ease.out }}
          className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <m.section
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 4 }}
            transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
            className="w-full max-w-[440px] rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-5 shadow-[var(--shadow-elevated)]"
          >
            <header className="mb-4 flex items-center justify-between gap-2">
              <h2 id={titleId} className="truncate font-display text-lg font-bold text-[var(--ink)]">
                {title}
              </h2>
              <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
                <X className="size-4" />
              </Button>
            </header>
            {children}
          </m.section>
        </m.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export function FolderSharingDialog({
  folder,
  onClose,
}: {
  folder: FolderTreeItem;
  onClose: () => void;
}) {
  const grants = useFolderGrants(folder.id);
  const sessions = useSessionList({ status: "active" }, true);
  const addGrants = useAddFolderGrants();
  const removeGrant = useRemoveFolderGrant();
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [error, setError] = useState("");

  const grantedIds = useMemo(() => new Set((grants.data ?? []).map((g) => g.sessionId)), [grants.data]);
  const availableSessions = useMemo(
    () => (sessions.data ?? []).filter((s) => !grantedIds.has(s.id)),
    [sessions.data, grantedIds],
  );

  const toggle = (sessionId: string) => {
    setSelectedSessionIds((prev) =>
      prev.includes(sessionId) ? prev.filter((id) => id !== sessionId) : [...prev, sessionId],
    );
  };

  const submit = async () => {
    if (selectedSessionIds.length === 0) return;
    setError("");
    try {
      await addGrants.mutateAsync({
        folderId: folder.id,
        input: { sessionIds: selectedSessionIds, applyToExisting: true },
      });
      setSelectedSessionIds([]);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: motionTokens.duration.micro, ease: motionTokens.ease.out }}
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !addGrants.isPending) onClose();
      }}
    >
      <m.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-folder-title"
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
        className="flex max-h-[85vh] w-full max-w-[480px] flex-col rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-5 shadow-[var(--shadow-elevated)]"
      >
        <header className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 id="share-folder-title" className="truncate font-display text-lg font-bold text-[var(--ink)]">
              Share “{folder.name}”
            </h2>
            <p className="text-xs text-[var(--text-3)]">
              Applies to existing and new files in this folder from the same college and department.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto py-2">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-3)]">
              Currently shared with
            </h3>
            {grants.isPending ? <p className="text-sm text-[var(--text-3)]">Loading batches…</p> : null}
            {!grants.isPending && (grants.data?.length ?? 0) === 0 ? (
              <p className="rounded-xl bg-[var(--app)] px-3.5 py-2.5 text-sm text-[var(--text-2)]">
                Private folder — only you can see it unless you share individual files.
              </p>
            ) : null}
            <ul className="space-y-1.5">
              {grants.data?.map((grant) => (
                <li
                  key={grant.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-c)] bg-[var(--app)]/60 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 truncate">
                    <strong>{grant.sessionName}</strong>{" "}
                    <span className="text-xs text-[var(--text-3)]">· {grant.departmentName}</span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={removeGrant.isPending}
                    onClick={() => void removeGrant.mutateAsync({ folderId: folder.id, sessionId: grant.sessionId })}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 border-t border-[var(--border-c)] pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-3)]">
              Add batches
            </h3>
            {sessions.isPending ? <p className="text-sm text-[var(--text-3)]">Loading sessions…</p> : null}
            {!sessions.isPending && availableSessions.length === 0 ? (
              <p className="text-sm text-[var(--text-3)]">All active batches already have access.</p>
            ) : null}
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {availableSessions.map((session) => {
                const checked = selectedSessionIds.includes(session.id);
                return (
                  <li key={session.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-c)] px-3 py-2 text-sm transition-colors hover:bg-[var(--app)]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(session.id)}
                        className="size-4 accent-[var(--primary-c)]"
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {session.name}{" "}
                        <span className="text-xs text-[var(--text-3)]">· {session.departmentName}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </div>

        <footer className="mt-3 flex justify-end gap-2 border-t border-[var(--border-c)] pt-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Done
          </Button>
          <Button
            type="button"
            disabled={selectedSessionIds.length === 0 || addGrants.isPending}
            onClick={() => void submit()}
          >
            {addGrants.isPending ? "Sharing…" : `Share (${selectedSessionIds.length})`}
          </Button>
        </footer>
      </m.section>
    </m.div>,
    document.body,
  );
}

export function FolderPickerDialog({
  title,
  folders,
  folderPaths,
  onSelect,
  onClose,
}: {
  title: string;
  folders: FolderTreeItem[];
  folderPaths: Map<string, string>;
  onSelect: (folderId: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);

  const pick = async (folderId: string | null) => {
    setSaving(true);
    try {
      await onSelect(folderId);
    } finally {
      setSaving(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: motionTokens.duration.micro, ease: motionTokens.ease.out }}
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <m.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="folder-picker-title"
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
        className="flex max-h-[80vh] w-full max-w-[420px] flex-col rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-5 shadow-[var(--shadow-elevated)]"
      >
        <header className="mb-3 flex items-center justify-between">
          <h2 id="folder-picker-title" className="truncate font-display text-lg font-bold text-[var(--ink)]">
            {title}
          </h2>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </header>

        <div className="flex-1 space-y-1.5 overflow-y-auto py-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => void pick(null)}
            className="flex w-full items-center gap-2.5 rounded-xl border border-dashed border-[var(--control)] px-3 py-2.5 text-left text-sm font-medium transition-[transform,colors] duration-[120ms] hover:bg-[var(--app)] active:scale-[0.99]"
          >
            <X className="size-4 text-[var(--text-3)]" aria-hidden="true" />
            <span>No folder (unassigned)</span>
          </button>
          {folders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              disabled={saving}
              onClick={() => void pick(folder.id)}
              className="flex w-full items-center gap-2.5 rounded-xl border border-[var(--border-c)] px-3 py-2.5 text-left text-sm transition-[transform,colors] duration-[120ms] hover:bg-[var(--app)] active:scale-[0.99]"
            >
              <Folder className="size-4 shrink-0 text-[var(--primary-c)]" aria-hidden="true" />
              <span className="truncate font-medium">
                {folderPaths.get(folder.id) ?? folder.name}
              </span>
            </button>
          ))}
        </div>

        <footer className="mt-3 flex justify-end border-t border-[var(--border-c)] pt-3">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
        </footer>
      </m.section>
    </m.div>,
    document.body,
  );
}
