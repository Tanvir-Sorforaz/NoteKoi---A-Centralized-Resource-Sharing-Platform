"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { RequireAuth } from "@/components/auth-guard";
import { BlueShelfEmptyState } from "@/components/empty-state";
import { QueueClearIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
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
import { useMe } from "@/features/auth/hooks/use-auth";
import { RejectForm } from "@/features/users/components/reject-form";
import {
  useApproveStudent,
  useBatchStudents,
  useRejectStudent,
  useStudentVerifications,
} from "@/features/users/hooks";
import type { BatchStudentItem, StudentVerificationItem } from "@/features/users/types";
import { getErrorMessage } from "@/lib/api";

function batchName(item: Pick<BatchStudentItem, "department" | "session">) {
  const prefix = `${item.department.name}, `;
  return item.session.name.startsWith(prefix)
    ? item.session.name.slice(prefix.length)
    : item.session.name;
}

function StudentsContent() {
  const me = useMe();
  const router = useRouter();
  const user = me.data;
  const isCr = user?.roles.some((item) => item.role === "CR" || item.role === "CO_CR") ?? false;
  const canView = user?.type === "STUDENT" && user.profile?.kind === "student";
  const [tab, setTab] = useState<"waiting" | "members">("waiting");
  const [search, setSearch] = useState("");
  const waiting = useStudentVerifications({ status: "PENDING_VERIFICATION" }, isCr);
  const members = useBatchStudents({ q: search.trim() || undefined }, tab === "members" && Boolean(canView));

  useEffect(() => {
    if (user && canView) setTab(isCr ? "waiting" : "members");
    if (user && !canView) router.replace("/dashboard");
  }, [canView, isCr, router, user]);

  if (!user || !canView) return <LoadingState label="Loading students…" />;

  const profile = user.profile;
  if (!profile || profile.kind !== "student") return null;

  const isWaitingTab = tab === "waiting" && isCr;
  const activeCount = isWaitingTab ? (waiting.data?.length ?? 0) : (members.data?.length ?? 0);
  const activeLoading = isWaitingTab ? waiting.isPending : members.isPending;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Students"
        description={
          isWaitingTab
            ? `Your batch: ${profile.department.name}, ${batchName(profile)}. Verify new students who register for it.`
            : `Members of ${profile.department.name}, ${batchName(profile)}.`
        }
      />

      <Panel>
        <PanelToolbar>
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Student lists">
            {isCr ? (
              <ChipTab active={tab === "waiting"} onClick={() => setTab("waiting")}>
                Waiting for verification
              </ChipTab>
            ) : null}
            <ChipTab active={tab === "members" || !isCr} onClick={() => setTab("members")}>
              Batch members
            </ChipTab>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isWaitingTab ? (
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--text-3)]"
                  aria-hidden="true"
                />
                <input
                  id="batch-student-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={isCr ? "Search name or reg no" : "Search name"}
                  aria-label="Search students"
                  className="bs-search-input h-[44px] pl-10"
                />
              </div>
            ) : null}
            <span className="text-[13px] font-semibold text-[var(--text-3)] tnum" role="status">
              {activeLoading ? "Loading…" : `${activeCount} ${activeCount === 1 ? "student" : "students"}`}
            </span>
          </div>
        </PanelToolbar>

        {isWaitingTab ? (
          <VerificationList
            items={waiting.data ?? []}
            loading={waiting.isPending}
            error={waiting.isError ? getErrorMessage(waiting.error) : null}
            onRetry={() => void waiting.refetch()}
          />
        ) : (
          <MemberList
            items={members.data ?? []}
            isCr={isCr}
            loading={members.isPending}
            error={members.isError ? getErrorMessage(members.error) : null}
            onRetry={() => void members.refetch()}
          />
        )}
      </Panel>
    </div>
  );
}

