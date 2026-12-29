"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { BlueShelfEmptyState } from "@/components/empty-state";
import { ErrorState, LoadingState } from "@/components/states";
import { Chip } from "@/components/ui/chip";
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
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { roleLabel } from "../format";
import { useStudents } from "../hooks";

/** Verified students the caller may appoint to a role (`GET /users/students`). */
export function StudentDirectory() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const students = useStudents({ q: debouncedSearch || undefined, limit: 50 });
  const count = students.data?.length ?? 0;

  return (
    <Panel>
      <PanelToolbar>
        <div className="relative w-full sm:w-80">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--text-3)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, email or registration number…"
            aria-label="Search students"
            className="bs-search-input h-[44px] pl-10"
          />
        </div>
        <span className="text-[13px] font-semibold text-[var(--text-3)] tnum" role="status">
          {students.isPending ? "Loading…" : `${count} ${count === 1 ? "student" : "students"}`}
        </span>
      </PanelToolbar>

      {students.isPending ? (
        <div className="p-5">
          <LoadingState label="Loading students…" />
        </div>
      ) : null}
      {students.isError ? (
        <div className="p-6">
          <ErrorState
            title="Could not load students"
            description={students.error instanceof Error ? students.error.message : undefined}
            onRetry={() => void students.refetch()}
          />
        </div>
      ) : null}
      {students.data && students.data.length === 0 ? (
        <BlueShelfEmptyState
          title="No student found"
          description={
            debouncedSearch
              ? "No verified student matches that search in your scope."
              : "Students appear here once their CR (or you) verifies the registration."
          }
        />
      ) : null}

      {students.data && students.data.length > 0 ? (
        <DataTable>
          <DataTableHead>
            <tr>
              <DataTableHeaderCell>Student</DataTableHeaderCell>
              <DataTableHeaderCell>Reg no</DataTableHeaderCell>
              <DataTableHeaderCell>College and batch</DataTableHeaderCell>
              <DataTableHeaderCell>Roles</DataTableHeaderCell>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {students.data.map((student) => (
              <DataTableRow key={student.profileId}>
                <DataTableCell>
                  <p className="font-semibold text-[var(--ink)]">{student.name}</p>
                  <p className="truncate text-[13px] text-[var(--text-3)]">{student.email}</p>
                </DataTableCell>
                <DataTableCell className="tnum whitespace-nowrap text-[var(--text-2)]">
                  {student.regNo}
                </DataTableCell>
                <DataTableCell className="text-[var(--text-2)]">
                  {student.college.name} · {student.department.name} · {student.session.name}
                </DataTableCell>
                <DataTableCell>
                  <div className="flex flex-wrap gap-1.5">
                    {student.includeOtherColleges ? <Chip tone="neutral">Cross-college access</Chip> : null}
                    {student.roles.length === 0 ? (
                      <Chip tone="neutral">Student</Chip>
                    ) : (
                      student.roles.map((role) => (
                        <Chip key={role.id} tone="primary">
                          {roleLabel(role.role)}
                        </Chip>
                      ))
                    )}
                  </div>
                </DataTableCell>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      ) : null}
    </Panel>
  );
}
