"use client";

import { Bell, CheckCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useUnreadNotificationCount } from "../hooks";
import { NotificationEntry } from "./notification-entry";
import styles from "./notifications.module.css";

export function NotificationPopover() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const unread = useUnreadNotificationCount(true);
  const notifications = useNotifications(1, false, open);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const read = (notificationId: string) => {
    void markRead.mutateAsync(notificationId).catch(() => toast.error("Could not mark notification read. Try again in your inbox."));
  };

  return (
    <div ref={root} className={styles.popoverRoot} onBlur={(event) => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        ref={trigger}
        type="button"
        className="bs-icon-btn relative"
        aria-label={`Alerts${unread.data ? `, ${unread.data} unread` : ""}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell className="size-[18px] shrink-0" aria-hidden="true" />
        {(unread.data ?? 0) > 0 ? (
          <span
            className="absolute -right-1 -top-1 inline-grid min-w-[18px] h-[18px] place-items-center rounded-full bg-[var(--alert)] px-1 text-[11px] font-extrabold leading-none text-white ring-2 ring-[var(--panel)] tnum"
            aria-hidden="true"
          >
            {(unread.data ?? 0) > 99 ? "99+" : unread.data}
          </span>
        ) : null}
      </button>
      {open ? <div ref={panel} id={id} className={styles.popover} role="dialog" aria-labelledby={`${id}-title`} tabIndex={-1}>
        <header className={styles.popoverHeader}>
          <div><h2 id={`${id}-title`}>Notifications</h2><p>{unread.data === undefined ? "Your latest updates" : `${unread.data} unread`}</p></div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close notifications" onClick={() => { setOpen(false); trigger.current?.focus(); }}><X aria-hidden /></Button>
        </header>
        <div className={styles.previewContent}>
          {notifications.isPending ? <p className={styles.previewState} role="status">Loading your updates…</p> : null}
          {notifications.isError ? <div className={styles.previewState} role="alert"><p>Could not load notifications.</p><Button type="button" variant="outline" onClick={() => void notifications.refetch()}>Try again</Button></div> : null}
          {!notifications.isPending && !notifications.isError && notifications.data?.items.length === 0 ? <div className={styles.previewState}><CheckCheck size={24} aria-hidden /><strong>You’re all caught up</strong><p>New resource and review updates will appear here.</p></div> : null}
          {notifications.data?.items.map((item) => <NotificationEntry key={item.id} item={item} compact onRead={() => read(item.id)} onNavigate={() => setOpen(false)} />)}
        </div>
        <footer className={styles.popoverFooter}>
          <Link href="/notifications" onClick={() => setOpen(false)}>Open inbox</Link>
          <button type="button" disabled={markAll.isPending || !unread.data} onClick={() => markAll.mutate()}>{markAll.isPending ? "Marking…" : "Mark all read"}</button>
        </footer>
      </div> : null}
    </div>
  );
}
