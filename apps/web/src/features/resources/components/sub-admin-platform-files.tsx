"use client";

import { createPortal } from "react-dom";
import { Download, Eye, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { PaginationBar } from "@/components/pagination-bar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCollegeList, useDepartmentList } from "@/features/academic/hooks";
import { useMe } from "@/features/auth/hooks/use-auth";
import { useChangeResourceVisibility, useResourceList } from "@/features/resources/hooks";
import type { ResourceAudience, ResourceType } from "@/features/resources/types";
import { env } from "@/lib/env";
import { getErrorMessage } from "@/lib/api";
import type { ResourceListItem } from "../types";

interface PlatformFilters {
  search: string;
  collegeId: string;
  departmentId: string;
  resourceType: ResourceType | "";
}

function fileSize(bytes: number | null) {
  if (bytes === null) return "Size unknown";
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1_000))} KB`;
}

function typeLabel(value: string) {
  return value.replaceAll("_", " ");
}

export function SubAdminPlatformFiles() {
  const me = useMe();
  const ownCollegeId = me.data?.profile?.kind === "teacher" ? me.data.profile.college.id : "";
  const [filters, setFilters] = useState<PlatformFilters>({ search: "", collegeId: "", departmentId: "", resourceType: "" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [target, setTarget] = useState<ResourceListItem | null>(null);
  const colleges = useCollegeList({ status: "active" });
  const departments = useDepartmentList({ collegeId: filters.collegeId || undefined, status: "active" });
  const resources = useResourceList({
    audience: "PLATFORM",
    keyword: filters.search.trim() || undefined,
    collegeId: filters.collegeId || undefined,
    departmentId: filters.departmentId || undefined,
    resourceType: filters.resourceType || undefined,
    page,
    pageSize,
  });
  const update = (key: keyof PlatformFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return <section className="portal-page">
    <header className="portal-heading"><h1>Platform files</h1></header>
    <div className="platform-toolbar">
      <label className="platform-search"><span>Search files</span><input aria-label="Search platform files" placeholder="Search files" value={filters.search} onChange={(event) => update("search", event.target.value)} /></label>
      <label><span>College</span><select aria-label="Filter by college" value={filters.collegeId} onChange={(event) => { update("collegeId", event.target.value); update("departmentId", ""); }}><option value="">All colleges</option>{(colleges.data ?? []).map((college) => <option key={college.id} value={college.id}>{college.name}</option>)}</select></label>
      <label><span>Department</span><select aria-label="Filter by department" value={filters.departmentId} onChange={(event) => update("departmentId", event.target.value)}><option value="">All departments</option>{(departments.data ?? []).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
      <label><span>File type</span><select aria-label="Filter by file type" value={filters.resourceType} onChange={(event) => update("resourceType", event.target.value)}><option value="">All file types</option><option value="NOTES">Notes</option><option value="SLIDES">Slides</option><option value="ASSIGNMENT">Assignments</option><option value="QUESTION_BANK">Question banks</option><option value="BOOK">Books</option><option value="OTHER">Other</option></select></label>
    </div>
    {resources.isPending ? <div className="platform-state" aria-label="Loading platform files"><span className="portal-skeleton" /><span className="portal-skeleton" /></div> : null}
    {resources.isError ? <div role="alert" className="platform-state platform-error">{getErrorMessage(resources.error)}<Button size="sm" variant="outline" onClick={() => void resources.refetch()}>Retry</Button></div> : null}
    {!resources.isPending && !resources.isError && resources.data?.items.length === 0 ? <div className="platform-state">No files found.</div> : null}
    {resources.data?.items.length ? <>
      <div className="portal-table platform-table">
        <div className="portal-table-head"><span>File</span><span>Added by</span><span>College</span><span>Date added</span><span>Size</span><span>Actions</span></div>
        {resources.data.items.map((resource) => <PlatformFileRow key={resource.id} resource={resource} canChange={resource.collegeId === ownCollegeId} onChange={() => setTarget(resource)} />)}
      </div>
      <div className="platform-mobile-list">{resources.data.items.map((resource) => <PlatformFileCard key={resource.id} resource={resource} canChange={resource.collegeId === ownCollegeId} onChange={() => setTarget(resource)} />)}</div>
      <PaginationBar
        page={page}
        totalPages={resources.data.totalPages}
        total={resources.data.total}
        pageSize={pageSize}
        isFetching={resources.isFetching}
        onPageChange={setPage}
        onPageSizeChange={(next) => { setPageSize(next); setPage(1); }}
        ariaLabel="Platform files pages"
      />
    </> : null}
    {target ? <VisibilityDialog resource={target} onClose={() => setTarget(null)} /> : null}
  </section>;
}

function PlatformFileRow({ resource, canChange, onChange }: { resource: ResourceListItem; canChange: boolean; onChange: () => void }) {
  return <div className="portal-table-row platform-row">
    <div className="platform-file-cell"><span className={`platform-file-tile ${resource.resourceType.toLowerCase()}`}>{typeLabel(resource.resourceType).slice(0, 4).toUpperCase()}</span><span className="platform-file-copy"><strong>{resource.title}</strong><span className="portal-chip">{typeLabel(resource.resourceType)}</span></span></div>
    <span className="platform-person"><span className="portal-avatar">{resource.uploader.name.charAt(0).toUpperCase()}</span><span><strong>{resource.uploader.name}</strong><small>{resource.uploaderType === "TEACHER" ? "Teacher" : resource.uploaderType === "STUDENT" ? "Student" : "Admin"}</small></span></span>
    <span className="platform-college">{resource.college?.name ?? "—"}</span>
    <time className="platform-date" dateTime={resource.createdAt}>{new Date(resource.createdAt).toLocaleDateString()}</time>
    <span className="platform-size">{fileSize(resource.sizeBytes)}</span>
    <div className="platform-actions"><Button asChild size="icon" variant="ghost" aria-label={`View ${resource.title}`}><Link href={`/resources/${resource.id}`}><Eye /></Link></Button><Button asChild size="icon" variant="ghost" aria-label={`Download ${resource.title}`}><a href={`${env.apiBaseUrl}/resources/${encodeURIComponent(resource.id)}/download`}><Download /></a></Button>{canChange ? <DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="outline" aria-label={`More actions for ${resource.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={onChange}>Change visibility</DropdownMenuItem></DropdownMenuContent></DropdownMenu> : null}</div>
  </div>;
}

