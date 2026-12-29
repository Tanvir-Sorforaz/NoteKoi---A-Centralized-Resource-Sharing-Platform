"use client";

import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BlueShelfEmptyState } from "@/components/empty-state";
import { QueueClearIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Chip, ChipTab } from "@/components/ui/chip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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
import { useCollegeDetail } from "@/features/academic/hooks";
import { useMe } from "@/features/auth/hooks/use-auth";
import { getErrorMessage } from "@/lib/api";
import { useApproveTeacher, useAssignTeacherDepartments, useRejectTeacher, useTeacherVerifications } from "../hooks";
import type { TeacherVerificationItem } from "../types";
import { RejectForm } from "./reject-form";

type TeacherTab = "waiting" | "verified";

export function TeacherVerificationQueue() {
  const [tab, setTab] = useState<TeacherTab>("waiting");
  const queue = useTeacherVerifications({ status: tab === "waiting" ? "PENDING_VERIFICATION" : "ACTIVE" });
  const me = useMe();
  const collegeName = me.data?.profile?.kind === "teacher" ? me.data.profile.college.name : "your college";
  const count = queue.data?.length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Teachers"
        description={`Verify teachers who register for ${collegeName}.`}
      />

      <Panel>
        <PanelToolbar>
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Teacher verification status">
            <ChipTab active={tab === "waiting"} onClick={() => setTab("waiting")}>
              Waiting for verification
            </ChipTab>
            <ChipTab active={tab === "verified"} onClick={() => setTab("verified")}>
              Verified
            </ChipTab>
          </div>
          <span className="text-[13px] font-semibold text-[var(--text-3)] tnum" role="status">
            {queue.isPending ? "Loading…" : `${count} ${count === 1 ? "teacher" : "teachers"}`}
          </span>
        </PanelToolbar>

        {queue.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading teachers…" />
          </div>
        ) : null}
        {queue.isError ? (
          <div className="p-6">
            <StatePanel
              variant="error"
              className="border-0 p-4"
              title="Could not load teachers"
              description={getErrorMessage(queue.error)}
              action={
                <Button type="button" variant="secondary" onClick={() => void queue.refetch()}>
                  Retry
                </Button>
              }
            />
          </div>
        ) : null}
        {queue.data?.length === 0 ? (
          <BlueShelfEmptyState
            illustration={<QueueClearIllustration />}
            title={tab === "waiting" ? "No teachers are waiting" : "No verified teachers yet"}
            description={
              tab === "waiting"
                ? `New teacher registrations for ${collegeName} will appear here.`
                : "Approved teachers for your college appear here."
            }
          />
        ) : null}

        {queue.data && queue.data.length > 0 ? (
          <DataTable>
            <DataTableHead>
              <tr>
                <DataTableHeaderCell>Teacher</DataTableHeaderCell>
                <DataTableHeaderCell>Departments</DataTableHeaderCell>
                <DataTableHeaderCell>{tab === "waiting" ? "Email" : "Status"}</DataTableHeaderCell>
                <DataTableHeaderCell className="text-right">
                  {tab === "waiting" ? "Decision" : "Actions"}
                </DataTableHeaderCell>
              </tr>
            </DataTableHead>
            <DataTableBody>
              {queue.data.map((item) => (
                <TeacherRow key={item.profileId} item={item} waiting={tab === "waiting"} />
              ))}
            </DataTableBody>
          </DataTable>
        ) : null}
      </Panel>
    </div>
  );
}

