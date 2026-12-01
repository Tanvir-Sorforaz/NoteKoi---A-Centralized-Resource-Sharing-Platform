"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/auth-guard";
import { LoadingState } from "@/components/states";
import { useMe } from "@/features/auth/hooks/use-auth";
import {
  useApproveResource,
  useModerationHistory,
  useModerationQueue,
  useOpenResourceForReview,
  useRejectResource,
} from "@/features/moderation/hooks";
import type { ModerationHistoryItem, ModerationQueueItem } from "@/features/moderation/types";
import {
  useApproveDeletionRequest,
  useDenyDeletionRequest,
  useFetchPendingDeletionRequests,
} from "@/features/governance/hooks";
import type { DeletionQueueItem } from "@/features/governance/types";
import { getErrorMessage } from "@/lib/api";

type QueueTab = "waiting" | "in-review" | "done";
type ReviewEntry =
  | { kind: "resource"; item: ModerationQueueItem | ModerationHistoryItem }
  | { kind: "deletion"; item: DeletionQueueItem };

const dateLabel = (value: string) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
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
  return size >= 1_000_000 ? `${(size / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1_000))} KB`;
};

function ReviewQueueContent() {
  const me = useMe();
  const router = useRouter();
  const isCr = me.data?.roles.some((role) => role.role === "CR" || role.role === "CO_CR") ?? false;
  const [tab, setTab] = useState<QueueTab>("waiting");
  const [reasonFor, setReasonFor] = useState("");
  const queue = useModerationQueue(tab === "in-review" ? "IN_REVIEW" : "PENDING", 1, isCr && tab !== "done", 50);
  const history = useModerationHistory(1, isCr && tab === "done");
  const waitingDeletions = useFetchPendingDeletionRequests("PENDING", isCr && tab === "waiting");
  const approvedDeletions = useFetchPendingDeletionRequests("APPROVED", isCr && tab === "done");
  const deniedDeletions = useFetchPendingDeletionRequests("DENIED", isCr && tab === "done");

  useEffect(() => {
    if (me.data && !isCr) router.replace("/dashboard");
  }, [isCr, me.data, router]);

  if (!me.data || !isCr) return <LoadingState label="Checking review access…" />;

  const entries: ReviewEntry[] = tab === "done"
    ? [
        ...(history.data?.items ?? []).map((item) => ({ kind: "resource" as const, item })),
        ...(approvedDeletions.data ?? []).map((item) => ({ kind: "deletion" as const, item })),
        ...(deniedDeletions.data ?? []).map((item) => ({ kind: "deletion" as const, item })),
      ]
    : [
        ...(queue.data?.items ?? []).map((item) => ({ kind: "resource" as const, item })),
        ...(tab === "waiting" ? waitingDeletions.data ?? [] : []).map((item) => ({ kind: "deletion" as const, item })),
      ];
  const activeQueries = tab === "done"
    ? [history, approvedDeletions, deniedDeletions]
    : tab === "waiting" ? [queue, waitingDeletions] : [queue];
  const isLoading = activeQueries.some((query) => query.isPending);
  const errorQuery = activeQueries.find((query) => query.isError);

  return (
    <section className="review-page">
      <header className="review-heading"><h1>Review queue</h1></header>
      <div className="review-tabs" role="tablist" aria-label="Review queue status">
        <button type="button" role="tab" aria-selected={tab === "waiting"} className={tab === "waiting" ? "active" : ""} onClick={() => { setTab("waiting"); setReasonFor(""); }}>Waiting</button>
        <button type="button" role="tab" aria-selected={tab === "in-review"} className={tab === "in-review" ? "active" : ""} onClick={() => { setTab("in-review"); setReasonFor(""); }}>In review</button>
        <button type="button" role="tab" aria-selected={tab === "done"} className={tab === "done" ? "active" : ""} onClick={() => { setTab("done"); setReasonFor(""); }}>Done</button>
      </div>
      {isLoading ? <LoadingState label="Loading review requests…" /> : null}
      {errorQuery ? <div className="review-state error" role="alert">{getErrorMessage(errorQuery.error)}<button type="button" onClick={() => void errorQuery.refetch()}>Retry</button></div> : null}
      {!isLoading && !errorQuery && entries.length === 0 ? <div className="review-state">Nothing is waiting for review.</div> : null}
      {!isLoading && !errorQuery && entries.length > 0 ? (
        <div className="review-table">
          <div className="review-table-head"><span>FILE AND REQUEST</span><span>WHERE</span><span>FROM</span><span>DECISION</span></div>
          {entries.map((entry) => {
            const key = `${entry.kind}:${entry.item.id}`;
            return <ReviewRow key={key} entry={entry} done={tab === "done"} reasonOpen={reasonFor === key} onToggleReason={() => setReasonFor((value) => value === key ? "" : key)} onOpenResource={() => router.push(`/resources/${entry.kind === "resource" ? entry.item.id : entry.item.resourceId}`)} />;
          })}
        </div>
      ) : null}
    </section>
  );
}

