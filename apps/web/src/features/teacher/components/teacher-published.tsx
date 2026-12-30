"use client";

import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Folder, MoreHorizontal, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/use-auth";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useSessionList } from "@/features/academic/hooks";
import { useFolderGrants, useFolderTree } from "@/features/folders/hooks";
import type { FolderTreeItem } from "@/features/folders/types";
import { useChangeResourceVisibility, useMyResources, useResourceDetail } from "@/features/resources/hooks";
import { deleteTeacherResource } from "@/features/resources/api";
import type { ResourceAudience, ResourceListItem } from "@/features/resources/types";
import { getErrorMessage } from "@/lib/api";
import { buildFolderPathMap, flattenFolderTree, FolderSharingDialog } from "./teacher-folders-panel";

type PublishedFilter = "ALL" | "PERMITTED" | "PLATFORM";

export function TeacherPublished() {
  const me = useMe();
  const canManage = me.data?.profile?.kind === "teacher" && me.data.profile.verificationStatus === "ACTIVE";
  const resources = useMyResources("APPROVED");
  const folderTree = useFolderTree(undefined, canManage);
  const [filter, setFilter] = useState<PublishedFilter>("ALL");
  const [search, setSearch] = useState("");
  const [sharingFolder, setSharingFolder] = useState<FolderTreeItem | null>(null);
  const published = (resources.data ?? []).filter((item) => item.audience === "PERMITTED" || item.audience === "PLATFORM");
  const term = search.trim().toLowerCase();
  const rows = published.filter((item) =>
    (filter === "ALL" || item.audience === filter) &&
    (!term || [item.title, item.course.name, item.department.name].some((value) => value.toLowerCase().includes(term))),
  );
  const flatFolders = flattenFolderTree(folderTree.data ?? []);
  const folderPaths = buildFolderPathMap(flatFolders);
  const sharedFolders = (filter === "ALL" || filter === "PERMITTED")
    ? flatFolders.filter((folder) => {
        const hasGrants = (folder.grantCount ?? 0) > 0;
        const path = (folderPaths.get(folder.id) ?? folder.name).toLowerCase();
        return hasGrants && (!term || path.includes(term));
      })
    : [];
  const totalSharedFolders = flatFolders.filter((folder) => (folder.grantCount ?? 0) > 0).length;
  const groups = [...new Set(rows.map((item) => item.course.name))];

  return <section className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Published</h1></header>
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-lg border bg-card p-1" role="tablist" aria-label="Published file filter">
        {(["ALL", "PERMITTED", "PLATFORM"] as const).map((value) => <button key={value} type="button" role="tab" aria-selected={filter === value} onClick={() => setFilter(value)} className={`rounded-md px-3 py-1.5 text-sm ${filter === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{value === "ALL" ? "All" : value === "PERMITTED" ? "Batches" : "Everyone"}</button>)}
      </div>
      <Input className="min-w-48 flex-1" aria-label="Search published files" placeholder="Search published files" value={search} onChange={(event) => setSearch(event.target.value)} />
    </div>
    {resources.isPending ? <div className="h-28 animate-pulse rounded-xl bg-muted" aria-label="Loading published files" /> : null}
    {resources.isError ? <StatePanel variant="error" title="Could not load published files" description={getErrorMessage(resources.error)} action={<Button type="button" variant="outline" onClick={() => void resources.refetch()}>Retry</Button>} /> : null}
    {!resources.isPending && !resources.isError && published.length === 0 && totalSharedFolders === 0 ? <StatePanel variant="library" title="No published files yet" description="Files you share with batches or publish to everyone appear here." action={<Button asChild variant="outline"><Link href="/my-files">Open My files</Link></Button>} /> : null}
    {!resources.isPending && !resources.isError && (published.length > 0 || totalSharedFolders > 0) && rows.length === 0 && sharedFolders.length === 0 ? <StatePanel variant="search" title="No files match this filter" description="Try clearing your search or switching audience tabs." action={<Button type="button" variant="outline" onClick={() => { setFilter("ALL"); setSearch(""); }}>Clear filters</Button>} /> : null}
    {sharedFolders.length > 0 ? <section className="overflow-hidden rounded-xl border bg-card">
      <h2 className="border-b px-4 py-3 text-sm font-semibold">Shared folders</h2>
      <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_112px_40px] items-center gap-3 bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground md:grid"><span>Folder</span><span className="text-center">Files</span><span className="text-center">Shared with</span><span className="text-center">Updated</span><span /></div>
      {sharedFolders.map((folder) => <PublishedFolderRow key={folder.id} folder={folder} pathLabel={folderPaths.get(folder.id) ?? folder.name} canManage={canManage} onManage={() => setSharingFolder(folder)} />)}
    </section> : null}
    {groups.map((courseName) => <section key={courseName} className="overflow-hidden rounded-xl border bg-card">
      <h2 className="border-b px-4 py-3 text-sm font-semibold">{courseName}</h2>
      <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_112px_40px] items-center gap-3 bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground md:grid"><span>File</span><span className="text-center">Course</span><span className="text-center">Shared with</span><span className="text-center">Date added</span><span /></div>
      {rows.filter((item) => item.course.name === courseName).map((item) => <PublishedRow key={item.id} resource={item} canManage={canManage} />)}
    </section>)}
    {sharingFolder ? <FolderSharingDialog folder={sharingFolder} onClose={() => setSharingFolder(null)} /> : null}
  </section>;
}

function PublishedFolderRow({ folder, pathLabel, canManage, onManage }: {
  folder: FolderTreeItem;
  pathLabel: string;
  canManage: boolean;
  onManage: () => void;
}) {
  const grants = useFolderGrants(folder.id);
  const batchNames = (grants.data ?? []).map((grant) => grant.sessionName);

  return (
    <article className="grid grid-cols-[minmax(0,1fr)_36px] items-center gap-3 border-t px-4 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_112px_40px]">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-[var(--border-c)] bg-[var(--app)] text-[var(--primary-c)]" aria-hidden="true">
          <Folder className="size-4" />
        </span>
        <div className="min-w-0">
          <Link href="/my-files" className="block truncate text-sm font-semibold hover:underline">{pathLabel}</Link>
          <span className="text-xs text-muted-foreground md:hidden">
            {folder.resourceCount} {folder.resourceCount === 1 ? "file" : "files"} · {batchNames.join(", ") || "Shared folder"}
          </span>
        </div>
      </div>
      <span className="hidden text-center text-sm md:block nk-tabular">
        {folder.resourceCount} {folder.resourceCount === 1 ? "file" : "files"}
      </span>
      <span className="hidden flex-wrap justify-center gap-1 md:flex">
        {grants.isPending ? (
          <span className="text-xs text-muted-foreground">Loading…</span>
        ) : batchNames.length ? (
          batchNames.map((name) => (
            <span key={name} className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">{name}</span>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">Shared</span>
        )}
      </span>
      <span className="hidden text-center text-xs text-muted-foreground nk-tabular md:block">
        {new Date(folder.updatedAt).toLocaleDateString()}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" disabled={!canManage} aria-label={`Actions for ${folder.name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onManage}>Manage batches</DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/my-files">Open in My files</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </article>
  );
}

function PublishedRow({ resource, canManage }: { resource: ResourceListItem; canManage: boolean }) {
  const detail = useResourceDetail(resource.id);
  const queryClient = useQueryClient();
  const [audienceAction, setAudienceAction] = useState<"manage" | "private" | "everyone" | null>(null);
  const [error, setError] = useState("");
  const batchNames = detail.data?.grants.map((grant) => grant.sessionName) ?? [];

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
    <article className="grid grid-cols-[minmax(0,1fr)_36px] items-center gap-3 border-t px-4 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_112px_40px]">
      <div className="min-w-0"><Link href={`/resources/${resource.id}`} className="block truncate text-sm font-semibold hover:underline">{resource.title}</Link><span className="text-xs text-muted-foreground md:hidden">{resource.course.name} · {resource.audience === "PLATFORM" ? "Everyone" : batchNames.join(", ") || "Batches"}</span></div>
      <span className="hidden text-center text-sm md:block">{resource.course.name}</span>
      <span className="hidden justify-center gap-1 md:flex">{resource.audience === "PLATFORM" ? <span className="rounded-full bg-[hsl(var(--success-soft))] px-3 py-1 text-xs text-[hsl(var(--success))]">Everyone</span> : detail.isPending ? <span className="text-xs text-muted-foreground">Loading…</span> : batchNames.length ? batchNames.map((name) => <span key={name} className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">{name}</span>) : <span className="text-xs text-muted-foreground">No batches</span>}</span>
      <span className="hidden text-center text-xs text-muted-foreground nk-tabular md:block">{new Date(resource.createdAt).toLocaleDateString()}</span>
      <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" disabled={!canManage} aria-label={`Actions for ${resource.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setAudienceAction("manage")}>Manage batches</DropdownMenuItem>
        {resource.audience !== "PLATFORM" ? <DropdownMenuItem onSelect={() => setAudienceAction("everyone")}>Make visible to everyone</DropdownMenuItem> : null}
        {resource.audience !== "PRIVATE" ? <DropdownMenuItem onSelect={() => setAudienceAction("private")}>Make private</DropdownMenuItem> : null}
        <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => void remove()}>Delete</DropdownMenuItem>
      </DropdownMenuContent></DropdownMenu>
    </article>
    {error ? <p role="alert" className="border-t px-4 py-2 text-xs text-destructive">{error}</p> : null}
    {audienceAction ? <TeacherResourceAudienceDialog resource={resource} initialAction={audienceAction} onClose={() => setAudienceAction(null)} /> : null}
  </>;
}

type AudienceAction = "manage" | "private" | "everyone";

export function ManageBatchesDialog({ resourceId, onClose }: { resourceId: string; onClose: () => void }) {
  const detail = useResourceDetail(resourceId);
  return detail.data ? <TeacherResourceAudienceDialog resource={detail.data} initialAction="manage" onClose={onClose} /> : null;
}

export function TeacherResourceAudienceDialog({ resource, initialAction, onClose, onSaved }: {
  resource: ResourceListItem | ResourceListItem[];
  initialAction: AudienceAction;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const resources = Array.isArray(resource) ? resource : [resource];
  const primaryResource = resources[0]!;
  const detail = useResourceDetail(primaryResource.id);
  const sessions = useSessionList({ departmentId: primaryResource.department.id, status: "active" });
  const change = useChangeResourceVisibility();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmTarget, setConfirmTarget] = useState<"PRIVATE" | "PERMITTED" | "PLATFORM" | null>(
    initialAction === "private" ? "PRIVATE" : initialAction === "everyone" ? "PLATFORM" : null,
  );
  const [error, setError] = useState("");
  const currentAudience: ResourceAudience = detail.data?.audience ?? primaryResource.audience;
  const currentIds = detail.data?.grants.map((grant) => grant.sessionId) ?? [];
  const targetFromSelection = selectedIds.length ? "PERMITTED" : "PRIVATE";
  const selectionChanged = currentAudience !== targetFromSelection || currentIds.length !== selectedIds.length || currentIds.some((id) => !selectedIds.includes(id));
  const pending = change.isPending;

  useEffect(() => {
    if (detail.data) setSelectedIds(detail.data.grants.map((grant) => grant.sessionId));
  }, [detail.data?.id, detail.data?.updatedAt]);

  const saveAudience = async (target: "PRIVATE" | "PERMITTED" | "PLATFORM") => {
    setError("");
    try {
      for (const item of resources) {
        await change.mutateAsync({
          id: item.id,
          audience: target,
          ...(target === "PERMITTED" ? { sessionIds: selectedIds } : {}),
        });
      }
      onSaved?.();
      onClose();
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  const submitBatchSelection = () => {
    if (selectedIds.length === 0 || currentAudience === "PLATFORM") {
      setConfirmTarget(targetFromSelection);
      return;
    }
    void saveAudience("PERMITTED");
  };

  const title = initialAction === "manage"
    ? confirmTarget === "PLATFORM" ? "Make visible to everyone" : confirmTarget === "PRIVATE" ? "Make this file private" : confirmTarget ? "Confirm visibility change" : "Manage batches"
    : confirmTarget === "PLATFORM" ? "Make visible to everyone" : "Make this file private";
  const leavingPlatform = resources.some((item) => item.audience === "PLATFORM") || currentAudience === "PLATFORM";
  const warning = confirmTarget === "PLATFORM"
    ? "Everyone, including students of other colleges, will be able to see and download this file. You can change this again at any time."
    : leavingPlatform && (confirmTarget === "PERMITTED" || confirmTarget === "PRIVATE")
      ? "Students of other colleges will no longer see this file."
      : null;

  if (typeof document === "undefined") return null;
  return createPortal(<div className="fixed inset-0 z-[60] grid place-items-center bg-foreground/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="teacher-audience-title" className="nk-dialog-surface flex max-h-[min(90vh,520px)] w-full max-w-[420px] flex-col overflow-hidden rounded-xl border bg-card shadow-xl max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[85vh] max-sm:max-w-none max-sm:rounded-b-none">
      <header className="flex items-start justify-between gap-3 border-b p-4"><div><h2 id="teacher-audience-title" className="font-semibold">{title}</h2>{!confirmTarget ? <p className="mt-1 text-sm text-muted-foreground">Current visibility: {currentAudience === "PLATFORM" ? "Everyone" : currentAudience === "PERMITTED" ? `Shared: ${detail.data?.grants.map((grant) => grant.sessionName).join(", ") || "Loading batches"}` : "Private"}</p> : null}</div><Button type="button" variant="ghost" size="icon" aria-label="Close visibility dialog" disabled={pending} onClick={onClose}><X /></Button></header>
      {confirmTarget ? <div className="space-y-3 p-4"><p className="text-sm">{confirmTarget === "PRIVATE" ? resources.length === 1 ? "Make this file private?" : `Make these ${resources.length} files private?` : confirmTarget === "PERMITTED" ? "Share this file with the selected batches?" : resources.length === 1 ? "Make this file visible to everyone?" : `Make these ${resources.length} files visible to everyone?`}</p>{warning ? <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">{warning}</p> : null}</div> : <div className="max-h-[220px] min-h-12 overflow-y-auto overflow-x-hidden px-4 py-1">
        {detail.isPending || sessions.isPending ? <div className="h-10 animate-pulse rounded bg-muted" /> : null}
        {!detail.isPending && !sessions.isPending && !sessions.isError && !sessions.data?.length ? <p className="py-4 text-sm text-muted-foreground">No batches found.</p> : null}
        {!detail.isPending && !sessions.isPending ? [...(sessions.data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((session) => <label key={session.id} className="flex min-h-10 cursor-pointer items-center gap-3 border-b last:border-0"><input type="checkbox" checked={selectedIds.includes(session.id)} disabled={pending} onChange={() => setSelectedIds((ids) => ids.includes(session.id) ? ids.filter((id) => id !== session.id) : [...ids, session.id])} className="size-[18px] shrink-0 accent-primary" /><span className="min-w-0 flex-1 truncate text-sm">{session.name}</span></label>) : null}
        {sessions.isError ? <p role="alert" className="py-3 text-sm text-destructive">{getErrorMessage(sessions.error)}</p> : null}
      </div>}
      {error ? <p role="alert" className="mx-4 mb-2 text-sm text-destructive">{error}</p> : null}
      <footer className="mt-auto flex justify-end gap-2 border-t bg-card p-3"><Button type="button" variant="outline" disabled={pending} onClick={() => confirmTarget && initialAction === "manage" ? setConfirmTarget(null) : onClose()}>Cancel</Button>{confirmTarget ? <Button type="button" disabled={pending} onClick={() => void saveAudience(confirmTarget)}>{pending ? "Saving…" : confirmTarget === "PRIVATE" ? "Make private" : confirmTarget === "PERMITTED" ? "Share with batches" : "Make visible to everyone"}</Button> : <Button type="button" disabled={pending || detail.isPending || sessions.isPending || !selectionChanged} onClick={submitBatchSelection}>Save</Button>}</footer>
    </section>
  </div>, document.body);
}