function PersonCell({ name, role }: { name: string; role: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--app)] text-[13px] font-bold text-[var(--ink)]"
        aria-hidden="true"
      >
        {name.trim().charAt(0).toUpperCase() || "S"}
      </span>
      <div className="min-w-0">
        <p className="truncate text-[14px] font-semibold text-[var(--ink)]">{name}</p>
        <span className="mt-0.5 inline-block rounded-full bg-[var(--app)] px-2 py-0.5 text-[12px] font-semibold text-[var(--text-3)]">
          {role}
        </span>
      </div>
    </div>
  );
}

function VerificationList({
  items,
  loading,
  error,
  onRetry,
}: {
  items: StudentVerificationItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="p-5">
        <LoadingState label="Loading students awaiting verification…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-6">
        <StatePanel
          variant="error"
          className="border-0 p-4"
          title="Could not load pending students"
          description={error}
          action={
            <Button type="button" variant="secondary" onClick={onRetry}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <BlueShelfEmptyState
        illustration={<QueueClearIllustration />}
        title="No students are waiting"
        description="New student registrations for your batch will appear here for verification."
      />
    );
  }

  return (
    <>
      <div className="hidden md:block">
        <DataTable>
          <DataTableHead>
            <tr>
              <DataTableHeaderCell>Student</DataTableHeaderCell>
              <DataTableHeaderCell>Reg no</DataTableHeaderCell>
              <DataTableHeaderCell>Email</DataTableHeaderCell>
              <DataTableHeaderCell>Batch</DataTableHeaderCell>
              <DataTableHeaderCell className="text-right">Decision</DataTableHeaderCell>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {items.map((item) => (
              <VerificationTableRow key={item.profileId} item={item} />
            ))}
          </DataTableBody>
        </DataTable>
      </div>

      <ul className="divide-y divide-[var(--border-c)] md:hidden">
        {items.map((item) => (
          <li key={item.profileId} className="p-4">
            <VerificationMobileCard item={item} />
          </li>
        ))}
      </ul>
    </>
  );
}

