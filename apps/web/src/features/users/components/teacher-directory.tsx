"use client";

import { Building2, Layers } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { SearchInput } from "@/components/search-input";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelToolbar } from "@/components/ui/panel";
import { motionTokens } from "@/lib/motion";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { roleLabel } from "../format";
import { useTeachers } from "../hooks";

/**
 * S2-F4 — verified teachers of the caller's college(s)
 * (`GET /users/teachers`). Department assignment happens in the teacher queue.
 */
export function TeacherDirectory() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const teachers = useTeachers({ q: debouncedSearch || undefined, limit: 50 });
  const count = teachers.data?.length ?? 0;
  const countLabel = teachers.data
    ? `${count} ${count === 1 ? "teacher" : "teachers"}`
    : teachers.isPending
      ? "Loading teachers…"
      : teachers.isError
        ? "Teacher count unavailable"
        : "0 teachers";

  return (
    <Panel>
      <PanelToolbar className="items-start px-4 py-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-[var(--ink)]">
              Verified teachers
            </h2>
            <span className="text-[13px] font-semibold text-[var(--text-3)]" role="status">
              {countLabel}
            </span>
          </div>
          <p className="mt-1 text-sm text-[var(--text-2)]">
            A Sub Admin is always chosen from this list.
          </p>
        </div>
        <SearchInput
          label="Search teachers"
          value={search}
          onChange={setSearch}
          placeholder="Name or email…"
        />
      </PanelToolbar>

      {teachers.isPending ? (
        <div className="p-5">
          <LoadingState label="Loading teachers…" />
        </div>
      ) : null}
      {teachers.isError ? (
        <div className="p-5">
          <ErrorState
            title="Could not load teachers"
            description={teachers.error instanceof Error ? teachers.error.message : undefined}
            onRetry={() => void teachers.refetch()}
          />
        </div>
      ) : null}
      {teachers.data && teachers.data.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="No teacher found"
            description={
              debouncedSearch
                ? "No verified teacher matches that search in your scope."
                : "Teachers appear here once you approve their registration."
            }
          />
        </div>
      ) : null}

      {teachers.data && teachers.data.length > 0 ? (
        <ul aria-label="Verified teachers" className="divide-y divide-[var(--border-c)]">
          <AnimatePresence initial={false}>
            {teachers.data.map((teacher) => (
              <m.li
                key={teacher.profileId}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={motionTokens.spring.indicator}
                className="min-w-0"
              >
                <article className="grid gap-3 px-4 py-4 transition-colors hover:bg-[var(--app)]/45 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] sm:items-center sm:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--primary-tint)] text-sm font-semibold text-[var(--primary-c)]"
                    >
                      {teacherInitials(teacher.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--ink)]">{teacher.name}</p>
                      <a
                        href={`mailto:${teacher.email}`}
                        className="block truncate text-[13px] text-[var(--text-2)] underline-offset-2 hover:underline"
                      >
                        {teacher.email}
                      </a>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-col gap-1 text-[13px] text-[var(--text-2)]">
                    <p className="flex min-w-0 items-center gap-1.5">
                      <Building2 className="size-3.5 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
                      <span className="truncate">{teacher.college.name}</span>
                    </p>
                    <p className="flex min-w-0 items-center gap-1.5">
                      <Layers className="size-3.5 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
                      <span className="min-w-0 break-words">
                        {teacher.departments.length > 0
                          ? teacher.departments.map((department) => department.name).join(", ")
                          : "No department yet"}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {teacher.roles.length === 0 ? (
                      <Badge variant="secondary">No role</Badge>
                    ) : (
                      teacher.roles.map((role) => (
                        <Badge key={role.id} variant="default">
                          {roleLabel(role.role)}
                        </Badge>
                      ))
                    )}
                  </div>
                </article>
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : null}
    </Panel>
  );
}

function teacherInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? "")
      .join("")
      .toUpperCase() || "T"
  );
}
