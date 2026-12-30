"use client";

import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { SearchInput } from "@/components/search-input";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { useCourseList } from "@/features/academic/hooks";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { AUDIENCE_META, formatResourceType } from "../format";
import { useResourceList } from "../hooks";
import { RESOURCE_TYPES } from "../schemas";
import type { ResourceType } from "../types";

const PAGE_SIZE = 12;

export function CourseResources({ courseId }: { courseId: string }) {
  const courses = useCourseList({ status: "active" });
  const course = courses.data?.find((row) => row.id === courseId);
  const [search, setSearch] = useState("");
  const [resourceType, setResourceType] = useState<ResourceType | "ALL">("ALL");
  const [sort, setSort] = useState<"newest" | "oldest" | "title">("newest");
  const [page, setPage] = useState(1);
  const keyword = useDebouncedValue(search);
  const hasActiveFilters = Boolean(keyword) || resourceType !== "ALL";

  const resources = useResourceList(
    {
      courseId,
      keyword: keyword || undefined,
      resourceType: resourceType === "ALL" ? undefined : resourceType,
      sort,
      page,
      pageSize: PAGE_SIZE,
    },
    courseId.length > 0,
  );

  useEffect(() => {
    setPage(1);
  }, [keyword, resourceType, sort]);

  return (
    <div className="flex flex-col gap-6">
      {courses.isPending ? <LoadingState label="Loading course…" /> : null}
      {courses.isError ? (
        <StatePanel
          variant="error"
          title="Could not load course details"
          description={courses.error instanceof Error ? courses.error.message : "Check your connection and try again."}
          action={
            <Button type="button" variant="outline" onClick={() => void courses.refetch()}>
              Retry
            </Button>
          }
        />
      ) : null}
      {course ? (
        <PageHeader
          title={course.name}
          description={`${course.departmentName}${course.semester ? `, Semester ${course.semester}` : ""}`}
        />
      ) : null}
      {courses.data && !course ? (
        <StatePanel
          variant="library"
          title="Course not found"
          description="This course may be inactive or outside your current catalog."
          action={
            <Button asChild variant="outline">
              <Link href="/courses">Back to courses</Link>
            </Button>
          }
        />
      ) : null}

      {course ? (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              label="Search course resources"
              placeholder="Title, description, or tag"
            />
            <div className="grid grid-cols-2 gap-3 sm:flex">
              <div className="w-full sm:w-48">
                <Select
                  aria-label="Filter by resource type"
                  value={resourceType}
                  onChange={(event) => setResourceType(event.target.value as ResourceType | "ALL")}
                >
                  <option value="ALL">All types</option>
                  {RESOURCE_TYPES.map((value) => (
                    <option key={value} value={value}>{formatResourceType(value)}</option>
                  ))}
                </Select>
              </div>
              <div className="w-full sm:w-44">
                <Select
                  aria-label="Sort resources"
                  value={sort}
                  onChange={(event) => setSort(event.target.value as typeof sort)}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title A to Z</option>
                </Select>
              </div>
            </div>
          </div>

          {resources.isPending ? <LoadingState label="Loading resources…" /> : null}
          {resources.isError ? (
            <StatePanel
              variant="error"
              title="Could not load course resources"
              description={resources.error instanceof Error ? resources.error.message : "Check your connection and try again."}
              action={
                <Button type="button" variant="outline" onClick={() => void resources.refetch()}>
                  Retry
                </Button>
              }
            />
          ) : null}
          {resources.data && resources.data.items.length === 0 ? (
            <StatePanel
              variant={hasActiveFilters ? "search" : "library"}
              title={hasActiveFilters ? "No resources match these filters" : "No shared resources yet"}
              description={
                hasActiveFilters
                  ? "Try clearing your search term or selecting all resource types."
                  : "Approved notes, slides, and past papers shared with your scope will appear here."
              }
              action={
                hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setResourceType("ALL");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <Link href="/upload">Upload a resource</Link>
                  </Button>
                )
              }
            />
          ) : null}

          {resources.data && resources.data.items.length > 0 ? (
            <ul className="grid gap-3 md:grid-cols-2">
              {resources.data.items.map((resource) => {
                const audience = AUDIENCE_META[resource.audience];
                const AudienceIcon = audience.icon;
                return (
                  <li key={resource.id}>
                    <Card className="h-full transition-colors duration-150 hover:border-primary/60">
                      <CardContent className="flex h-full flex-col gap-3 p-5">
                        <div className="flex items-start justify-between gap-3">
                          <Link
                            href={`/resources/${resource.id}?courseId=${encodeURIComponent(courseId)}`}
                            className="min-w-0 flex-1 text-base font-semibold leading-snug hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                          >
                            {resource.title}
                          </Link>
                          <Badge variant="secondary" className="shrink-0 text-xs">
                            {formatResourceType(resource.resourceType)}
                          </Badge>
                        </div>
                        <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                          {resource.description || "No description provided."}
                        </p>
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="truncate max-w-[140px]">{resource.uploader.name}</span>
                            <span className="nk-tabular">v{resource.versionNo ?? 1}</span>
                            <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs">
                              <AudienceIcon className="size-3" aria-hidden="true" />
                              {audience.label}
                            </span>
                          </div>
                          <Link
                            href={`/resources/${resource.id}?courseId=${encodeURIComponent(courseId)}`}
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground hover:text-primary hover:underline"
                          >
                            Open <ExternalLink className="size-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {resources.data && resources.data.totalPages > 1 ? (
            <nav aria-label="Resource pages" className="flex items-center justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="min-h-11 min-w-11"
                aria-label="Previous page"
                disabled={page <= 1 || resources.isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <span className="min-w-28 text-center text-sm text-muted-foreground nk-tabular">
                Page {resources.data.page} of {resources.data.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="min-h-11 min-w-11"
                aria-label="Next page"
                disabled={page >= resources.data.totalPages || resources.isFetching}
                onClick={() => setPage((current) => Math.min(resources.data?.totalPages ?? current, current + 1))}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </nav>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