function VerificationTableRow({ item }: { item: StudentVerificationItem }) {
  const approve = useApproveStudent();
  const reject = useRejectStudent();
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState("");

  const decide = async (reason?: string) => {
    setError("");
    try {
      if (reason) await reject.mutateAsync({ profileId: item.profileId, reason });
      else await approve.mutateAsync(item.profileId);
      setRejecting(false);
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  };

  return (
    <>
      <DataTableRow>
        <DataTableCell>
          <PersonCell name={item.name} role="Student" />
        </DataTableCell>
        <DataTableCell className="tnum whitespace-nowrap text-[var(--text-2)]">
          {item.regNo}
        </DataTableCell>
        <DataTableCell>
          <Chip tone={item.emailVerifiedAt ? "success" : "warning"} dot>
            {item.emailVerifiedAt ? "Email verified" : "Email not verified"}
          </Chip>
        </DataTableCell>
        <DataTableCell className="whitespace-nowrap text-[var(--text-2)]">
          {item.department.name}, {batchName(item)}
        </DataTableCell>
        <DataTableCell className="text-right">
          <div className="inline-flex items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => void decide()}
              disabled={approve.isPending || reject.isPending}
            >
              {approve.isPending ? "Approving…" : "Approve"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="text-[var(--alert)] hover:border-[var(--alert)] hover:bg-[var(--danger-tint)]"
              onClick={() => {
                setRejecting((value) => !value);
                setError("");
              }}
              disabled={approve.isPending || reject.isPending}
            >
              Reject
            </Button>
          </div>
        </DataTableCell>
      </DataTableRow>
      {rejecting ? (
        <tr className="bg-[var(--app)]/50">
          <td colSpan={5} className="px-5 py-4">
            <RejectForm
              title="Why is the registration rejected? The student will see this."
              isPending={reject.isPending}
              onCancel={() => {
                setRejecting(false);
                setError("");
              }}
              onSubmit={(reason) => decide(reason)}
            />
            {error ? (
              <p className="mt-2 text-[13px] font-semibold text-[var(--danger-c)]" role="alert">
                {error}
              </p>
            ) : null}
          </td>
        </tr>
      ) : null}
    </>
  );
}

function VerificationMobileCard({ item }: { item: StudentVerificationItem }) {
  const approve = useApproveStudent();
  const reject = useRejectStudent();
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState("");

  const decide = async (reason?: string) => {
    setError("");
    try {
      if (reason) await reject.mutateAsync({ profileId: item.profileId, reason });
      else await approve.mutateAsync(item.profileId);
      setRejecting(false);
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  };

  return (
    <article className="flex flex-col gap-3">
      <PersonCell name={item.name} role="Student" />
      <p className="text-[14px] text-[var(--text-2)] tnum">
        Reg {item.regNo} · {item.department.name}, {batchName(item)}
      </p>
      <div>
        <Chip tone={item.emailVerifiedAt ? "success" : "warning"} dot>
          {item.emailVerifiedAt ? "Email verified" : "Email not verified"}
        </Chip>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button
          type="button"
          onClick={() => void decide()}
          disabled={approve.isPending || reject.isPending}
        >
          {approve.isPending ? "Approving…" : "Approve"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="text-[var(--alert)] hover:border-[var(--alert)] hover:bg-[var(--danger-tint)]"
          onClick={() => {
            setRejecting((value) => !value);
            setError("");
          }}
          disabled={approve.isPending || reject.isPending}
        >
          Reject
        </Button>
      </div>
      {rejecting ? (
        <div className="rounded-[16px] border border-[var(--border-c)] bg-[var(--app)] p-3.5">
          <RejectForm
            title="Why is the registration rejected? The student will see this."
            isPending={reject.isPending}
            onCancel={() => {
              setRejecting(false);
              setError("");
            }}
            onSubmit={(reason) => decide(reason)}
          />
          {error ? (
            <p className="mt-2 text-[13px] font-semibold text-[var(--danger-c)]" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function MemberList({
  items,
  isCr,
  loading,
  error,
  onRetry,
}: {
  items: BatchStudentItem[];
  isCr: boolean;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="p-5">
        <LoadingState label="Loading batch members…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-6">
        <StatePanel
          variant="error"
          className="border-0 p-4"
          title="Could not load batch members"
          description={error}
          action={
            <Button type="button" variant="secondary" onClick={onRetry}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <BlueShelfEmptyState
        title="No members yet"
        description="Verified students in your batch will appear here."
      />
    );
  }

  return (
    <>
      <div className="hidden md:block">
        <DataTable>
          <DataTableHead>
            <tr>
              <DataTableHeaderCell>Student</DataTableHeaderCell>
              {isCr ? <DataTableHeaderCell>Reg no</DataTableHeaderCell> : null}
              <DataTableHeaderCell>Batch</DataTableHeaderCell>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {items.map((item) => (
              <DataTableRow key={item.profileId}>
                <DataTableCell>
                  <PersonCell
                    name={item.name}
                    role={item.role === "CO_CR" ? "Co-CR" : item.role === "CR" ? "CR" : "Student"}
                  />
                </DataTableCell>
                {isCr ? (
                  <DataTableCell className="tnum text-[var(--text-2)]">{item.regNo}</DataTableCell>
                ) : null}
                <DataTableCell className="text-[var(--text-2)]">
                  {item.department.name}, {batchName(item)}
                </DataTableCell>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      </div>

      <ul className="divide-y divide-[var(--border-c)] md:hidden">
        {items.map((item) => (
          <li key={item.profileId} className="flex flex-col gap-2 p-4">
            <PersonCell
              name={item.name}
              role={item.role === "CO_CR" ? "Co-CR" : item.role === "CR" ? "CR" : "Student"}
            />
            <p className="text-[14px] text-[var(--text-2)] tnum">
              {isCr && item.regNo ? `Reg ${item.regNo} · ` : ""}
              {item.department.name}, {batchName(item)}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function StudentsPage() {
  return (
    <RequireAuth>
      <StudentsContent />
    </RequireAuth>
  );
}
