"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, Eye } from "lucide-react";
import { PaginationBar } from "@/components/pagination-bar";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCollegeList, useDepartmentList } from "@/features/academic/hooks";
import { useTeacherPlatformResources } from "@/features/resources/hooks";
import type { ResourceType } from "@/features/resources/types";
import { env } from "@/lib/env";
import { getErrorMessage } from "@/lib/api";

const gridColumns = "md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_104px_76px_112px]";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function fileType(type: string) {
  return type.toLowerCase().includes("pdf") ? "PDF" : type.toLowerCase().includes("presentation") ? "PPTX" : type.toLowerCase().includes("word") ? "DOCX" : "FILE";
}

function fileSize(bytes: number | null) {
  if (bytes === null) return "—";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function TeacherPlatformFiles() {
  const [filters, setFilters] = useState({ search: "", collegeId: "", departmentId: "", resourceType: "" as ResourceType | "" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const colleges = useCollegeList({ status: "active" });
  const departments = useDepartmentList({ collegeId: filters.collegeId || undefined, status: "active" });
  const resources = useTeacherPlatformResources({
    keyword: filters.search.trim() || undefined,
    collegeId: filters.collegeId || undefined,
    departmentId: filters.departmentId || undefined,
    resourceType: filters.resourceType || undefined,
    page,
    pageSize,
  });
  const update = (key: keyof typeof filters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return <section className="space-y-4">
    <h1 className="text-2xl font-semibold">Platform files</h1>
    <div className="flex flex-wrap gap-2">
      <Input className="min-w-52 flex-1" aria-label="Search platform files" placeholder="Search platform files" value={filters.search} onChange={(event) => update("search", event.target.value)} />
      <select aria-label="Filter by college" className="h-9 min-w-36 rounded-lg border bg-background px-3 text-sm" value={filters.collegeId} onChange={(event) => { update("collegeId", event.target.value); update("departmentId", ""); }}><option value="">All colleges</option>{(colleges.data ?? []).map((college) => <option key={college.id} value={college.id}>{college.name}</option>)}</select>
      <select aria-label="Filter by department" className="h-9 min-w-36 rounded-lg border bg-background px-3 text-sm" value={filters.departmentId} onChange={(event) => update("departmentId", event.target.value)}><option value="">All departments</option>{(departments.data ?? []).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select>
      <select aria-label="Filter by file type" className="h-9 min-w-32 rounded-lg border bg-background px-3 text-sm" value={filters.resourceType} onChange={(event) => update("resourceType", event.target.value)}><option value="">All file types</option><option value="NOTES">Notes</option><option value="SLIDES">Slides</option><option value="ASSIGNMENT">Assignments</option><option value="QUESTION_BANK">Question banks</option><option value="BOOK">Books</option><option value="OTHER">Other</option></select>
    </div>
    {resources.isPending ? <div className="space-y-2 rounded-xl border bg-card p-4" aria-label="Loading platform files"><div className="h-9 animate-pulse rounded bg-muted" /><div className="h-9 animate-pulse rounded bg-muted" /></div> : null}
    {resources.isError ? <StatePanel variant="error" title="Could not load platform files" description={getErrorMessage(resources.error)} action={<Button type="button" variant="outline" onClick={() => void resources.refetch()}>Retry</Button>} /> : null}
    {!resources.isPending && !resources.isError && resources.data?.items.length === 0 ? <StatePanel variant="search" title="No platform files found" description="Try broadening your college, department, or file-type filters." action={<Button type="button" variant="outline" onClick={() => setFilters({ search: "", collegeId: "", departmentId: "", resourceType: "" })}>Clear filters</Button>} /> : null}
    {resources.data?.items.length ? <div className="overflow-hidden rounded-xl border bg-card">
      <div className={`hidden ${gridColumns} items-center gap-3 bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground md:grid`}><span>File</span><span className="text-center">Added by</span><span className="text-center">College</span><span className="text-center">Date added</span><span className="text-center">Size</span><span className="text-center">Actions</span></div>
      {resources.data.items.map((resource) => <article key={resource.id} className={`grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 border-t px-4 py-3 ${gridColumns}`}>
        <span className="grid size-10 place-items-center rounded-lg bg-muted text-xs font-bold text-primary md:hidden">{fileType(resource.mimeType ?? "")}</span>
        <div className="min-w-0 md:col-start-1"><Link href={`/resources/${resource.id}`} className="block truncate text-sm font-semibold hover:underline">{resource.title}</Link><span className="text-xs text-muted-foreground md:hidden">{resource.course.name}, {resource.college?.name ?? "College"}</span></div>
        <div className="hidden items-center justify-center gap-2 md:flex"><span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-semibold">{initials(resource.uploader.name)}</span><span className="min-w-0 truncate text-sm">{resource.uploader.name}<small className="block text-xs text-muted-foreground">Teacher</small></span></div>
        <span className="hidden truncate text-center text-sm md:block">{resource.college?.name ?? "—"}</span>
        <span className="hidden text-center text-xs text-muted-foreground nk-tabular md:block">{new Date(resource.createdAt).toLocaleDateString()}</span>
        <span className="hidden text-center text-xs text-muted-foreground nk-tabular md:block">{fileSize(resource.sizeBytes)}</span>
        <div className="flex items-center justify-end gap-1 md:justify-center"><Button asChild size="icon" variant="ghost" aria-label={`View ${resource.title}`}><Link href={`/resources/${resource.id}`}><Eye /></Link></Button><Button asChild size="icon" variant="ghost" aria-label={`Download ${resource.title}`}><a href={`${env.apiBaseUrl}/resources/${encodeURIComponent(resource.id)}/download`}><Download /></a></Button></div>
      </article>)}
    </div> : null}
    {resources.data && resources.data.total > 0 ? (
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
    ) : null}
  </section>;
}