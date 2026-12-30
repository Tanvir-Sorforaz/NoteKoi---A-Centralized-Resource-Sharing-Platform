"use client";

import {
  ArrowRight,
  BookOpen,
  Building2,
  ChevronRight,
  Layers,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { cn } from "@/lib/utils";
import { useCollegeDetail, useCollegeList, useCourseList } from "../hooks";
import type { CollegeView, CourseView } from "../types";

/**
 * Guest-safe public tree explorer: College → Department → Course.
 * Backed only by public/optionalAuth endpoints (`GET /colleges`,
 * `GET /colleges/:id`, `GET /courses?departmentId=&status=active`).
 */
export function PublicCollegesExplorer() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim());
  const [expandedCollegeIds, setExpandedCollegeIds] = useState<Set<string>>(() => new Set());
  const hasAutoExpandedRef = useRef(false);

  const colleges = useCollegeList({
    status: "active",
    search: debouncedSearch || undefined,
  });

  // Auto-expand the first college once on initial load only (never re-open after user collapses)
  useEffect(() => {
    if (hasAutoExpandedRef.current) return;
    const first = colleges.data?.[0];
    if (first && !debouncedSearch) {
      hasAutoExpandedRef.current = true;
      setExpandedCollegeIds(new Set([first.id]));
    }
  }, [colleges.data, debouncedSearch]);

  const toggleCollege = (id: string) => {
    setExpandedCollegeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allExpanded = Boolean(
    colleges.data &&
      colleges.data.length > 0 &&
      colleges.data.every((college) => expandedCollegeIds.has(college.id)),
  );

  const toggleAll = () => {
    if (!colleges.data) return;
    if (allExpanded) {
      setExpandedCollegeIds(new Set());
    } else {
      setExpandedCollegeIds(new Set(colleges.data.map((college) => college.id)));
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[44px]">
            Colleges
          </h1>
          <p className="max-w-2xl text-[16px] leading-[1.55] text-[var(--text-2)] sm:text-[17px]">
            Browse the full academic tree — colleges, their departments, and the courses they provide.
          </p>
        </div>
        <Button asChild variant="secondary" size="sm" className="self-start shrink-0 sm:self-end">
          <Link href="/search">Browse public resources</Link>
        </Button>
      </header>

      <section className="bs-panel p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[var(--text-3)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search colleges by name…"
            aria-label="Search colleges"
            className="bs-search-input pr-10"
          />
          {search ? (
            <button
              type="button"
              aria-label="Clear college search"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-[var(--text-3)] transition-[transform,colors] duration-100 hover:bg-[var(--app)] hover:text-[var(--ink)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </section>

      {colleges.isPending ? (
        <section className="bs-panel p-5" role="status" aria-label="Loading colleges">
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="bs-skeleton size-5 rounded-md" />
                <div className="bs-skeleton size-9 rounded-[12px]" />
                <div className="flex-1 space-y-1.5">
                  <div className="bs-skeleton h-4 w-1/3" />
                  <div className="bs-skeleton h-3 w-1/5" />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {colleges.isError ? (
        <StatePanel
          variant="error"
          title="Couldn't load colleges"
          description="Check your connection and try again."
          action={
            <Button type="button" variant="secondary" onClick={() => void colleges.refetch()}>
              Retry
            </Button>
          }
        />
      ) : null}

      {!colleges.isPending && !colleges.isError && colleges.data?.length === 0 ? (
        <StatePanel
          variant={debouncedSearch ? "search" : "library"}
          title={debouncedSearch ? "No matching colleges" : "No colleges yet"}
          description={
            debouncedSearch
              ? `No college matched “${debouncedSearch}”. Try a shorter keyword.`
              : "Active colleges will appear here as soon as they are added."
          }
          action={
            debouncedSearch ? (
              <Button type="button" variant="secondary" onClick={() => setSearch("")}>
                Clear search
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {!colleges.isPending && !colleges.isError && colleges.data && colleges.data.length > 0 ? (
        <section className="bs-panel overflow-hidden" aria-label="Colleges tree">
          <div className="flex items-center justify-between border-b border-[var(--border-c)] px-5 py-3 text-[13px] font-semibold text-[var(--text-3)]">
            <span className="tnum">
              {colleges.data.length} {colleges.data.length === 1 ? "college" : "colleges"}
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-[var(--primary-c)] transition-colors hover:bg-[var(--app)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
            >
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
          </div>

          <ul role="tree" className="divide-y divide-[var(--border-c)]">
            {colleges.data.map((college) => (
              <CollegeTreeNode
                key={college.id}
                college={college}
                expanded={expandedCollegeIds.has(college.id)}
                onToggle={() => toggleCollege(college.id)}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function CollegeTreeNode({
  college,
  expanded,
  onToggle,
}: {
  college: CollegeView;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <li role="treeitem" aria-expanded={expanded} className="bg-[var(--panel)]">
      {/* Root row: College */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-[var(--app)] sm:px-5">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left transition-transform duration-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
        >
          <ChevronRight
            className={cn(
              "size-4 shrink-0 text-[var(--text-3)] transition-transform duration-150",
              expanded && "rotate-90 text-[var(--ink)]",
            )}
            aria-hidden="true"
          />
          <span
            className="grid size-9 shrink-0 place-items-center rounded-[11px] border border-[var(--border-c)] bg-[var(--app)] text-[var(--primary-c)]"
            aria-hidden="true"
          >
            <Building2 className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-[17px] font-bold leading-snug text-[var(--ink)]">
              {college.name}
            </span>
            <span className="block text-[12.5px] text-[var(--text-3)] tnum">
              {college.departmentCount} {college.departmentCount === 1 ? "department" : "departments"} ·{" "}
              {college.studentCount} {college.studentCount === 1 ? "student" : "students"}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5 pl-6 sm:pl-0">
          <Link
            href={`/search?collegeId=${encodeURIComponent(college.id)}`}
            className="inline-flex min-h-[32px] items-center rounded-full px-3 text-[12.5px] font-semibold text-[var(--primary-c)] transition-colors hover:bg-[var(--panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
          >
            Resources
          </Link>
          <Link
            href={`/colleges/${college.id}`}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-c)] bg-[var(--panel)] px-3 text-[12.5px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
          >
            Open
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Children: Departments */}
      {expanded ? <DepartmentTreeBranch collegeId={college.id} /> : null}
    </li>
  );
}

function DepartmentTreeBranch({ collegeId }: { collegeId: string }) {
  const detail = useCollegeDetail(collegeId);
  const [openDeptIds, setOpenDeptIds] = useState<Set<string>>(() => new Set());

  const toggleDept = (id: string) => {
    setOpenDeptIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (detail.isPending) {
    return (
      <div className="ml-8 border-l border-[var(--border-c)] pb-3 pl-5 pr-5 sm:ml-10" role="status">
        <div className="space-y-2 pt-1">
          <div className="bs-skeleton h-8 w-2/5 rounded-lg" />
          <div className="bs-skeleton h-8 w-1/3 rounded-lg" />
        </div>
      </div>
    );
  }

  if (detail.isError) {
    return (
      <div className="ml-8 flex items-center justify-between gap-2 border-l border-[var(--border-c)] pb-3 pl-5 pr-5 sm:ml-10">
        <span className="text-[13.5px] text-[var(--text-2)]">Couldn&apos;t load departments.</span>
        <Button type="button" variant="ghost" size="sm" onClick={() => void detail.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const activeDepartments = detail.data.departments.filter((dept) => dept.isActive);

  if (activeDepartments.length === 0) {
    return (
      <div className="ml-8 border-l border-[var(--border-c)] pb-4 pl-5 pr-5 text-[13.5px] text-[var(--text-3)] sm:ml-10">
        No active departments yet.
      </div>
    );
  }

  return (
    <ul
      role="group"
      className="ml-[30px] border-l border-[var(--border-c)] pb-3 pr-4 sm:ml-[34px] sm:pr-5"
    >
      {activeDepartments.map((department) => {
        const isOpen = openDeptIds.has(department.id);
        return (
          <li key={department.id} role="treeitem" aria-expanded={isOpen} className="relative">
            {/* Horizontal tree branch connector */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-[22px] h-px w-4 bg-[var(--border-c)]"
            />
            <div className="pl-4">
              <div className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors hover:bg-[var(--app)]">
                <button
                  type="button"
                  onClick={() => toggleDept(department.id)}
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left transition-transform duration-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                >
                  <ChevronRight
                    className={cn(
                      "size-3.5 shrink-0 text-[var(--text-3)] transition-transform duration-150",
                      isOpen && "rotate-90 text-[var(--ink)]",
                    )}
                    aria-hidden="true"
                  />
                  <Layers className="size-4 shrink-0 text-[var(--text-2)]" aria-hidden="true" />
                  <span className="truncate text-[14.5px] font-semibold text-[var(--ink)]">
                    {department.name}
                  </span>
                </button>
                <Link
                  href={`/search?collegeId=${encodeURIComponent(collegeId)}&departmentId=${encodeURIComponent(department.id)}`}
                  className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold text-[var(--primary-c)] transition-colors hover:bg-[var(--panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                >
                  Files
                </Link>
              </div>

              {/* Grandchildren: Courses */}
              {isOpen ? (
                <div className="ml-[18px] border-l border-[var(--border-c)] pb-1">
                  <DepartmentCoursesList
                    collegeId={collegeId}
                    departmentId={department.id}
                    treeMode
                  />
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function DepartmentCoursesList({
  collegeId,
  departmentId,
  treeMode = false,
}: {
  collegeId: string;
  departmentId: string;
  treeMode?: boolean;
}) {
  const courses = useCourseList({ departmentId, status: "active" }, true);

  const sortedCourses = useMemo<CourseView[]>(() => {
    const items = courses.data ?? [];
    return [...items].sort((a, b) => {
      const semA = a.semester ?? Number.MAX_SAFE_INTEGER;
      const semB = b.semester ?? Number.MAX_SAFE_INTEGER;
      if (semA !== semB) return semA - semB;
      return a.name.localeCompare(b.name);
    });
  }, [courses.data]);

  if (courses.isPending) {
    return (
      <div className={cn(treeMode ? "pl-4 py-2" : "border-t border-[var(--border-c)] px-4 py-3")} role="status">
        <div className="space-y-1.5">
          <div className="bs-skeleton h-7 w-44 rounded-lg" />
          <div className="bs-skeleton h-7 w-36 rounded-lg" />
        </div>
      </div>
    );
  }

  if (courses.isError) {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-2",
          treeMode ? "pl-4 py-1.5" : "border-t border-[var(--border-c)] px-4 py-3",
        )}
      >
        <span className="text-[13px] text-[var(--text-2)]">Couldn&apos;t load courses.</span>
        <Button type="button" variant="ghost" size="sm" onClick={() => void courses.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (sortedCourses.length === 0) {
    return (
      <div
        className={cn(
          "text-[13px] text-[var(--text-3)]",
          treeMode ? "pl-4 py-1.5" : "border-t border-[var(--border-c)] px-4 py-3",
        )}
      >
        No active courses listed yet.
      </div>
    );
  }

  if (treeMode) {
    return (
      <ul role="group">
        {sortedCourses.map((course) => (
          <li key={course.id} role="treeitem" className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-1/2 h-px w-3.5 -translate-y-1/2 bg-[var(--border-c)]"
            />
            <Link
              href={`/search?collegeId=${encodeURIComponent(collegeId)}&departmentId=${encodeURIComponent(departmentId)}&courseId=${encodeURIComponent(course.id)}`}
              className="ml-3.5 flex min-h-[38px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-[var(--app)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <BookOpen className="size-3.5 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
                <span className="truncate text-[13.5px] font-medium text-[var(--ink)]">
                  {course.name}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {course.semester ? (
                  <Badge variant="outline">Sem {course.semester}</Badge>
                ) : null}
                <ArrowRight className="size-3 text-[var(--text-3)]" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="divide-y divide-[var(--border-c)] border-t border-[var(--border-c)]">
      {sortedCourses.map((course) => (
        <li key={course.id}>
          <Link
            href={`/search?collegeId=${encodeURIComponent(collegeId)}&departmentId=${encodeURIComponent(departmentId)}&courseId=${encodeURIComponent(course.id)}`}
            className="flex min-h-[48px] items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--app)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary-c)]"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <BookOpen className="size-4 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
              <span className="truncate text-[14px] font-medium text-[var(--ink)]">
                {course.name}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {course.semester ? (
                <Badge variant="outline">Sem {course.semester}</Badge>
              ) : null}
              <ArrowRight className="size-3.5 text-[var(--text-3)]" aria-hidden="true" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
