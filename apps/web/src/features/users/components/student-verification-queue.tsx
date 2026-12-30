"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BlueShelfEmptyState } from "@/components/empty-state";
import { QueueClearIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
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
import { Select } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api";
import type { ProfileVerificationStatus } from "@/features/auth/types";
import { formatDate, verificationLabel } from "../format";
import { useApproveStudent, useRejectStudent, useStudentVerifications } from "../hooks";
import type { StudentVerificationItem } from "../types";
import { RejectForm } from "./reject-form";

const STATUS_OPTIONS: { value: ProfileVerificationStatus; label: string }[] = [
  { value: "PENDING_VERIFICATION", label: "Pending" },
  { value: "ACTIVE", label: "Verified" },
  { value: "REJECTED", label: "Rejected" },
];

const statusTone = (status: ProfileVerificationStatus) => {
  if (status === "ACTIVE") return "success" as const;
  if (status === "REJECTED") return "danger" as const;
  return "warning" as const;
};

/** CR / Co-CR queue for students of their own batch inside a unified Panel + DataTable. */
export function StudentVerificationQueue() {
  const [status, setStatus] = useState<ProfileVerificationStatus>("PENDING_VERIFICATION");
  const queue = useStudentVerifications({ status });
  const count = queue.data?.length ?? 0;

  return (
    <Panel>
      <PanelToolbar>
        <div className="w-full sm:w-48">
          <Select
            aria-label="Filter students by status"
            value={status}
            onChange={(event) => setStatus(event.target.value as ProfileVerificationStatus)}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
        <span className="text-[13px] font-semibold text-[var(--text-3)] tnum" role="status">
          {queue.isPending ? "Loading…" : `${count} ${count === 1 ? "student" : "students"}`}
        </span>
      </PanelToolbar>

      {queue.isPending ? (
        <div className="p-5">
          <LoadingState label="Loading the student queue…" />
        </div>
      ) : null}
      {queue.isError ? (
        <div className="p-6">
          <StatePanel
            variant="error"
            className="border-0 p-4"
            title="Could not load the student queue"
            description={queue.error instanceof Error ? queue.error.message : "Check your connection and try again."}
            action={
              <Button type="button" variant="secondary" onClick={() => void queue.refetch()}>
                Retry
              </Button>
            }
          />
        </div>
      ) : null}
      {queue.data && queue.data.length === 0 ? (
        <BlueShelfEmptyState
          illustration={<QueueClearIllustration />}
          title={status === "PENDING_VERIFICATION" ? "No student is waiting" : "Nothing in this view"}
          description={
            status === "PENDING_VERIFICATION"
              ? "New registrations of your batch will show up in this list."
              : "Try another status filter."
          }
        />
      ) : null}

      {queue.data && queue.data.length > 0 ? (
        <DataTable>
          <DataTableHead>
            <tr>
              <DataTableHeaderCell>Student</DataTableHeaderCell>
              <DataTableHeaderCell>Reg no</DataTableHeaderCell>
              <DataTableHeaderCell>Email</DataTableHeaderCell>
              <DataTableHeaderCell>Registered</DataTableHeaderCell>
              <DataTableHeaderCell>Status</DataTableHeaderCell>
              <DataTableHeaderCell className="text-right">Decision</DataTableHeaderCell>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {queue.data.map((item) => (
              <StudentRow key={item.profileId} item={item} />
            ))}
          </DataTableBody>
        </DataTable>
      ) : null}
    </Panel>
  );
}

function StudentRow({ item }: { item: StudentVerificationItem }) {
  const approve = useApproveStudent();
  const reject = useRejectStudent();
  const [isRejecting, setIsRejecting] = useState(false);

  const handleApprove = async () => {
    try {
      await approve.mutateAsync(item.profileId);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleReject = async (reason: string) => {
    try {
      await reject.mutateAsync({ profileId: item.profileId, reason });
      setIsRejecting(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const isPending = item.verificationStatus === "PENDING_VERIFICATION";

  return (
    <>
      <DataTableRow>
        <DataTableCell>
          <div className="min-w-0">
            <p className="font-semibold text-[var(--ink)]">{item.name}</p>
            <p className="truncate text-[13px] text-[var(--text-3)]">{item.email}</p>
          </div>
        </DataTableCell>
        <DataTableCell className="tnum whitespace-nowrap text-[var(--text-2)]">
          {item.regNo}
        </DataTableCell>
        <DataTableCell>
          <Chip tone={item.emailVerifiedAt ? "success" : "warning"} dot>
            {item.emailVerifiedAt ? "Email verified" : "Email pending"}
          </Chip>
        </DataTableCell>
        <DataTableCell className="tnum whitespace-nowrap text-[var(--text-2)]">
          {formatDate(item.registeredAt)}
        </DataTableCell>
        <DataTableCell>
          <Chip tone={statusTone(item.verificationStatus)} dot>
            {verificationLabel(item.verificationStatus)}
          </Chip>
        </DataTableCell>
        <DataTableCell className="text-right">
          {isPending ? (
            <div className="inline-flex items-center justify-end gap-2">
              <Button size="sm" onClick={handleApprove} disabled={approve.isPending}>
                {approve.isPending ? "Approving…" : "Approve"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="text-[var(--alert)] hover:border-[var(--alert)] hover:bg-[var(--danger-tint)]"
                onClick={() => setIsRejecting((v) => !v)}
                disabled={reject.isPending}
              >
                Reject
              </Button>
            </div>
          ) : (
            <span className="text-[13px] text-[var(--text-3)]">—</span>
          )}
        </DataTableCell>
      </DataTableRow>
      {isPending && isRejecting ? (
        <tr className="bg-[var(--app)]/50">
          <td colSpan={6} className="px-5 py-4">
            <RejectForm
              title={`Reject ${item.name}`}
              isPending={reject.isPending}
              onCancel={() => setIsRejecting(false)}
              onSubmit={handleReject}
            />
          </td>
        </tr>
      ) : null}
    </>
  );
}
