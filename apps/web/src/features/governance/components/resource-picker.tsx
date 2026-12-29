"use client";

import { Search } from "lucide-react";
import { useId, useState } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AUDIENCE_META, formatResourceState, formatResourceType } from "@/features/resources/format";
import { useResourceList } from "@/features/resources/hooks";
import { getErrorMessage } from "@/lib/api";
import { useDebouncedValue } from "@/lib/use-debounced-value";

export interface ResourceSelection {
  id: string;
  label: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Select a resource from the signed-in Platform Admin's readable library, or
 * enter its UUID directly for rows outside that library. Uses only existing
 * read endpoints — governance overrides and revokes never invent new APIs.
 */
export function ResourcePicker({
  label,
  onSelect,
}: {
  label: string;
  onSelect: (selection: ResourceSelection) => void;
}) {
  const inputId = useId();
  const [mode, setMode] = useState<"search" | "manual">("search");
  const [query, setQuery] = useState("");
  const [manualId, setManualId] = useState("");
  const [manualError, setManualError] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const keyword = debouncedQuery.trim();
  const results = useResourceList({ keyword: keyword || undefined, page: 1, pageSize: 6, sort: "title" });

  const submitManual = () => {
    const candidate = manualId.trim();
    if (!UUID_PATTERN.test(candidate)) {
      setManualError("Enter a full resource UUID (for example 3f8c2a1e-…).");
      return;
    }
    setManualError("");
    onSelect({ id: candidate, label: `Resource ${candidate.slice(0, 8)}…` });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          {label}
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="How to choose a resource">
          <Button
            type="button"
            size="sm"
            variant={mode === "search" ? "default" : "outline"}
            className="min-h-[48px]"
            aria-pressed={mode === "search"}
            onClick={() => setMode("search")}
          >
            Search library
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "manual" ? "default" : "outline"}
            className="min-h-[48px]"
            aria-pressed={mode === "manual"}
            onClick={() => setMode("manual")}
          >
            Enter ID
          </Button>
        </div>
      </div>

      {mode === "search" ? (
        <>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[var(--text-3)]"
              aria-hidden="true"
            />
            <Input
              id={inputId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title, tag, or course…"
              className="min-h-[48px] pl-11"
              autoComplete="off"
            />
          </div>
          <p className="text-[13px] text-muted-foreground">
            Shows files you can read in your Platform Admin library. Use Enter ID for pending, private, or
            hidden resources.
          </p>

          {results.isPending ? <LoadingState label="Searching resources…" /> : null}
          {results.isError ? (
            <ErrorState
              title="Could not search resources"
              description={getErrorMessage(results.error)}
              onRetry={() => void results.refetch()}
            />
          ) : null}
          {results.data && results.data.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--dashed)] bg-[var(--app)] px-4 py-3 text-sm text-[var(--text-2)]">
              {keyword ? `No readable resource matches “${keyword}”.` : "No readable resources yet."}
            </p>
          ) : null}
          {results.data && results.data.items.length > 0 ? (
            <ul className="flex flex-col gap-2" aria-label="Resource search results">
              {results.data.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelect({ id: item.id, label: item.title })}
                    className="flex min-h-[56px] w-full flex-col gap-1 rounded-xl border border-[var(--border-c)] bg-[var(--panel)] px-4 py-3 text-left transition-colors duration-150 ease-[var(--ease-out)] hover:bg-[var(--app)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] active:scale-[0.99] motion-reduce:active:scale-100"
                  >
                    <span className="break-words text-sm font-semibold text-[var(--ink)]">{item.title}</span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--text-3)]">
                      <span>{item.uploader.name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatResourceType(item.resourceType)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatResourceState(item.state)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{AUDIENCE_META[item.audience].label}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {results.data && results.data.total > results.data.items.length ? (
            <p className="text-[12px] text-[var(--text-3)]">
              Showing {results.data.items.length} of {results.data.total} matching files. Add a keyword to narrow the list.
            </p>
          ) : null}
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Input
              id={inputId}
              value={manualId}
              onChange={(event) => {
                setManualId(event.target.value);
                setManualError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  submitManual();
                }
              }}
              placeholder="Paste a resource UUID"
              className="min-h-[48px] min-w-[220px] flex-1 font-mono text-[13px]"
              autoComplete="off"
              spellCheck={false}
            />
            <Button type="button" className="min-h-[48px]" onClick={submitManual}>
              Use ID
            </Button>
          </div>
          {manualError ? (
            <p className="text-sm text-[var(--danger-c)]" role="alert">
              {manualError}
            </p>
          ) : null}
          <p className="text-[13px] text-muted-foreground">
            The ID is checked against your read scope. If the resource is hidden from normal browsing, you can
            still submit the override fields you explicitly enter.
          </p>
        </div>
      )}
    </div>
  );
}

export function SelectedResourceRow({
  selection,
  title,
  onChange,
}: {
  selection: ResourceSelection;
  title?: string;
  onChange: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-c)] bg-[var(--app)] px-4 py-3">
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold text-[var(--ink)]">{title ?? selection.label}</p>
        <p className="truncate font-mono text-[12px] text-[var(--text-3)]">{selection.id}</p>
      </div>
      <Button type="button" variant="outline" size="sm" className="min-h-[48px]" onClick={onChange}>
        Change
      </Button>
    </div>
  );
}
