"use client";

import { ArrowLeft, Layers } from "lucide-react";
import Link from "next/link";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/features/users/format";
import { useCollegeDetail } from "../hooks";
import { DepartmentCoursesList } from "./public-colleges-explorer";

/** One college: adopted departments and the courses each department provides. */
export function CollegeDetailView({ collegeId }: { collegeId: string }) {
  const detail = useCollegeDetail(collegeId);

  if (detail.isPending) {
    return (
      <div className="flex flex-col gap-5" role="status" aria-label="Loading college">
        <BackLink />
        <div className="space-y-2">
          <div className="bs-skeleton h-10 w-64 rounded-xl" />
          <div className="bs-skeleton h-5 w-80 rounded-lg" />
        </div>
        <div className="bs-panel h-48 w-full" />
      </div>
    );
  }

  if (detail.isError) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <StatePanel
          variant="error"
          title="Could not load this college"
          description={detail.error instanceof Error ? detail.error.message : "Check your connection and try again."}
          action={
            <Button type="button" variant="secondary" onClick={() => void detail.refetch()}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  const { college, departments, counts } = detail.data;

  return (
    <div className="flex flex-col gap-5">
      <BackLink />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[44px]">
              {college.name}
            </h1>
            {!college.isActive ? (
              <Badge variant="warning">Deactivated</Badge>
            ) : (
              <Badge variant="success" dot>
                Active
              </Badge>
            )}
          </div>
          <p className="text-[16px] text-[var(--text-2)] tnum">
            {departments.length} {departments.length === 1 ? "department" : "departments"} ·{" "}
            {counts.students} {counts.students === 1 ? "student" : "students"} ·{" "}
            {counts.teachers} {counts.teachers === 1 ? "teacher" : "teachers"}
          </p>
        </div>

        <Button asChild size="sm" className="self-start shrink-0 sm:self-end">
          <Link href={`/search?collegeId=${encodeURIComponent(college.id)}`}>
            Browse public resources
          </Link>
        </Button>
      </header>

      {departments.length === 0 ? (
        <StatePanel
          variant="library"
          title="No departments yet"
          description="This college has not adopted any department yet."
        />
      ) : (
        <section className="flex flex-col gap-4" aria-label="Departments and courses">
          {departments.map((department) => (
            <div key={department.id} className="bs-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-[12px] border border-[var(--border-c)] bg-[var(--app)] text-[var(--text-2)]"
                    aria-hidden="true"
                  >
                    <Layers className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/departments/${department.id}`}
                        className="font-display text-[18px] font-bold text-[var(--ink)] hover:text-[var(--primary-c)] hover:underline"
                      >
                        {department.name}
                      </Link>
                      {!department.isActive ? <Badge variant="warning">Deactivated</Badge> : null}
                    </div>
                    <p className="text-[12.5px] text-[var(--text-3)]">
                      Offered since {formatDate(department.adoptedAt)}
                    </p>
                  </div>
                </div>

                <Button asChild variant="secondary" size="sm">
                  <Link
                    href={`/search?collegeId=${encodeURIComponent(college.id)}&departmentId=${encodeURIComponent(department.id)}`}
                  >
                    View resources
                  </Link>
                </Button>
              </div>

              <DepartmentCoursesList collegeId={college.id} departmentId={department.id} />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Button asChild variant="ghost" size="sm" className="w-fit -ml-2">
      <Link href="/colleges">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All colleges
      </Link>
    </Button>
  );
}
