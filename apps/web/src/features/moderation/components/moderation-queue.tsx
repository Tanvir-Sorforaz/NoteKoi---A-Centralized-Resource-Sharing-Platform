"use client";

import { AnimatePresence, m } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Download, ExternalLink, Eye, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { useHasRole } from "@/components/require-role";
import { QueueClearIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { AUDIENCE_META, formatResourceState } from "@/features/resources/format";
import { getErrorMessage } from "@/lib/api";
import { env } from "@/lib/env";
import { motionTokens } from "@/lib/motion";
import { useApproveResource, useModerationQueue, useOpenResourceForReview, useRejectResource } from "../hooks";
import type { ModerationQueueItem, ModerationQueueState } from "../types";

const stateVariant = (state: string) => {
  if (state === "APPROVED") return "success" as const;
  if (state === "REJECTED") return "destructive" as const;
  if (state === "PENDING" || state === "IN_REVIEW") return "warning" as const;
  return "secondary" as const;
};

/**
 * Deduplicate status display: when resource state and version state match,
 * render a single chip (e.g. "v1, in review") instead of repeating both.
 */
function StatusChips({ item }: { item: ModerationQueueItem }) {
  const sameState = !item.versionState || item.versionState === item.state;
  if (sameState) {
    const label = item.versionNo
      ? `v${item.versionNo}, ${formatResourceState(item.state).toLowerCase()}`
      : formatResourceState(item.state);
    return (
      <Badge variant={stateVariant(item.state)} dot className="tnum">
        {label}
      </Badge>
    );
  }
  return (
    <>
      <Badge variant={stateVariant(item.state)} dot>
        {formatResourceState(item.state)}
      </Badge>
      {item.versionState ? (
        <Badge variant={stateVariant(item.versionState)} dot className="tnum">
          v{item.versionNo}, {formatResourceState(item.versionState).toLowerCase()}
        </Badge>
      ) : null}
    </>
  );
}

export function ModerationQueue() {
  const isPlatformAdmin = useHasRole(["PLATFORM_ADMIN"]);
  const [state, setState] = useState<ModerationQueueState | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const queue = useModerationQueue(state, page);
  const open = useOpenResourceForReview();
  const approve = useApproveResource();
  const reject = useRejectResource();
  const isMutating = open.isPending || approve.isPending || reject.isPending;
  const isForbidden =
    queue.isError &&
    queue.error instanceof Error &&
    "status" in queue.error &&
    queue.error.status === 403;

  const runAction = async (action: () => Promise<unknown>): Promise<boolean> => {
    try {
      await action();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    }
  };

  const rejectItem = (id: string, reason: string): Promise<boolean> =>
    runAction(() => reject.mutateAsync({ id, reason }));

  const itemCount = queue.data?.total ?? queue.data?.items.length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Moderation queue"
        description="Review uploads within your assigned batch or college scope. Every decision is audited."
      />

      {isForbidden ? (
        <StatePanel
          variant="restricted"
          title="Moderation is limited to class representatives"
          description={
            isPlatformAdmin
              ? "The upload moderation queue is scoped to active CR and Co-CR batch assignments. Review escalated reports and deletion requests in Governance instead."
              : "Your account has no active CR or Co-CR role for a batch. Ask a Sub Admin if you believe this is a mistake."
          }
          action={
            <Button asChild variant="secondary">
              <Link href={isPlatformAdmin ? "/admin/governance" : "/dashboard"}>
                {isPlatformAdmin ? "Open governance" : "Back to dashboard"}
              </Link>
            </Button>
          }
        />
      ) : (
        <section className="bs-panel overflow-hidden">
          {/* Joined filter toolbar + item count inside the same panel */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-c)] px-5 py-3.5">
            <div className="w-full sm:w-56">
              <Select
                aria-label="Filter moderation queue"
                value={state}
                onChange={(event) => {
                  setState(event.target.value as ModerationQueueState | "ALL");
                  setPage(1);
                }}
              >
                <option value="ALL">All open items</option>
                <option value="PENDING">Pending review</option>
                <option value="IN_REVIEW">In review</option>
              </Select>
            </div>
            <p className="text-[13px] font-semibold text-[var(--text-3)] tnum" role="status">
              {queue.isPending
                ? "Loading items…"
                : `${itemCount} ${itemCount === 1 ? "item" : "items"}`}
            </p>
          </div>

          {queue.isPending ? (
            <div className="flex flex-col divide-y divide-[var(--border-c)]" role="status" aria-label="Loading moderation queue">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="flex flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="bs-skeleton h-5 w-1/2" />
                      <div className="bs-skeleton h-4 w-2/3" />
                    </div>
                    <div className="bs-skeleton h-7 w-28 rounded-full" />
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <div className="bs-skeleton h-4 w-32" />
                    <div className="bs-skeleton h-11 w-44 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {queue.isError ? (
            <div className="p-6">
              <StatePanel
                variant="error"
                className="border-0 p-6"
                title="Could not load moderation queue"
                description={getErrorMessage(queue.error)}
                action={
                  <Button type="button" variant="secondary" onClick={() => void queue.refetch()}>
                    Retry
                  </Button>
                }
              />
            </div>
          ) : null}

          {queue.data && queue.data.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <QueueClearIllustration />
              <h2 className="font-display text-[22px] font-bold text-[var(--ink)]">
                No resources need review
              </h2>
              <p className="max-w-md text-[15px] text-[var(--text-2)]">
                {state === "ALL"
                  ? "All uploads in your assigned scope have been handled."
                  : "No items match the selected review state."}
              </p>
              {state !== "ALL" ? (
                <Button type="button" variant="secondary" onClick={() => setState("ALL")}>
                  Show all open items
                </Button>
              ) : null}
            </div>
          ) : null}

          {queue.data && queue.data.items.length > 0 ? (
            <ul className="divide-y divide-[var(--border-c)]">
              <AnimatePresence initial={false}>
                {queue.data.items.map((item) => (
                  <m.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
                  >
                    <ModerationRow
                      item={item}
                      busy={isMutating}
                      onOpen={() => void runAction(() => open.mutateAsync(item.id))}
                      onApprove={() => void runAction(() => approve.mutateAsync(item.id))}
                      onReject={(reason) => rejectItem(item.id, reason)}
                    />
                  </m.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : null}
        </section>
      )}

      {queue.data && queue.data.totalPages > 1 ? (
        <nav aria-label="Moderation queue pages" className="flex items-center justify-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Previous page"
            disabled={page <= 1 || queue.isFetching}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <span className="min-w-28 text-center text-[14px] text-[var(--text-3)] tnum">
            Page {queue.data.page} of {queue.data.totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Next page"
            disabled={page >= queue.data.totalPages || queue.isFetching}
            onClick={() => setPage((value) => Math.min(queue.data?.totalPages ?? value, value + 1))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

function ModerationRow({
  item,
  busy,
  onOpen,
  onApprove,
  onReject,
}: {
  item: ModerationQueueItem;
  busy: boolean;
  onOpen: () => void;
  onApprove: () => void;
  onReject: (reason: string) => Promise<boolean>;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const isPending = item.versionState === "PENDING";
  const audience = AUDIENCE_META[item.audience];
  const AudienceIcon = audience.icon;
  const trimmedLen = reason.trim().length;

  const submitReject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (trimmedLen < 5 || trimmedLen > 500) {
      toast.error("Give the uploader a reason between 5 and 500 characters");
      return;
    }

    const completed = await onReject(reason.trim());
    if (!completed) return;
    setRejecting(false);
    setReason("");
  };

  return (
    <div className="flex flex-col gap-4 p-5 transition-colors hover:bg-[var(--app)]/50">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display break-words text-[18px] font-bold leading-snug text-[var(--ink)]">
            {item.title}
          </h2>
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[14px] text-[var(--text-3)]">
            <span className="font-semibold text-[var(--text-2)]">{item.course.name}</span>
            {item.session ? <span>· {item.session.name}</span> : null}
            <span>· {item.uploader.name}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <StatusChips item={item} />
          <Badge variant="outline" className="gap-1.5">
            <AudienceIcon className="size-3.5" aria-hidden="true" />
            {audience.label}
          </Badge>
        </div>
      </div>

      {item.description ? (
        <p className="text-[15px] leading-relaxed text-[var(--text-2)]">{item.description}</p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-c)] pt-3.5">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href={`/resources/${item.id}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-semibold text-[var(--ink)] hover:text-[var(--primary-c)] hover:underline"
          >
            Open details <ExternalLink className="size-3.5" aria-hidden="true" />
          </Link>
          {isPending ? null : (
            <a
              href={`${env.apiBaseUrl}/resources/${encodeURIComponent(item.id)}/download`}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-semibold text-[var(--text-2)] hover:text-[var(--primary-c)] hover:underline"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Download current version
            </a>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {isPending ? (
            <Button type="button" variant="secondary" disabled={busy} onClick={onOpen}>
              <Eye className="size-4" aria-hidden="true" /> Start review
            </Button>
          ) : (
            <>
              <Button type="button" disabled={busy} onClick={onApprove}>
                <Check className="size-4" aria-hidden="true" /> Approve
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="text-[var(--alert)] hover:bg-[var(--danger-tint)] hover:border-[var(--alert)]"
                disabled={busy}
                onClick={() => setRejecting((value) => !value)}
              >
                <X className="size-4" aria-hidden="true" /> Reject
              </Button>
            </>
          )}
        </div>
      </div>

      {rejecting ? (
        <form className="flex flex-col gap-3 rounded-[16px] border border-[var(--border-c)] bg-[var(--panel)] p-4" onSubmit={submitReject}>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`reject-reason-${item.id}`} className="text-[14px] font-semibold text-[var(--ink)]">
              Reason for rejection
            </label>
            <span className="text-[13px] text-[var(--text-3)] tnum">{trimmedLen} / 500</span>
          </div>
          <textarea
            id={`reject-reason-${item.id}`}
            rows={3}
            minLength={5}
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Explain what the uploader should fix (at least 5 characters)."
            className="w-full rounded-[16px] border border-[var(--control)] bg-[var(--app)] px-4 py-3 text-[15px] text-[var(--ink)] placeholder:text-[var(--text-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={busy || trimmedLen < 5}>
              Confirm reject
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
