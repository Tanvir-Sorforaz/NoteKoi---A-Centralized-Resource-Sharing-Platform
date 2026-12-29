"use client";

import { Check, CheckCircle2, FileMinus2, Share2, Undo2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { NotificationItem, NotificationType } from "../types";
import styles from "./notifications.module.css";

const presentation: Record<NotificationType, { title: string; icon: LucideIcon; tone: string }> = {
  RESOURCE_APPROVED: { title: "Resource approved", icon: CheckCircle2, tone: "success" },
  RESOURCE_REJECTED: { title: "Resource needs changes", icon: Undo2, tone: "warning" },
  RESOURCE_SHARED: { title: "Resource shared with your batch", icon: Share2, tone: "neutral" },
  RESOURCE_DELETED: { title: "Resource deleted", icon: FileMinus2, tone: "neutral" },
  DELETION_APPROVED: { title: "Deletion request approved", icon: CheckCircle2, tone: "neutral" },
  DELETION_DENIED: { title: "Deletion request denied", icon: Undo2, tone: "warning" },
};

export function NotificationEntry({ item, busy = false, compact = false, onRead, onNavigate }: {
  item: NotificationItem;
  busy?: boolean;
  compact?: boolean;
  onRead: () => void;
  onNavigate?: () => void;
}) {
  const { title, icon: Icon, tone } = presentation[item.type] ?? { title: "Account update", icon: CheckCircle2, tone: "neutral" };
  const removed = item.type === "RESOURCE_DELETED" || item.type === "DELETION_APPROVED";
  const resourceHref = item.payload.resourceId && !removed ? `/resources/${item.payload.resourceId}` : undefined;
  const href = compact ? resourceHref ?? "/notifications" : resourceHref;
  const content = item.payload.resourceTitle || title;

  const navigate = () => {
    if (!item.readAt) onRead();
    onNavigate?.();
  };

  return (
    <article className={`${styles.entry} ${compact ? styles.compact : ""}`} data-unread={!item.readAt || undefined}>
      <span className={styles.eventIcon} data-tone={tone}><Icon size={18} aria-hidden /></span>
      <div className={styles.entryContent}>
        <div className={styles.eventLine}>
          <span>{title}</span>
          {!item.readAt ? <span className={styles.unreadLabel}>Unread</span> : null}
        </div>
        {href ? <Link className={styles.resourceLink} href={href} onClick={navigate}>{content}</Link> : <p className={styles.resourceTitle}>{content}</p>}
        {item.payload.sessionName ? <p className={styles.detail}>Shared with {item.payload.sessionName}</p> : null}
        {item.payload.reason ? <p className={styles.detail}>{item.payload.reason}</p> : null}
        <time className={styles.time} dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time>
      </div>
      {!compact && !item.readAt ? <Button className={styles.readButton} type="button" variant="ghost" size="sm" disabled={busy} aria-label={`Mark ${content} as read`} onClick={onRead}><Check aria-hidden />{busy ? "Marking…" : "Mark read"}</Button> : null}
    </article>
  );
}
