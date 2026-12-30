"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SearchSheetIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { ResourceRow } from "@/components/resource-row";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AUDIENCE_META,
  fileTileMeta,
  formatResourceType,
} from "@/features/resources/format";
import { useResourceList } from "@/features/resources/hooks";

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("q")?.trim() ?? "";
  const [draft, setDraft] = useState(query);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setDraft(query);
    setPage(1);
  }, [query]);

  const results = useResourceList({ keyword: query, page, pageSize: 20 }, Boolean(query));
  const loading = Boolean(query) && (results.isPending || results.isPlaceholderData);
  const resultPage = results.isPlaceholderData ? undefined : results.data;

  const submitQuery = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = draft.trim();
    router.push(next ? `/search?q=${encodeURIComponent(next)}` : "/search");
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[44px]">
          Search resources
        </h1>
        <p className="text-[17px] leading-[1.6] text-[var(--text-2)]">
          {query
            ? `Showing accessible matches for “${query}”.`
            : "Find notes, slides, assignments, and past papers within your academic scope."}
        </p>
      </header>

      <section className="bs-panel p-4">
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
              className="bs-search-input"
            />
          </div>
          <Button type="submit" className="shrink-0">
            Search
          </Button>
        </form>
      </section>

      {!query ? (
        <section className="bs-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
          <SearchSheetIllustration />
          <h2 className="font-display text-[22px] font-bold text-[var(--ink)]">
            Start with a topic or course keyword
          </h2>
          <p className="max-w-md text-[15px] text-[var(--text-2)]">
            Only platform, college, and session resources you are authorized to read appear here.
          </p>
          <Button asChild variant="secondary">
            <Link href="/courses">Browse courses</Link>
          </Button>
        </section>
      ) : null}

      {loading ? (
        <section className="bs-panel overflow-hidden" role="status" aria-label="Searching resources">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex h-[56px] items-center gap-3 border-b border-[var(--border-c)] px-5 last:border-b-0"
            >
              <div className="bs-skeleton h-7 w-12 shrink-0 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <div className="bs-skeleton h-4 w-2/3" />
                <div className="bs-skeleton h-3 w-1/2" />
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {results.isError ? (
        <StatePanel
          variant="error"
          title="Couldn't load search results"
          description="Check your connection and try again."
          action={
            <Button type="button" variant="secondary" onClick={() => void results.refetch()}>
              Retry
            </Button>
          }
        />
      ) : null}

      {query && !loading && !results.isError && resultPage?.items.length === 0 ? (
        <section className="bs-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
          <SearchSheetIllustration />
          <h2 className="font-display text-[22px] font-bold text-[var(--ink)]">
            No results
          </h2>
          <p className="max-w-md text-[15px] text-[var(--text-2)]">
            Nothing matched “{query}”. Try a shorter keyword or browse your semester courses.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button type="button" variant="secondary" onClick={() => router.push("/search")}>
              Clear search
            </Button>
            <Button asChild>
              <Link href="/courses">Browse courses</Link>
            </Button>
          </div>
        </section>
      ) : null}

      {!loading && resultPage && resultPage.items.length > 0 ? (
        <section className="bs-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-c)] px-5 py-3 text-[13px] font-semibold text-[var(--text-3)]">
            <span>Results</span>
            <span className="tnum">
              {resultPage.total} {resultPage.total === 1 ? "result" : "results"}
            </span>
          </div>
          <ul>
            {resultPage.items.map((item) => {
              const tile = fileTileMeta(item.mimeType);
              const audience = AUDIENCE_META[item.audience];
              const AudienceIcon = audience.icon;
              return (
                <li key={item.id} className="border-b border-[var(--border-c)] last:border-b-0">
                  <ResourceRow
                    href={`/resources/${item.id}?courseId=${encodeURIComponent(item.course.id)}`}
                    fileType={tile.label}
                    title={item.title}
                    meta={`${item.course.name} · ${item.department.name} · ${item.uploader.name} · ${formatResourceType(item.resourceType)} · v${item.versionNo ?? 1}`}
                    className="border-b-0"
                    badge={
                      <Badge variant="outline">
                        <AudienceIcon className="size-3.5" aria-hidden="true" />
                        {audience.label}
                      </Badge>
                    }
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {resultPage && resultPage.totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-3 pt-2" aria-label="Search results pages">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1 || results.isFetching}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Previous
          </Button>
          <span className="min-w-28 text-center text-[14px] text-[var(--text-3)] tnum">
            Page {page} of {resultPage.totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page >= resultPage.totalPages || results.isFetching}
            onClick={() => setPage((current) => Math.min(resultPage.totalPages, current + 1))}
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
          Loading search…
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
