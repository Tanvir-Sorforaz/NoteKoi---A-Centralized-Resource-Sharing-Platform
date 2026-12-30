"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/auth-guard";
import { BlueShelfEmptyState } from "@/components/empty-state";
import { QueueClearIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Chip, ChipTab } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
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
import {
  useApproveDeletionRequest,
  useDenyDeletionRequest,
  useFetchPendingDeletionRequests,
} from "@/features/governance/hooks";
import type { DeletionQueueItem } from "@/features/governance/types";
import {
  useApproveResource,
  useModerationHistory,
  useModerationQueue,
  useOpenResourceForReview,
  useRejectResource,
} from "@/features/moderation/hooks";
import type { ModerationHistoryItem, ModerationQueueItem } from "@/features/moderation/types";
import { getErrorMessage } from "@/lib/api";
import { motionTokens } from "@/lib/motion";

type QueueTab = "waiting" | "in-review" | "done";
type ReviewEntry =
  | { kind: "resource"; item: ModerationQueueItem | ModerationHistoryItem }
  | { kind: "deletion"; item: DeletionQueueItem };

const dateLabel = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

const fileKind = (mimeType: string | null) => {
  if (!mimeType) return "FILE";
  if (mimeType.includes("pdf")) return "PDF";
  if (mimeType.includes("word") || mimeType.includes("document")) return "DOCX";
  if (mimeType.includes("presentation")) return "PPTX";
  if (mimeType.startsWith("image/")) return mimeType.includes("png") ? "PNG" : "JPG";
  return "FILE";
};

const sizeLabel = (size: number | null) => {
  if (size === null) return "Size unknown";
  return size >= 1_000_000
    ? `${(size / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1_000))} KB`;
};

