"use client";

import { ArrowLeft, ArrowRight, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { QueueClearIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "../hooks";
import type { NotificationItem } from "../types";
import { NotificationEntry } from "./notification-entry";

export function NotificationList() {
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const notifications = useNotifications(page, unreadOnly);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const data = notifications.data;

  useEffect(() => {
    if (data && page > Math.max(1, data.totalPages)) setPage(Math.max(1, data.totalPages));
  }, [data, page]);

  const onRead = (id: string) => {
    void markRead.mutateAsync(id).catch((error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Could not mark notification read"),
    );
  };

  const groups = new Map<string, NotificationItem[]>();
  for (const item of data?.items ?? []) {
    const date = new Date(item.createdAt).toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    groups.set(date, [...(groups.get(date) ?? []), item]);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Notifications"
        description="Resource updates and review decisions, in one place."
        actions={
          <Button
            type="button"
            variant="secondary"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending || !data?.unread}
          >
            <CheckCheck aria-hidden="true" />
            {markAll.isPending ? "Marking as read…" : "Mark all read"}
          </Button>
        }
      />

      <section className="bs-panel overflow-hidden">
        {/* Filter toolbar joined to the notification list */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-c)] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter notifications">
            <button
              type="button"
              aria-pressed={!unreadOnly}
              onClick={() => {
                setUnreadOnly(false);
                setPage(1);
              }}
              className={`min-h-[44px] rounded-full border px-4 text-[14px] font-semibold transition-colors ${
                !unreadOnly
                  ? "border-[var(--active-nav-bg)] bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]"
                  : "border-[var(--control)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--app)]"
              }`}
            >
              All updates
            </button>
            <button
              type="button"
              aria-pressed={unreadOnly}
              onClick={() => {
                setUnreadOnly(true);
                setPage(1);
              }}
              className={`min-h-[44px] rounded-full border px-4 text-[14px] font-semibold transition-colors tnum ${
                unreadOnly
                  ? "border-[var(--active-nav-bg)] bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]"
                  : "border-[var(--control)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--app)]"
              }`}
            >
              Unread{data ? ` (${data.unread})` : ""}
            </button>
          </div>
          <span className="text-[13px] font-semibold text-[var(--text-3)] tnum" role="status">
            {data
              ? `${data.total} ${unreadOnly ? "unread " : ""}update${data.total === 1 ? "" : "s"}`
              : "Loading updates…"}
          </span>
        </div>

        {notifications.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading notifications…" />
          </div>
        ) : null}

        {notifications.isError ? (
          <div className="p-6">
            <ErrorState title="Could not load notifications" onRetry={() => void notifications.refetch()} />
          </div>
        ) : null}

        {!notifications.isError && data?.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <QueueClearIllustration />
            <h2 className="font-display text-[22px] font-bold text-[var(--ink)]">
              {unreadOnly ? "No unread updates" : "Your inbox is clear"}
            </h2>
            <p className="max-w-md text-[15px] text-[var(--text-2)]">
              {unreadOnly
                ? "You’ve caught up with your latest resource and review updates."
                : "You’ll find sharing updates and review decisions here."}
            </p>
            {unreadOnly ? (
              <Button variant="secondary" onClick={() => setUnreadOnly(false)}>
                View all updates
              </Button>
            ) : (
              <Button asChild variant="secondary">
                <Link href="/semesters">Browse semesters</Link>
              </Button>
            )}
          </div>
        ) : null}

        {data && data.items.length > 0 ? (
          <div className="divide-y divide-[var(--border-c)]">
            {Array.from(groups, ([date, items]) => (
              <section key={date} aria-label={date}>
                <h2 className="border-b border-[var(--border-c)] bg-[var(--app)]/60 px-5 py-2.5 text-[13px] font-semibold text-[var(--text-3)]">
                  {date}
                </h2>
                <ul className="divide-y divide-[var(--border-c)]">
                  {items.map((item) => (
                    <li key={item.id}>
                      <NotificationEntry
                        item={item}
                        busy={markRead.isPending || markAll.isPending}
                        onRead={() => onRead(item.id)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : null}
      </section>

      {data && data.totalPages > 1 ? (
        <nav aria-label="Notification pages" className="flex items-center justify-center gap-3">
          <Button
            variant="secondary"
            disabled={page <= 1 || notifications.isFetching}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            <ArrowLeft aria-hidden="true" />
            Previous
          </Button>
          <span className="text-[14px] text-[var(--text-3)] tnum">
            Page {data.page} of {data.totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= data.totalPages || notifications.isFetching}
            onClick={() => setPage((value) => Math.min(data.totalPages, value + 1))}
          >
            Next
            <ArrowRight aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