function TeacherRow({ item, waiting }: { item: TeacherVerificationItem; waiting: boolean }) {
  const approve = useApproveTeacher();
  const reject = useRejectTeacher();
  const assign = useAssignTeacherDepartments();
  const [rejecting, setRejecting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const emailVerified = Boolean(item.emailVerifiedAt);

  const handleReject = async (reason: string) => {
    try {
      await reject.mutateAsync({ profileId: item.profileId, reason });
      setRejecting(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <>
      <DataTableRow>
        <DataTableCell>
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--primary-tint)] text-[13px] font-bold text-[var(--primary-c)]">
              {item.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-[var(--ink)]">{item.name}</p>
              <span className="mt-0.5 inline-block rounded-full bg-[var(--app)] px-2 py-0.5 text-[12px] font-semibold text-[var(--text-3)]">
                Teacher
              </span>
            </div>
          </div>
        </DataTableCell>
        <DataTableCell>
          <div className="flex flex-wrap gap-1.5">
            {item.departments.length ? (
              item.departments.map((department) => (
                <Chip key={department.id} tone="neutral">
                  {department.name}
                </Chip>
              ))
            ) : (
              <span className="text-[13px] text-[var(--text-3)]">No departments</span>
            )}
          </div>
        </DataTableCell>
        <DataTableCell>
          {waiting ? (
            <Chip tone={emailVerified ? "success" : "warning"} dot>
              {emailVerified ? "Email verified" : "Email not verified"}
            </Chip>
          ) : (
            <Chip tone="success" dot>
              Active
            </Chip>
          )}
        </DataTableCell>
        <DataTableCell className="text-right">
          {waiting ? (
            <div className="inline-flex items-center justify-end gap-2">
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                Approve
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="text-[var(--alert)] hover:border-[var(--alert)] hover:bg-[var(--danger-tint)]"
                onClick={() => setRejecting((open) => !open)}
              >
                Reject
              </Button>
            </div>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="secondary" aria-label={`Actions for ${item.name}`}>
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setDialogOpen(true)}>Edit departments</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </DataTableCell>
      </DataTableRow>

      {rejecting ? (
        <tr className="bg-[var(--app)]/50">
          <td colSpan={4} className="px-5 py-4">
            <RejectForm
              title={`Reason for rejecting ${item.name}`}
              isPending={reject.isPending}
              onCancel={() => setRejecting(false)}
              onSubmit={handleReject}
            />
          </td>
        </tr>
      ) : null}

      {dialogOpen ? (
        <TeacherDepartmentsDialog
          item={item}
          approving={waiting}
          busy={approve.isPending || assign.isPending}
          onClose={() => setDialogOpen(false)}
          onSave={async (departmentIds) => {
            try {
              await assign.mutateAsync({ profileId: item.profileId, departmentIds });
              if (waiting) await approve.mutateAsync(item.profileId);
              setDialogOpen(false);
            } catch (error) {
              toast.error(getErrorMessage(error));
              throw error;
            }
          }}
        />
      ) : null}
    </>
  );
}

function TeacherDepartmentsDialog({
  item,
  approving,
  busy,
  onClose,
  onSave,
}: {
  item: TeacherVerificationItem;
  approving: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (departmentIds: string[]) => Promise<void>;
}) {
  const college = useCollegeDetail(item.college.id);
  const [selected, setSelected] = useState(item.departments.map((department) => department.id));
  const [error, setError] = useState("");
  const eligible = college.data?.departments.filter((department) => department.isActive) ?? [];
  const toggle = (id: string) =>
    setSelected((value) => (value.includes(id) ? value.filter((itemId) => itemId !== id) : [...value, id]));

  const save = async () => {
    if (selected.length === 0) {
      setError("Select at least one department.");
      return;
    }
    setError("");
    try {
      await onSave(selected);
    } catch {
      setError("The changes could not be saved. Review the error message and try again.");
    }
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[var(--backdrop)] p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        className="w-full max-w-[480px] rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-6 shadow-[var(--shadow-elevated)]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="teacher-departments-title"
      >
        <h2 id="teacher-departments-title" className="font-display text-[22px] font-bold text-[var(--ink)]">
          {approving ? `Verify ${item.name}` : `Edit ${item.name}'s departments`}
        </h2>
        <p className="mt-1 text-[14px] text-[var(--text-2)]">
          Choose departments adopted by {item.college.name}.
        </p>
        <div className="mt-4">
          {college.isPending ? <LoadingState label="Loading departments…" /> : null}
          {college.isError ? (
            <p className="text-[14px] font-semibold text-[var(--danger-c)]">{getErrorMessage(college.error)}</p>
          ) : null}
          {college.data && eligible.length === 0 ? (
            <p className="text-[14px] text-[var(--text-3)]">No active departments are available.</p>
          ) : null}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {eligible.map((department) => (
              <label
                key={department.id}
                className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[12px] border border-[var(--border-c)] bg-[var(--app)] px-3 text-[14px] font-semibold text-[var(--ink)]"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(department.id)}
                  onChange={() => toggle(department.id)}
                  className="size-4 accent-[var(--primary-c)]"
                />
                {department.name}
              </label>
            ))}
          </div>
        </div>
        {error ? (
          <p className="mt-3 text-[13px] font-semibold text-[var(--danger-c)]" role="alert">
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            onClick={() => void save()}
            disabled={busy || college.isPending || !college.data || eligible.length === 0}
          >
            {busy ? "Saving…" : approving ? "Verify teacher" : "Save departments"}
          </Button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