function ReviewQueueContent() {
  const me = useMe();
  const router = useRouter();
  const isCr = me.data?.roles.some((role) => role.role === "CR" || role.role === "CO_CR") ?? false;
  const [tab, setTab] = useState<QueueTab>("waiting");
  const [reasonFor, setReasonFor] = useState("");

  const queue = useModerationQueue(
    tab === "in-review" ? "IN_REVIEW" : "PENDING",
    1,
    isCr && tab !== "done",
    50,
  );
  const history = useModerationHistory(1, isCr && tab === "done");
  const waitingDeletions = useFetchPendingDeletionRequests("PENDING", isCr && tab === "waiting");
  const approvedDeletions = useFetchPendingDeletionRequests("APPROVED", isCr && tab === "done");
  const deniedDeletions = useFetchPendingDeletionRequests("DENIED", isCr && tab === "done");

  useEffect(() => {
    if (me.data && !isCr) router.replace("/dashboard");
  }, [isCr, me.data, router]);

  if (!me.data || !isCr) return <LoadingState label="Checking review access…" />;

  const entries: ReviewEntry[] =
    tab === "done"
      ? [
          ...(history.data?.items ?? []).map((item) => ({ kind: "resource" as const, item })),
          ...(approvedDeletions.data ?? []).map((item) => ({ kind: "deletion" as const, item })),
          ...(deniedDeletions.data ?? []).map((item) => ({ kind: "deletion" as const, item })),
        ]
      : [
          ...(queue.data?.items ?? []).map((item) => ({ kind: "resource" as const, item })),
          ...(tab === "waiting" ? (waitingDeletions.data ?? []) : []).map((item) => ({
            kind: "deletion" as const,
            item,
          })),
        ];

  const activeQueries =
    tab === "done"
      ? [history, approvedDeletions, deniedDeletions]
      : tab === "waiting"
        ? [queue, waitingDeletions]
        : [queue];
  const isLoading = activeQueries.some((query) => query.isPending);
  const errorQuery = activeQueries.find((query) => query.isError);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Review queue"
        description="Review new uploads, updated versions, and deletion requests for your batch."
      />

      <Panel>
        <PanelToolbar>
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Review queue status">
            <ChipTab
              active={tab === "waiting"}
              onClick={() => {
                setTab("waiting");
                setReasonFor("");
              }}
            >
              Waiting
            </ChipTab>
            <ChipTab
              active={tab === "in-review"}
              onClick={() => {
                setTab("in-review");
                setReasonFor("");
              }}
            >
              In review
            </ChipTab>
            <ChipTab
              active={tab === "done"}
              onClick={() => {
                setTab("done");
                setReasonFor("");
              }}
            >
              Done
            </ChipTab>
          </div>
          <span className="text-[13px] font-semibold text-[var(--text-3)] tnum" role="status">
            {isLoading ? "Loading…" : `${entries.length} ${entries.length === 1 ? "request" : "requests"}`}
          </span>
        </PanelToolbar>

        {isLoading ? (
          <div className="p-5">
            <LoadingState label="Loading review requests…" />
          </div>
        ) : null}

        {errorQuery ? (
          <div className="p-6">
            <StatePanel
              variant="error"
              className="border-0 p-4"
              title="Could not load review queue"
              description={getErrorMessage(errorQuery.error)}
              action={
                <Button type="button" variant="secondary" onClick={() => void errorQuery.refetch()}>
                  Retry
                </Button>
              }
            />
          </div>
        ) : null}

        {!isLoading && !errorQuery && entries.length === 0 ? (
          <BlueShelfEmptyState
            illustration={<QueueClearIllustration />}
            title={tab === "done" ? "No completed reviews yet" : "Nothing is waiting for review"}
            description={
              tab === "done"
                ? "Approved, rejected, and deletion decisions for your batch will appear here."
                : "New uploads and deletion requests in your assigned batch will show up here."
            }
          />
        ) : null}

        {!isLoading && !errorQuery && entries.length > 0 ? (
          <>
            <div className="hidden md:block">
              <DataTable>
                <DataTableHead>
                  <tr>
                    <DataTableHeaderCell>File and request</DataTableHeaderCell>
                    <DataTableHeaderCell>Where</DataTableHeaderCell>
                    <DataTableHeaderCell>From</DataTableHeaderCell>
                    <DataTableHeaderCell className="text-right">Decision</DataTableHeaderCell>
                  </tr>
                </DataTableHead>
                <DataTableBody>
                  <AnimatePresence initial={false}>
                    {entries.map((entry) => {
                      const key = `${entry.kind}:${entry.item.id}`;
                      return (
                        <ReviewTableRow
                          key={key}
                          entry={entry}
                          done={tab === "done"}
                          reasonOpen={reasonFor === key}
                          onToggleReason={() => setReasonFor((value) => (value === key ? "" : key))}
                          onOpenResource={() =>
                            router.push(`/resources/${entry.kind === "resource" ? entry.item.id : entry.item.resourceId}`)
                          }
                        />
                      );
                    })}
                  </AnimatePresence>
                </DataTableBody>
              </DataTable>
            </div>

            <ul className="divide-y divide-[var(--border-c)] md:hidden">
              {entries.map((entry) => {
                const key = `${entry.kind}:${entry.item.id}`;
                return (
                  <li key={key} className="p-4">
                    <ReviewMobileCard
                      entry={entry}
                      done={tab === "done"}
                      reasonOpen={reasonFor === key}
                      onToggleReason={() => setReasonFor((value) => (value === key ? "" : key))}
                      onOpenResource={() =>
                        router.push(`/resources/${entry.kind === "resource" ? entry.item.id : entry.item.resourceId}`)
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </Panel>
    </div>
  );
}

function useReviewEntryActions(
  entry: ReviewEntry,
  done: boolean,
  onToggleReason: () => void,
  onOpenResource: () => void,
) {
  const open = useOpenResourceForReview();
  const approve = useApproveResource();
  const reject = useRejectResource();
  const approveDeletion = useApproveDeletionRequest();
  const denyDeletion = useDenyDeletionRequest();
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");

  const deletionItem = entry.kind === "deletion" ? entry.item : undefined;
  const resourceItem = entry.kind === "resource" ? entry.item : undefined;
  const rowId = deletionItem?.id ?? resourceItem!.id;
  const title = deletionItem ? deletionItem.resource.title : resourceItem!.title;
  const kind = deletionItem ? fileKind(deletionItem.resource.mimeType) : fileKind(resourceItem!.mimeType);
  const bytes = deletionItem ? deletionItem.resource.sizeBytes : resourceItem!.sizeBytes;
  const version = deletionItem ? deletionItem.resource.versionNo : resourceItem!.versionNo;
  const requestType = deletionItem ? "Deletion request" : version && version > 1 ? "New version" : "New upload";
  const requestTone = deletionItem ? "danger" : version && version > 1 ? "warning" : "success";
  const date = deletionItem
    ? done
      ? deletionItem.decidedAt ?? deletionItem.createdAt
      : deletionItem.createdAt
    : done && resourceItem!.decidedAt
      ? resourceItem!.decidedAt
      : resourceItem!.createdAt;
  const decision = deletionItem
    ? deletionItem.status === "APPROVED"
      ? "Deleted"
      : deletionItem.status === "DENIED"
        ? "Kept"
        : ""
    : done && resourceItem!.decision
      ? resourceItem!.decision === "APPROVED"
        ? "Approved"
        : "Rejected"
      : "";
  const whereLabel = deletionItem ? "Wants to delete from" : "Wants to put it in";
  const semester = deletionItem ? deletionItem.resource.semester : resourceItem!.semester;
  const course = deletionItem ? deletionItem.resource.course.name : resourceItem!.course.name;
  const category = deletionItem ? deletionItem.resource.category : resourceItem!.category;
  const sessionName = deletionItem ? deletionItem.resource.session?.name : resourceItem!.session?.name;
  const uploader = deletionItem ? deletionItem.requester.name : resourceItem!.uploader.name;
  const pendingVersion = Boolean(resourceItem && !done && resourceItem.versionState === "PENDING");
  const busy =
    open.isPending ||
    approve.isPending ||
    reject.isPending ||
    approveDeletion.isPending ||
    denyDeletion.isPending;

  const openResource = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setActionError("");
    try {
      if (pendingVersion && resourceItem) await open.mutateAsync(resourceItem.id);
      onOpenResource();
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const approveItem = async () => {
    setActionError("");
    try {
      if (deletionItem) await approveDeletion.mutateAsync(deletionItem.id);
      else if (resourceItem) await approve.mutateAsync(resourceItem.id);
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const submitReason = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = reason.trim();
    if (clean.length < 5 || clean.length > 500) {
      setActionError("Enter a reason between 5 and 500 characters.");
      return;
    }
    setActionError("");
    try {
      if (deletionItem) await denyDeletion.mutateAsync({ id: deletionItem.id, reason: clean });
      else if (resourceItem) await reject.mutateAsync({ id: resourceItem.id, reason: clean });
      setReason("");
      onToggleReason();
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  return {
    deletionItem,
    resourceItem,
    rowId,
    title,
    kind,
    bytes,
    version,
    requestType,
    requestTone: requestTone as "danger" | "warning" | "success",
    date,
    decision,
    whereLabel,
    semester,
    course,
    category,
    sessionName,
    uploader,
    busy,
    reason,
    setReason,
    actionError,
    openResource,
    approveItem,
    submitReason,
  };
}

function ReviewTableRow({
  entry,
  done,
  reasonOpen,
  onToggleReason,
  onOpenResource,
}: {
  entry: ReviewEntry;
  done: boolean;
  reasonOpen: boolean;
  onToggleReason: () => void;
  onOpenResource: () => void;
}) {
  const vm = useReviewEntryActions(entry, done, onToggleReason, onOpenResource);

  useEffect(() => {
    if (!reasonOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onToggleReason();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onToggleReason, reasonOpen]);

  return (
    <>
      <m.tr
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
        className="transition-colors hover:bg-[var(--app)]/50"
      >
        <DataTableCell>
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 inline-flex h-7 min-w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-2)]">
              {vm.kind}
            </span>
            <div className="min-w-0">
              <Link
                href={`/resources/${vm.deletionItem ? vm.deletionItem.resourceId : vm.resourceItem!.id}`}
                onClick={vm.openResource}
                className="block truncate font-semibold text-[var(--ink)] hover:text-[var(--primary-c)] hover:underline"
              >
                {vm.title}
              </Link>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Chip tone={vm.requestTone} dot>
                  {vm.requestType}
                </Chip>
                <span className="text-[13px] text-[var(--text-3)] tnum">
                  {sizeLabel(vm.bytes)}
                  {vm.version ? ` · v${vm.version}` : ""}
                </span>
              </div>
              {vm.deletionItem ? (
                <p className="mt-1.5 text-[13px] text-[var(--danger-c)]">
                  Reason: {vm.deletionItem.reason}
                </p>
              ) : null}
              {!reasonOpen && vm.actionError ? (
                <p className="mt-1 text-[13px] font-semibold text-[var(--danger-c)]" role="alert">
                  {vm.actionError}
                </p>
              ) : null}
            </div>
          </div>
        </DataTableCell>

        <DataTableCell>
          <p className="text-[13px] text-[var(--text-3)]">{vm.whereLabel}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Chip tone="neutral">{vm.semester ?? vm.sessionName ?? "Batch"}</Chip>
            <Chip tone="neutral">{vm.course}</Chip>
            {vm.category ? <Chip tone="neutral">{vm.category}</Chip> : null}
          </div>
        </DataTableCell>

        <DataTableCell>
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--app)] text-[12px] font-bold text-[var(--ink)]">
              {vm.uploader.trim().charAt(0).toUpperCase() || "S"}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-[var(--ink)]">{vm.uploader}</p>
              <p className="text-[13px] text-[var(--text-3)] tnum">{dateLabel(vm.date)}</p>
            </div>
          </div>
        </DataTableCell>

        <DataTableCell className="text-right">
          {done ? (
            <Chip
              tone={
                vm.decision === "Approved" || vm.decision === "Deleted"
                  ? "success"
                  : vm.decision === "Rejected"
                    ? "danger"
                    : "neutral"
              }
              dot
            >
              {vm.decision}
            </Chip>
          ) : vm.deletionItem ? (
            <div className="inline-flex flex-wrap items-center justify-end gap-2">
              <Button size="sm" onClick={() => void vm.approveItem()} disabled={vm.busy}>
                Approve deletion
              </Button>
              <Button size="sm" variant="secondary" onClick={onToggleReason} disabled={vm.busy}>
                Keep file
              </Button>
            </div>
          ) : vm.resourceItem?.versionState === "IN_REVIEW" ? (
            <div className="inline-flex items-center justify-end gap-2">
              <Button size="sm" onClick={() => void vm.approveItem()} disabled={vm.busy}>
                Approve
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="text-[var(--alert)] hover:border-[var(--alert)] hover:bg-[var(--danger-tint)]"
                onClick={onToggleReason}
                disabled={vm.busy}
              >
                Reject
              </Button>
            </div>
          ) : (
            <Button asChild size="sm" variant="secondary">
              <Link
                href={`/resources/${vm.resourceItem!.id}`}
                onClick={vm.openResource}
              >
                Open to review
              </Link>
            </Button>
          )}
        </DataTableCell>
      </m.tr>

      {reasonOpen && !done ? (
        <tr className="bg-[var(--app)]/60">
          <td colSpan={4} className="px-5 py-4">
            <form className="flex flex-wrap items-center gap-3" onSubmit={vm.submitReason}>
              <label htmlFor={`review-reason-${vm.rowId}`} className="sr-only">
                {vm.deletionItem ? "Reason to keep file" : "Reason for rejection"}
              </label>
              <Input
                id={`review-reason-${vm.rowId}`}
                value={vm.reason}
                onChange={(event) => vm.setReason(event.target.value)}
                placeholder={
                  vm.deletionItem
                    ? "Why is the file kept? The student will see this."
                    : "Why is it rejected? The student will see this."
                }
                minLength={5}
                maxLength={500}
                required
                className="min-w-[240px] flex-1 bg-[var(--panel)]"
              />
              <Button type="button" variant="ghost" size="sm" onClick={onToggleReason}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" size="sm" disabled={vm.busy}>
                {vm.deletionItem ? "Send answer" : "Send rejection"}
              </Button>
              {vm.actionError ? (
                <p className="w-full text-[13px] font-semibold text-[var(--danger-c)]" role="alert">
                  {vm.actionError}
                </p>
              ) : null}
            </form>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function ReviewMobileCard({
  entry,
  done,
  reasonOpen,
  onToggleReason,
  onOpenResource,
}: {
  entry: ReviewEntry;
  done: boolean;
  reasonOpen: boolean;
  onToggleReason: () => void;
  onOpenResource: () => void;
}) {
  const vm = useReviewEntryActions(entry, done, onToggleReason, onOpenResource);

  return (
    <article className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-7 min-w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-c)] bg-[var(--app)] px-2 text-[11px] font-semibold uppercase text-[var(--text-2)]">
          {vm.kind}
        </span>
        <div className="min-w-0 flex-1">
          <Link
            href={`/resources/${vm.deletionItem ? vm.deletionItem.resourceId : vm.resourceItem!.id}`}
            onClick={vm.openResource}
            className="block font-semibold text-[var(--ink)]"
          >
            {vm.title}
          </Link>
          <p className="mt-0.5 text-[13px] text-[var(--text-3)] tnum">
            {vm.uploader} · {dateLabel(vm.date)} · {sizeLabel(vm.bytes)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Chip tone={vm.requestTone} dot>
          {vm.requestType}
        </Chip>
        <Chip tone="neutral">{vm.semester ?? vm.sessionName ?? "Batch"}</Chip>
        <Chip tone="neutral">{vm.course}</Chip>
      </div>

      {vm.deletionItem ? (
        <p className="text-[13px] text-[var(--danger-c)]">Reason: {vm.deletionItem.reason}</p>
      ) : null}

      <div className="flex flex-wrap gap-2 pt-1">
        {done ? (
          <Chip
            tone={
              vm.decision === "Approved" || vm.decision === "Deleted"
                ? "success"
                : vm.decision === "Rejected"
                  ? "danger"
                  : "neutral"
            }
            dot
          >
            {vm.decision}
          </Chip>
        ) : vm.deletionItem ? (
          <>
            <Button size="sm" onClick={() => void vm.approveItem()} disabled={vm.busy}>
              Approve deletion
            </Button>
            <Button size="sm" variant="secondary" onClick={onToggleReason} disabled={vm.busy}>
              Keep file
            </Button>
          </>
        ) : vm.resourceItem?.versionState === "IN_REVIEW" ? (
          <>
            <Button size="sm" onClick={() => void vm.approveItem()} disabled={vm.busy}>
              Approve
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="text-[var(--alert)] hover:border-[var(--alert)] hover:bg-[var(--danger-tint)]"
              onClick={onToggleReason}
              disabled={vm.busy}
            >
              Reject
            </Button>
          </>
        ) : (
          <Button asChild size="sm" variant="secondary">
            <Link href={`/resources/${vm.resourceItem!.id}`} onClick={vm.openResource}>
              Open to review
            </Link>
          </Button>
        )}
      </div>

      {reasonOpen && !done ? (
        <form className="flex flex-col gap-2.5 rounded-[16px] border border-[var(--border-c)] bg-[var(--app)] p-3.5" onSubmit={vm.submitReason}>
          <Input
            value={vm.reason}
            onChange={(event) => vm.setReason(event.target.value)}
            placeholder={vm.deletionItem ? "Why is the file kept?" : "Why is it rejected?"}
            minLength={5}
            maxLength={500}
            required
            className="bg-[var(--panel)]"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onToggleReason}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" size="sm" disabled={vm.busy}>
              {vm.deletionItem ? "Send answer" : "Send rejection"}
            </Button>
          </div>
          {vm.actionError ? (
            <p className="text-[13px] font-semibold text-[var(--danger-c)]" role="alert">
              {vm.actionError}
            </p>
          ) : null}
        </form>
      ) : null}
    </article>
  );
}

export default function ReviewQueuePage() {
  return (
    <RequireAuth>
      <ReviewQueueContent />
    </RequireAuth>
  );
}
