"use client";

import {
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { SearchSheetIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  useCollegeDepartments,
  useColleges,
  useCourseList,
  useDepartmentList,
  useSessionList,
} from "@/features/academic/hooks";
import { useMe } from "@/features/auth/hooks/use-auth";
import {
  AUDIENCE_META,
  fileTileMeta,
  formatFileSize,
  formatResourceType,
} from "@/features/resources/format";
import { useResourceList } from "@/features/resources/hooks";
import type { ResourceType } from "@/features/resources/types";
import { cn } from "@/lib/utils";

const DEFAULT_PAGE_SIZE = 20;
const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

const RESOURCE_TYPE_OPTIONS: Array<{ value: "" | ResourceType; label: string }> = [
  { value: "", label: "All types" },
  { value: "NOTES", label: "Notes" },
  { value: "SLIDES", label: "Slides" },
  { value: "ASSIGNMENT", label: "Assignments" },
  { value: "QUESTION_BANK", label: "Past papers" },
  { value: "BOOK", label: "Books" },
  { value: "OTHER", label: "Other" },
];

type SortOption = "newest" | "oldest" | "title";

const VALID_TYPES = new Set<string>(RESOURCE_TYPE_OPTIONS.map((o) => o.value).filter(Boolean));
const VALID_SORTS = new Set<string>(["newest", "oldest", "title"]);

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const me = useMe();
  const isGuest = !me.isPending && !me.data;

  // Source of truth: URL search params (shareable, reload-safe, Back/Forward friendly)
  const query = searchParams.get("q")?.trim() ?? "";
  const rawType = searchParams.get("type") ?? "";
  const resourceType = VALID_TYPES.has(rawType) ? (rawType as ResourceType) : "";
  const collegeId = searchParams.get("collegeId") ?? "";
  const departmentId = searchParams.get("departmentId") ?? "";
  const sessionId = searchParams.get("sessionId") ?? "";
  const courseId = searchParams.get("courseId") ?? "";
  const rawSort = searchParams.get("sort") ?? "newest";
  const sort: SortOption = VALID_SORTS.has(rawSort) ? (rawSort as SortOption) : "newest";
  const parsedPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const parsedPageSize = Number.parseInt(searchParams.get("pageSize") ?? String(DEFAULT_PAGE_SIZE), 10);
  const pageSize = PAGE_SIZE_OPTIONS.includes(parsedPageSize as (typeof PAGE_SIZE_OPTIONS)[number])
    ? parsedPageSize
    : DEFAULT_PAGE_SIZE;

  const [draft, setDraft] = useState(query);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setDraft(query);
  }, [query]);

  // Public academic lookup options (all optionalAuth on the API)
  const colleges = useColleges();
  const collegeDepartments = useCollegeDepartments(collegeId);
  const allDepartments = useDepartmentList({ status: "active" });
  const sessions = useSessionList(
    { status: "active", departmentId: departmentId || undefined },
    true,
  );
  const courses = useCourseList(
    { status: "active", departmentId: departmentId || undefined },
    true,
  );

  const departmentOptions = useMemo(() => {
    if (collegeId) {
      return (collegeDepartments.data?.departments ?? []).map((d) => ({
        id: d.id,
        name: d.name,
      }));
    }
    return (allDepartments.data ?? []).map((d) => ({ id: d.id, name: d.name }));
  }, [collegeId, collegeDepartments.data, allDepartments.data]);

  const sessionOptions = sessions.data ?? [];
  const courseOptions = courses.data ?? [];

  const updateParams = useCallback(
    (patch: Record<string, string | null | undefined>, mode: "push" | "replace" = "replace") => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === undefined || value === "") {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      const qs = next.toString();
      const url = qs ? `/search?${qs}` : "/search";
      if (mode === "push") {
        router.push(url, { scroll: false });
      } else {
        router.replace(url, { scroll: false });
      }
    },
    [router, searchParams],
  );

  const results = useResourceList(
    {
      keyword: query || undefined,
      resourceType: resourceType || undefined,
      collegeId: collegeId || undefined,
      departmentId: departmentId || undefined,
      sessionId: sessionId || undefined,
      courseId: courseId || undefined,
      sort,
      page,
      pageSize,
    },
    true,
  );

  const isInitialLoading = results.isPending;
  const isRefetching = results.isFetching && !results.isPending;
  const resultPage = results.data;

  // Clamp out-of-range page numbers (e.g., ?page=99 or after deleting items)
  useEffect(() => {
    if (!resultPage || results.isFetching) return;
    if (resultPage.totalPages > 0 && page > resultPage.totalPages) {
      updateParams({ page: resultPage.totalPages <= 1 ? null : String(resultPage.totalPages) });
    }
  }, [page, resultPage, results.isFetching, updateParams]);

  const activeAcademicFilterCount =
    (collegeId ? 1 : 0) + (departmentId ? 1 : 0) + (sessionId ? 1 : 0) + (courseId ? 1 : 0);
  const hasAnyFilter = Boolean(
    query || resourceType || collegeId || departmentId || sessionId || courseId,
  );

  const collegeName = colleges.data?.find((c) => c.id === collegeId)?.name;
  const departmentName = departmentOptions.find((d) => d.id === departmentId)?.name;
  const sessionName = sessionOptions.find((s) => s.id === sessionId)?.name;
  const courseName = courseOptions.find((c) => c.id === courseId)?.name;

  const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (query) {
    activeChips.push({
      key: "q",
      label: `“${query}”`,
      onClear: () => updateParams({ q: null, page: null }),
    });
  }
  if (resourceType) {
    activeChips.push({
      key: "type",
      label: formatResourceType(resourceType),
      onClear: () => updateParams({ type: null, page: null }),
    });
  }
  if (collegeId) {
    activeChips.push({
      key: "collegeId",
      label: collegeName ?? "College",
      onClear: () =>
        updateParams({ collegeId: null, departmentId: null, sessionId: null, courseId: null, page: null }),
    });
  }
  if (departmentId) {
    activeChips.push({
      key: "departmentId",
      label: departmentName ?? "Department",
      onClear: () =>
        updateParams({ departmentId: null, sessionId: null, courseId: null, page: null }),
    });
  }
  if (sessionId) {
    activeChips.push({
      key: "sessionId",
      label: sessionName ?? "Session",
      onClear: () => updateParams({ sessionId: null, page: null }),
    });
  }
  if (courseId) {
    activeChips.push({
      key: "courseId",
      label: courseName ?? "Course",
      onClear: () => updateParams({ courseId: null, page: null }),
    });
  }

  const submitQuery = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = draft.trim();
    updateParams({ q: next || null, page: null }, "push");
  };

  const clearAll = () => {
    setDraft("");
    router.replace("/search", { scroll: false });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <header className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[44px]">
            {isGuest ? "Public resources" : "Search resources"}
          </h1>
          <p className="text-[16px] leading-[1.55] text-[var(--text-2)] sm:text-[17px]">
            {query
              ? `Showing matches for “${query}”${isGuest ? " shared publicly on NoteKoi" : " within your scope"}.`
              : isGuest
                ? "Browse notes, slides, assignments, and past papers shared across colleges."
                : "Browse and filter notes, slides, assignments, and past papers within your academic scope."}
          </p>
        </div>
        <Button asChild variant="secondary" size="sm" className="self-start shrink-0 sm:self-end">
          <Link href="/colleges">Browse colleges</Link>
        </Button>
      </header>

      {/* Search + Quick Type Pills + Academic Filters */}
      <section className="bs-panel flex flex-col gap-3.5 p-4 sm:p-5">
        <form onSubmit={submitQuery} role="search" className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[var(--text-3)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Search by title, description, or tag"
              aria-label="Search resources"
              enterKeyHint="search"
              className="bs-search-input pr-10"
            />
            {draft ? (
              <button
                type="button"
                aria-label="Clear search input"
                onClick={() => {
                  setDraft("");
                  if (query) updateParams({ q: null, page: null });
                }}
                className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-[var(--text-3)] transition-[transform,colors] duration-100 hover:bg-[var(--app)] hover:text-[var(--ink)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="search-academic-filters"
              className="lg:hidden"
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Filters
              {activeAcademicFilterCount > 0 ? (
                <span className="ml-0.5 inline-flex size-5 items-center justify-center rounded-full bg-[var(--active-nav-bg)] text-[11px] font-bold text-[var(--active-nav-fg)] tnum">
                  {activeAcademicFilterCount}
                </span>
              ) : null}
            </Button>
            <Button type="submit" className="shrink-0 flex-1 sm:flex-initial active:scale-[0.97] transition-transform duration-100">
              Search
            </Button>
          </div>
        </form>

        {/* One-tap Resource Type segmented pills */}
        <div
          role="group"
          aria-label="Filter by resource type"
          className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {RESOURCE_TYPE_OPTIONS.map((option) => {
            const active = resourceType === option.value;
            return (
              <button
                key={option.label}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  updateParams({ type: option.value || null, page: null })
                }
                className={cn(
                  "inline-flex min-h-[36px] shrink-0 items-center rounded-full border px-3.5 text-[13px] font-semibold transition-[transform,color,background-color,border-color] duration-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--panel)]",
                  active
                    ? "border-transparent bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]"
                    : "border-[var(--border-c)] bg-[var(--app)] text-[var(--text-2)] hover:border-[var(--control)] hover:text-[var(--ink)]",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Academic Filter Bar (always visible on lg+, collapsible on smaller screens) */}
        <div
          id="search-academic-filters"
          className={cn(
            "grid gap-2.5 pt-1 sm:grid-cols-2 lg:grid-cols-5",
            filtersOpen ? "grid" : "hidden lg:grid",
          )}
        >
          <Select
            aria-label="Filter by college"
            value={collegeId}
            onChange={(event) =>
              updateParams({
                collegeId: event.target.value || null,
                departmentId: null,
                sessionId: null,
                courseId: null,
                page: null,
              })
            }
          >
            <option value="">All colleges</option>
            {colleges.data?.map((college) => (
              <option key={college.id} value={college.id}>
                {college.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by department"
            value={departmentId}
            onChange={(event) =>
              updateParams({
                departmentId: event.target.value || null,
                sessionId: null,
                courseId: null,
                page: null,
              })
            }
          >
            <option value="">All departments</option>
            {departmentOptions.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by session"
            value={sessionId}
            onChange={(event) =>
              updateParams({
                sessionId: event.target.value || null,
                page: null,
              })
            }
          >
            <option value="">All sessions</option>
            {sessionOptions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by course"
            value={courseId}
            onChange={(event) =>
              updateParams({
                courseId: event.target.value || null,
                page: null,
              })
            }
          >
            <option value="">All courses</option>
            {courseOptions.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Sort resources"
            value={sort}
            onChange={(event) =>
              updateParams({
                sort: event.target.value === "newest" ? null : event.target.value,
                page: null,
              })
            }
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title (A–Z)</option>
          </Select>
        </div>

        {/* Active Filter Pills + Clear all */}
        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-c)] pt-3">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                aria-label={`Remove filter ${chip.label}`}
                className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[var(--border-c)] bg-[var(--app)] pl-3 pr-2 text-[12.5px] font-semibold text-[var(--ink)] transition-[transform,colors] duration-100 hover:border-[var(--control)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
              >
                <span className="max-w-[180px] truncate">{chip.label}</span>
                <X className="size-3.5 text-[var(--text-3)]" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAll}
              className="ml-auto inline-flex min-h-[30px] items-center rounded-full px-2.5 text-[12.5px] font-semibold text-[var(--primary-c)] transition-colors hover:bg-[var(--app)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
            >
              Clear all
            </button>
          </div>
        ) : null}
      </section>

      {/* Initial loading skeleton */}
      {isInitialLoading ? (
        <section className="bs-panel overflow-hidden" role="status" aria-label="Loading resources">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex min-h-[68px] items-center gap-3 border-b border-[var(--border-c)] px-5 py-3 last:border-b-0"
            >
              <div className="bs-skeleton h-7 w-12 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="bs-skeleton h-4 w-2/3" />
                <div className="bs-skeleton h-3 w-1/2" />
              </div>
              <div className="bs-skeleton hidden h-6 w-20 rounded-full sm:block" />
            </div>
          ))}
        </section>
      ) : null}

      {/* Error */}
      {results.isError ? (
        <StatePanel
          variant="error"
          title="Couldn't load resources"
          description="Check your connection and try again."
          action={
            <Button type="button" variant="secondary" onClick={() => void results.refetch()}>
              Retry
            </Button>
          }
        />
      ) : null}

      {/* Empty state */}
      {!isInitialLoading && !results.isError && resultPage?.items.length === 0 ? (
        <section className="bs-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
          <SearchSheetIllustration />
          <h2 className="font-display text-[22px] font-bold text-[var(--ink)]">
            {hasAnyFilter ? "No matching resources" : "No public resources yet"}
          </h2>
          <p className="max-w-md text-[15px] text-[var(--text-2)]">
            {hasAnyFilter
              ? "Try broadening your keyword or clearing one of your active filters."
              : "Approved platform resources shared across colleges will appear here automatically."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {hasAnyFilter ? (
              <Button type="button" variant="secondary" onClick={clearAll}>
                Clear all filters
              </Button>
            ) : null}
            <Button asChild>
              <Link href="/departments">Browse departments</Link>
            </Button>
          </div>
        </section>
      ) : null}

      {/* Results list */}
      {!isInitialLoading && resultPage && resultPage.items.length > 0 ? (
        <section
          className={cn(
            "bs-panel overflow-hidden transition-opacity duration-150",
            isRefetching && "opacity-65",
          )}
          aria-busy={isRefetching}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-c)] px-5 py-3 text-[13px] font-semibold text-[var(--text-3)]">
            <span>{query ? "Search results" : "All accessible resources"}</span>
            <div className="flex items-center gap-3">
              <span className="tnum" aria-live="polite">
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, resultPage.total)} of {resultPage.total}
              </span>
              <label className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-3)]">
                <span>Per page</span>
                <select
                  aria-label="Results per page"
                  value={pageSize}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    updateParams({
                      pageSize: next === DEFAULT_PAGE_SIZE ? null : String(next),
                      page: null,
                    });
                  }}
                  className="h-7 rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2.5 text-[12.5px] font-semibold text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                >
                  {PAGE_SIZE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <ul>
            {resultPage.items.map((item) => {
              const tile = fileTileMeta(item.mimeType);
              const audience = AUDIENCE_META[item.audience];
              const AudienceIcon = audience.icon;
              const metaParts = [
                item.course.name,
                item.college?.name,
                item.department.name,
                item.uploader.name,
                formatResourceType(item.resourceType),
                item.sizeBytes ? formatFileSize(item.sizeBytes) : null,
                formatShortDate(item.createdAt),
                `v${item.versionNo ?? 1}`,
              ].filter(Boolean);

              return (
                <li
                  key={item.id}
                  className="group flex flex-col gap-2 border-b border-[var(--border-c)] bg-[var(--panel)] px-5 py-3 transition-colors duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] last:border-b-0 hover:bg-[var(--app)] sm:flex-row sm:items-center sm:gap-3.5"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                    <span
                      className="mt-0.5 inline-flex h-7 min-w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-2)] sm:mt-0"
                      aria-hidden="true"
                    >
                      {tile.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/resources/${item.id}?courseId=${encodeURIComponent(item.course.id)}`}
                        className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--panel)]"
                      >
                        <p className="truncate text-[15px] font-semibold leading-snug text-[var(--ink)] group-hover:text-[var(--primary-c)]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[13px] leading-snug text-[var(--text-3)] tnum">
                          {metaParts.join(" · ")}
                        </p>
                      </Link>
                      {item.tags.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {item.tags.slice(0, 4).map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => {
                                setDraft(tag);
                                updateParams({ q: tag, page: null }, "push");
                              }}
                              className="inline-flex min-h-[22px] items-center rounded-full border border-[var(--border-c)] bg-[var(--panel)] px-2 text-[11.5px] font-medium text-[var(--text-2)] transition-[transform,colors] duration-100 hover:border-[var(--primary-c)] hover:text-[var(--primary-c)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                            >
                              #{tag}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="shrink-0 pl-[58px] sm:pl-0">
                    <Badge variant="outline">
                      <AudienceIcon className="size-3.5" aria-hidden="true" />
                      {audience.label}
                    </Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* URL-synced Pagination */}
      {resultPage && resultPage.totalPages > 1 ? (
        <nav className="flex flex-wrap items-center justify-center gap-2 pt-2" aria-label="Search results pages">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1 || results.isFetching}
            onClick={() => updateParams({ page: page - 1 <= 1 ? null : String(page - 1) })}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Previous
          </Button>
          {Array.from({ length: resultPage.totalPages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === resultPage.totalPages || Math.abs(p - page) <= 1)
            .reduce<Array<number | "ellipsis">>((acc, p, idx, arr) => {
              const prev = arr[idx - 1];
              if (prev !== undefined && p - prev > 1) acc.push("ellipsis");
              acc.push(p);
              return acc;
            }, [])
            .map((item, idx) =>
              item === "ellipsis" ? (
                <span key={`e-${idx}`} className="px-1 text-[var(--text-3)]" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  aria-current={item === page ? "page" : undefined}
                  disabled={results.isFetching}
                  onClick={() => updateParams({ page: item <= 1 ? null : String(item) })}
                  className={cn(
                    "inline-flex size-9 items-center justify-center rounded-full text-[13.5px] font-semibold tnum transition-[transform,colors] duration-[120ms] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]",
                    item === page
                      ? "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]"
                      : "border border-[var(--border-c)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--app)]",
                  )}
                >
                  {item}
                </button>
              ),
            )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page >= resultPage.totalPages || results.isFetching}
            onClick={() => updateParams({ page: String(page + 1) })}
          >
            Next
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="py-6 text-[14px] text-[var(--text-3)]" role="status">
          Loading public resources…
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