function ReviewRow({ entry, done, reasonOpen, onToggleReason, onOpenResource }: {
  entry: ReviewEntry;
  done: boolean;
  reasonOpen: boolean;
  onToggleReason: () => void;
  onOpenResource: () => void;
}) {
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
  const date = deletionItem
    ? done ? deletionItem.decidedAt ?? deletionItem.createdAt : deletionItem.createdAt
    : done && resourceItem!.decidedAt ? resourceItem!.decidedAt : resourceItem!.createdAt;
  const decision = deletionItem
    ? deletionItem.status === "APPROVED" ? "Deleted" : deletionItem.status === "DENIED" ? "Kept" : ""
    : done && resourceItem!.decision ? resourceItem!.decision === "APPROVED" ? "Approved" : "Rejected" : "";
  const whereLabel = deletionItem ? "Wants to delete from" : "Wants to put it in";
  const semester = deletionItem ? deletionItem.resource.semester : resourceItem!.semester;
  const course = deletionItem ? deletionItem.resource.course.name : resourceItem!.course.name;
  const category = deletionItem ? deletionItem.resource.category : resourceItem!.category;
  const sessionName = deletionItem ? deletionItem.resource.session?.name : resourceItem!.session?.name;
  const uploader = deletionItem ? deletionItem.requester.name : resourceItem!.uploader.name;
  const pendingVersion = Boolean(resourceItem && !done && resourceItem.versionState === "PENDING");
  const busy = open.isPending || approve.isPending || reject.isPending || approveDeletion.isPending || denyDeletion.isPending;

  useEffect(() => {
    if (!reasonOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onToggleReason(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onToggleReason, reasonOpen]);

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
    } catch (error) { setActionError(getErrorMessage(error)); }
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
    } catch (error) { setActionError(getErrorMessage(error)); }
  };

  return (
    <div className="review-row-wrap">
      <div className="review-row">
        <div className="review-file-cell">
          <span className={`review-file-tile ${kind.toLowerCase()}`}>{kind}</span>
          <div className="review-file-copy">
            <Link href={`/resources/${deletionItem ? deletionItem.resourceId : resourceItem!.id}`} onClick={openResource}><strong>{title}</strong></Link>
            <div className="review-chips">
              <span className={`request-chip ${requestType.toLowerCase().replaceAll(" ", "-")}`}>{requestType}</span>
              <span className="review-neutral-chip">{kind}</span>
              <span className="review-neutral-chip">{sizeLabel(bytes)}</span>
              {version ? <span className="review-neutral-chip">v{version}</span> : null}
            </div>
            {deletionItem ? <p className="review-reason-text">Reason: {deletionItem.reason}</p> : null}
            {actionError ? <p className="review-api-error" role="alert">{actionError}</p> : null}
          </div>
        </div>
        <div className="review-where"><small>{whereLabel}</small><div className="review-chips"><span className="where-chip semester">{semester ?? sessionName ?? "Batch"}</span><span className="where-chip course">{course}</span>{category ? <span className="where-chip category">{category}</span> : null}</div></div>
        <div className="review-from"><span className="review-avatar">{uploader.trim().charAt(0).toUpperCase() || "S"}</span><span><strong>{uploader}</strong><small>Student</small><time>{dateLabel(date)}</time></span></div>
        <div className="review-actions">
          {done ? <span className={`decision-chip ${decision.toLowerCase()}`}>{decision}</span> : deletionItem ? <><button type="button" className="review-primary-action" onClick={() => void approveItem()} disabled={busy}>Approve deletion</button><button type="button" className="review-neutral-action" onClick={onToggleReason} disabled={busy}>Keep file</button></> : resourceItem?.versionState === "IN_REVIEW" ? <><button type="button" className="review-primary-action" onClick={() => void approveItem()} disabled={busy}>Approve</button><button type="button" className="review-danger-action" onClick={onToggleReason} disabled={busy}>Reject</button></> : <span className="review-waiting">Open to review</span>}
        </div>
      </div>
      {reasonOpen && !done ? <form className="review-reason-strip" onSubmit={submitReason}>
        <label htmlFor={`review-reason-${rowId}`}>{deletionItem ? "Why is the file kept? The student will see this" : "Why is it rejected? The student will see this"}</label>
        <input id={`review-reason-${rowId}`} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={deletionItem ? "Why is the file kept? The student will see this" : "Why is it rejected? The student will see this"} minLength={5} maxLength={500} required />
        {actionError ? <p className="review-api-error" role="alert">{actionError}</p> : null}
        <button type="submit" className="review-danger-action" disabled={busy}>{deletionItem ? "Send answer" : "Send rejection"}</button>
      </form> : null}
    </div>
  );
}

export default function ReviewQueuePage() {
  return <RequireAuth><ReviewQueueContent /></RequireAuth>;
}