function PlatformFileCard({ resource, canChange, onChange }: { resource: ResourceListItem; canChange: boolean; onChange: () => void }) {
  return <article className="platform-mobile-card">
    <div className="platform-mobile-title"><span className="platform-file-tile">{typeLabel(resource.resourceType).slice(0, 4).toUpperCase()}</span><span><strong>{resource.title}</strong><small>{typeLabel(resource.resourceType)}</small></span></div>
    <div className="platform-mobile-meta"><span>Added by</span><strong>{resource.uploader.name}</strong><span className="portal-role-chip">{resource.uploaderType === "TEACHER" ? "Teacher" : resource.uploaderType === "STUDENT" ? "Student" : "Admin"}</span></div>
    <div className="platform-mobile-meta"><span>College</span><strong>{resource.college?.name ?? "—"}</strong></div>
    <div className="platform-mobile-meta"><span>Added</span><strong>{new Date(resource.createdAt).toLocaleDateString()}</strong><span>Size</span><strong>{fileSize(resource.sizeBytes)}</strong></div>
    <div className="platform-mobile-actions"><Button asChild size="sm" variant="outline"><Link href={`/resources/${resource.id}`}><Eye />View</Link></Button><Button asChild size="sm" variant="outline"><a href={`${env.apiBaseUrl}/resources/${encodeURIComponent(resource.id)}/download`}><Download />Download</a></Button>{canChange ? <Button size="sm" variant="outline" onClick={onChange}>Change visibility</Button> : null}</div>
  </article>;
}

function VisibilityDialog({ resource, onClose }: { resource: ResourceListItem; onClose: () => void }) {
  const change = useChangeResourceVisibility();
  const [audience, setAudience] = useState<"COLLEGE" | "PRIVATE">("COLLEGE");
  const [error, setError] = useState("");

  const submit = async () => {
    try {
      await change.mutateAsync({ id: resource.id, audience: audience as ResourceAudience, reason: "Sub Admin changed visibility after reviewing Platform files." });
      toast.success("File visibility changed.");
      onClose();
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  if (typeof document === "undefined") return null;
  return createPortal(<div className="portal-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !change.isPending) onClose(); }}>
    <section className="portal-dialog platform-visibility-dialog" role="dialog" aria-modal="true" aria-labelledby="platform-visibility-title">
      <h2 id="platform-visibility-title">Change visibility</h2>
      <p className="portal-info">{resource.title}</p>
      <label className="platform-dialog-field">New visibility<select value={audience} onChange={(event) => setAudience(event.target.value as typeof audience)}><option value="COLLEGE">My college</option><option value="PRIVATE">Private</option></select></label>
      <p className="platform-visibility-warning">Students of other colleges will no longer see this file.</p>
      {error ? <p className="portal-error" role="alert">{error}</p> : null}
      <div className="portal-dialog-actions"><Button variant="outline" onClick={onClose} disabled={change.isPending}>Cancel</Button><Button className="portal-approve" onClick={() => void submit()} disabled={change.isPending}>{change.isPending ? "Saving…" : "Confirm change"}</Button></div>
    </section>
  </div>, document.body);
}