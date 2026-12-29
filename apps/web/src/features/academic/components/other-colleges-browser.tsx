"use client";

import { Download, Eye, Globe2, LockKeyhole, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BlueShelfEmptyState } from "@/components/empty-state";
import { EmptyPlaneIllustration } from "@/components/illustrations/empty-plane";
import { SearchSheetIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { Chip, ChipTab } from "@/components/ui/chip";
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
import { useCollegeDepartments, useColleges } from "@/features/academic/hooks";
import type { CollegeDepartmentSummary } from "@/features/academic/types";
import { useMe } from "@/features/auth/hooks/use-auth";
import type { ResourceListItem, ResourceType } from "@/features/resources/types";
import { getErrorMessage } from "@/lib/api";
import { env } from "@/lib/env";
import { getSpinePalette } from "@/lib/spine-palette";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { fetchBrowseCourses, fetchBrowseFiles, fetchBrowseSemesters } from "../browse-api";
import type { BrowseCourse, BrowseScope } from "../browse-api";

const browseCategories = (course?: BrowseCourse) => ["Sir's slides", ...(course?.categories ?? [])];

function extension(item: ResourceListItem) {
  const mime = item.mimeType?.toLowerCase() ?? "";
  if (mime.includes("pdf") || item.title.toLowerCase().endsWith(".pdf")) return "PDF";
  if (mime.includes("presentation") || item.title.toLowerCase().endsWith(".pptx")) return "PPTX";
  if (mime.includes("word") || item.title.toLowerCase().endsWith(".docx")) return "DOCX";
  if (mime.includes("image") || /\.(png|jpe?g|gif)$/i.test(item.title)) return "PNG";
  return "FILE";
}

function fileSize(bytes: number | null) {
  if (bytes === null) return "—";
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function OtherCollegesBrowser() {
  const me = useMe();
  const colleges = useColleges();
  const [collegeId, setCollegeId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [semester, setSemester] = useState("");
  const [applied, setApplied] = useState<BrowseScope | null>(null);
  const [courseKey, setCourseKey] = useState("");
  const [category, setCategory] = useState("Sir's slides");
  const [search, setSearch] = useState("");
  const [toolbarType, setToolbarType] = useState<ResourceType | "">("");
  const [addedBy, setAddedBy] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const debouncedSearch = useDebouncedValue(search);

  const departments = useCollegeDepartments(collegeId);
  const semesterQuery = useQuery({
    queryKey: ["browse", "semesters", collegeId, departmentId],
    queryFn: ({ signal }) => fetchBrowseSemesters({ collegeId, departmentId }, signal),
    enabled: Boolean(collegeId && departmentId),
  });

  const coursesQuery = useQuery({
    queryKey: ["browse", "courses", applied],
    queryFn: ({ signal }) => fetchBrowseCourses(applied as BrowseScope, signal),
    enabled: Boolean(applied),
  });
  const courses = coursesQuery.data ?? [];
  const selectedCourse = courses.find((course) => course.id === courseKey) ?? courses[0];
  const selectedCourseKey = selectedCourse?.id ?? "";
  const categories = browseCategories(selectedCourse);

  const filesQuery = useQuery({
    queryKey: ["browse", "files", applied, selectedCourse?.id, category],
    queryFn: ({ signal }) =>
      fetchBrowseFiles(
        {
          ...(applied as BrowseScope),
          courseId: selectedCourse?.courseId as string,
          teacherProfileId: null,
          categoryName: category,
        },
        signal,
      ),
    enabled: Boolean(applied && selectedCourse),
  });

  const lookupError = colleges.isError
    ? colleges.error
    : departments.isError
      ? departments.error
      : semesterQuery.isError
        ? semesterQuery.error
        : null;

  useEffect(() => {
    if (courses.length && !courses.some((course) => course.id === courseKey)) {
      const first = courses[0];
      if (!first) return;
      setCourseKey(first.id);
      setCategory("Sir's slides");
    }
  }, [courses, courseKey]);

  const visibleFiles = useMemo(() => {
    let rows = filesQuery.data ?? [];
    if (toolbarType) rows = rows.filter((item) => item.resourceType === toolbarType);
    if (addedBy) rows = rows.filter((item) => item.uploader.name === addedBy);
    if (dateFilter) {
      const cutoff = Date.now() - (dateFilter === "7" ? 7 : 30) * 24 * 60 * 60 * 1000;
      rows = rows.filter((item) => new Date(item.createdAt).getTime() >= cutoff);
    }
    const term = debouncedSearch.trim().toLowerCase();
    if (term) {
      rows = rows.filter((item) =>
        `${item.title} ${item.uploader.name} ${item.tags.join(" ")}`.toLowerCase().includes(term),
      );
    }
    return [...rows].sort((a, b) =>
      sort === "newest"
        ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }, [filesQuery.data, toolbarType, addedBy, dateFilter, debouncedSearch, sort]);

  if (me.isPending) {
    return (
      <div className="flex flex-col gap-5">
        <div className="bs-skeleton h-12 w-72" />
        <div className="bs-skeleton h-28 w-full rounded-[20px]" />
      </div>
    );
  }

  if (!me.data) {
    return (
      <Panel className="mx-auto max-w-[480px] p-8 text-center">
        <div className="flex flex-col items-center gap-3">
          <SearchSheetIllustration />
          <h1 className="font-display text-[28px] font-extrabold text-[var(--ink)]">
            Other departments and colleges
          </h1>
          <p className="text-[15px] text-[var(--text-2)]">
            Sign in to browse shared course resources across colleges.
          </p>
          <Button asChild className="mt-1">
            <Link href="/login?next=%2Fcolleges">Sign in</Link>
          </Button>
        </div>
      </Panel>
    );
  }

  const departmentOptions: CollegeDepartmentSummary[] = departments.data?.departments ?? [];
  const uploaderOptions = [...new Set((filesQuery.data ?? []).map((item) => item.uploader.name))];

  const showFiles = () => {
    if (!collegeId || !departmentId || !semester) return;
    setApplied({ collegeId, departmentId, semester });
    setCourseKey("");
    setCategory("Sir's slides");
    setToolbarType("");
    setSearch("");
    setAddedBy("");
    setDateFilter("");
    setSort("newest");
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Other departments and colleges"
        description="Browse files shared with everyone, plus college-only files enabled in your settings."
      />

      {/* Calm scope picker panel — single cobalt CTA, no duplicate File type filter */}
      <Panel className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-[var(--text-2)]">
              College <span className="text-[var(--primary-c)]" aria-hidden="true">*</span>
            </span>
            <Select
              aria-label="College"
              required
              value={collegeId}
              onChange={(event) => {
                setCollegeId(event.target.value);
                setDepartmentId("");
                setSemester("");
                setApplied(null);
              }}
            >
              <option value="">Select college</option>
              {(colleges.data ?? []).map((college) => (
                <option key={college.id} value={college.id}>
                  {college.name}
                </option>
              ))}
            </Select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-[var(--text-2)]">
              Department <span className="text-[var(--primary-c)]" aria-hidden="true">*</span>
            </span>
            <Select
              aria-label="Department"
              required
              value={departmentId}
              disabled={!collegeId}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                setSemester("");
                setApplied(null);
              }}
            >
              <option value="">Select department</option>
              {departmentOptions.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-[var(--text-2)]">
              Semester <span className="text-[var(--primary-c)]" aria-hidden="true">*</span>
            </span>
            <Select
              aria-label="Semester"
              required
              value={semester}
              disabled={!departmentId}
              onChange={(event) => {
                setSemester(event.target.value);
                setApplied(null);
              }}
            >
              <option value="">Select semester</option>
              {(semesterQuery.data ?? []).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </label>

          <Button
            type="button"
            disabled={!collegeId || !departmentId || !semester}
            onClick={showFiles}
            className="w-full lg:w-auto"
          >
            Show files
          </Button>
        </div>
      </Panel>

      {lookupError ? (
        <StatePanel
          variant="error"
          title="Could not load academic options"
          description={getErrorMessage(lookupError)}
        />
      ) : null}

      {!applied ? (
        <Panel>
          <BlueShelfEmptyState
            illustration={<SearchSheetIllustration />}
            title="Pick a college, department and semester"
            description="Choose a scope above and press Show files to browse courses and shared notes."
          />
        </Panel>
      ) : null}

      {applied && coursesQuery.isPending ? (
        <div className="flex flex-col gap-4" role="status" aria-label="Loading courses">
          <div className="flex gap-2.5">
            <div className="bs-skeleton h-[72px] w-52 rounded-[16px]" />
            <div className="bs-skeleton h-[72px] w-44 rounded-[16px]" />
          </div>
          <div className="bs-skeleton h-64 w-full rounded-[20px]" />
        </div>
      ) : null}

      {applied && coursesQuery.isError ? (
        <StatePanel
          variant="error"
          title="Could not load courses"
          description={getErrorMessage(coursesQuery.error)}
          action={
            <Button type="button" variant="secondary" onClick={() => void coursesQuery.refetch()}>
              Retry
            </Button>
          }
        />
      ) : null}

      {applied && coursesQuery.data ? (
        <>
          {/* Spine-palette course cards (matches Semester 5) */}
          {courses.length > 0 ? (
            <div className="flex flex-wrap gap-2.5" role="tablist" aria-label="Courses in this semester">
              {courses.map((course, index) => {
                const palette = getSpinePalette(index);
                const isSelected = course.id === selectedCourseKey;
                return (
                  <button
                    type="button"
                    key={course.id}
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setCourseKey(course.id);
                      setCategory("Sir's slides");
                    }}
                    className={`rounded-[16px] px-[22px] py-3 text-left transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.2,0,0,1)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 ${
                      isSelected
                        ? "ring-2 ring-[var(--ink)] ring-offset-2 ring-offset-[var(--app)]"
                        : "opacity-90 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: palette.bg, color: palette.fg }}
                  >
                    <b className="font-display block text-[20px] font-bold leading-tight">
                      {course.name}
                    </b>
                    <span className="mt-0.5 block text-[13px] opacity-90">
                      {course.teacherNames.length ? course.teacherNames.join(", ") : "No teacher yet"}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Sentence-case category pill chips */}
          {selectedCourse ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <b className="text-[14px] font-semibold text-[var(--ink)]">Categories</b>
              {categories.map((name) => (
                <ChipTab
                  key={name}
                  active={category === name}
                  onClick={() => setCategory(name)}
                >
                  <span>{name}</span>
                  {name === "Sir's slides" ? (
                    <LockKeyhole className="size-3.5 opacity-80" aria-hidden="true" />
                  ) : null}
                </ChipTab>
              ))}
            </div>
          ) : null}

          {/* Results panel with joined toolbar + notice band + sentence-case table */}
          <Panel>
            {selectedCourse ? (
              <PanelToolbar className="justify-start">
                <div className="relative min-w-[200px] flex-1 sm:max-w-[280px]">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--text-3)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    aria-label="Search files"
                    placeholder={`Search in ${category}`}
                    className="bs-search-input h-[44px] pl-10"
                  />
                </div>

                <div className="w-full sm:w-40">
                  <Select
                    value={toolbarType}
                    aria-label="Filter file type"
                    onChange={(event) => setToolbarType(event.target.value as ResourceType | "")}
                  >
                    <option value="">File type</option>
                    <option value="SLIDES">Slides</option>
                    <option value="NOTES">Notes</option>
                    <option value="QUESTION_BANK">Question bank</option>
                    <option value="ASSIGNMENT">Assignments</option>
                    <option value="BOOK">Books</option>
                    <option value="OTHER">Other</option>
                  </Select>
                </div>

                <div className="w-full sm:w-40">
                  <Select
                    value={addedBy}
                    aria-label="Filter added by"
                    onChange={(event) => setAddedBy(event.target.value)}
                  >
                    <option value="">Added by</option>
                    {uploaderOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="w-full sm:w-36">
                  <Select
                    value={dateFilter}
                    aria-label="Filter by date"
                    onChange={(event) => setDateFilter(event.target.value)}
                  >
                    <option value="">Date</option>
                    <option value="7">Last 7 days</option>
                    <option value="30">Last 30 days</option>
                  </Select>
                </div>

                <span className="hidden flex-1 lg:block" />

                <div className="w-full sm:w-40">
                  <Select
                    value={sort}
                    aria-label="Sort files"
                    onChange={(event) => setSort(event.target.value as typeof sort)}
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </Select>
                </div>
              </PanelToolbar>
            ) : null}

            {/* Warm informational notice band */}
            <div className="bs-notice border-b border-[var(--border-c)]">
              <Globe2 className="size-4 shrink-0" aria-hidden="true" />
              <span>
                Showing files shared with everyone, plus college-only files if you switched that on in your settings.
              </span>
            </div>

            {filesQuery.isPending && selectedCourse ? (
              <div className="flex flex-col divide-y divide-[var(--border-c)] p-2" role="status" aria-label="Loading files">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="flex h-[56px] items-center gap-3 px-3">
                    <div className="bs-skeleton h-8 w-12 shrink-0 rounded-full" />
                    <div className="bs-skeleton h-4 w-2/5" />
                    <div className="bs-skeleton ml-auto h-4 w-1/5" />
                  </div>
                ))}
              </div>
            ) : null}

            {filesQuery.isError ? (
              <div className="p-6">
                <StatePanel
                  variant="error"
                  className="border-0 p-4"
                  title="Could not load files"
                  description={getErrorMessage(filesQuery.error)}
                  action={
                    <Button type="button" variant="secondary" onClick={() => void filesQuery.refetch()}>
                      Retry
                    </Button>
                  }
                />
              </div>
            ) : null}

            {filesQuery.data && visibleFiles.length > 0 ? (
              <>
                <div className="hidden md:block">
                  <DataTable>
                    <DataTableHead>
                      <tr>
                        <DataTableHeaderCell>File</DataTableHeaderCell>
                        <DataTableHeaderCell>Added by</DataTableHeaderCell>
                        <DataTableHeaderCell>Visibility</DataTableHeaderCell>
                        <DataTableHeaderCell>Date added</DataTableHeaderCell>
                        <DataTableHeaderCell>Size</DataTableHeaderCell>
                        <DataTableHeaderCell className="text-right">Open</DataTableHeaderCell>
                      </tr>
                    </DataTableHead>
                    <DataTableBody>
                      {visibleFiles.map((item) => {
                        const ext = extension(item);
                        const date = new Date(item.createdAt);
                        return (
                          <DataTableRow key={item.id}>
                            <DataTableCell>
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="inline-flex h-7 min-w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-2)]">
                                  {ext}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-[14px] font-semibold text-[var(--ink)]">
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 text-[13px] text-[var(--text-3)]">
                                    {category}
                                    {item.versionNo ? ` · v${item.versionNo}` : ""}
                                  </p>
                                </div>
                              </div>
                            </DataTableCell>
                            <DataTableCell>
                              <div className="flex items-center gap-2.5">
                                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--primary-tint)] text-[12px] font-bold text-[var(--primary-c)]">
                                  {item.uploader.name.slice(0, 1).toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-[var(--ink)]">
                                    {item.uploader.name}
                                  </p>
                                  <span className="text-[12px] text-[var(--text-3)]">
                                    {item.uploaderType === "TEACHER" ? "Teacher" : "Student"}
                                  </span>
                                </div>
                              </div>
                            </DataTableCell>
                            <DataTableCell>
                              <Chip tone={item.audience === "PLATFORM" ? "success" : "neutral"} dot>
                                {item.audience === "PLATFORM" ? "Everyone" : "My college"}
                              </Chip>
                            </DataTableCell>
                            <DataTableCell className="whitespace-nowrap text-[var(--text-2)] tnum">
                              {date.toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </DataTableCell>
                            <DataTableCell className="whitespace-nowrap text-[var(--text-2)] tnum">
                              {fileSize(item.sizeBytes)}
                            </DataTableCell>
                            <DataTableCell className="text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button asChild variant="secondary" size="icon" aria-label={`View ${item.title}`}>
                                  <Link href={`/resources/${item.id}`}>
                                    <Eye className="size-4" aria-hidden="true" />
                                  </Link>
                                </Button>
                                <Button asChild variant="secondary" size="icon" aria-label={`Download ${item.title}`}>
                                  <a href={`${env.apiBaseUrl}/resources/${item.id}/download`}>
                                    <Download className="size-4" aria-hidden="true" />
                                  </a>
                                </Button>
                              </div>
                            </DataTableCell>
                          </DataTableRow>
                        );
                      })}
                    </DataTableBody>
                  </DataTable>
                </div>

                {/* Mobile cards */}
                <ul className="divide-y divide-[var(--border-c)] md:hidden">
                  {visibleFiles.map((item) => {
                    const ext = extension(item);
                    const date = new Date(item.createdAt);
                    return (
                      <li key={item.id} className="flex flex-col gap-3 p-4">
                        <div className="flex items-start gap-3">
                          <span className="inline-flex h-7 min-w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2 text-[11px] font-semibold uppercase text-[var(--text-2)]">
                            {ext}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[var(--ink)]">{item.title}</p>
                            <p className="mt-0.5 text-[13px] text-[var(--text-3)] tnum">
                              {item.uploader.name} · {date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {fileSize(item.sizeBytes)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <Chip tone={item.audience === "PLATFORM" ? "success" : "neutral"} dot>
                            {item.audience === "PLATFORM" ? "Everyone" : "My college"}
                          </Chip>
                          <div className="flex gap-2">
                            <Button asChild variant="secondary" size="sm">
                              <Link href={`/resources/${item.id}`}>View</Link>
                            </Button>
                            <Button asChild variant="secondary" size="sm">
                              <a href={`${env.apiBaseUrl}/resources/${item.id}/download`}>Download</a>
                            </Button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : null}

            {filesQuery.data && visibleFiles.length === 0 ? (
              <BlueShelfEmptyState
                illustration={<EmptyPlaneIllustration />}
                title="No files in this category yet."
                description="Files shared with your college or everyone for this category will appear here."
              />
            ) : null}

            {courses.length === 0 && !coursesQuery.isPending ? (
              <BlueShelfEmptyState
                illustration={<EmptyPlaneIllustration />}
                title="No courses in this semester yet."
                description="Try choosing another semester above."
              />
            ) : null}
          </Panel>
        </>
      ) : null}
    </div>
  );
}
