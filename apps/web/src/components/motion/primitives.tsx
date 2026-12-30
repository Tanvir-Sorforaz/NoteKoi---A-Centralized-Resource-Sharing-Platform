"use client";

import { AnimatePresence, m, type PanInfo } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { motionTokens } from "@/lib/motion";

/**
 * Shared-layout indicator for navigation items and segmented controls / tabs.
 * Uses `initial={false}` so visible-at-first-paint indicators never animate on load.
 */
export function MotionIndicator({
  layoutId,
  className,
}: {
  layoutId: string;
  className?: string;
}) {
  return (
    <m.span
      layoutId={layoutId}
      initial={false}
      transition={motionTokens.spring.indicator}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 rounded-[var(--radius-control)]", className)}
    />
  );
}

/**
 * Staggered list item capped at 6 × 24 ms so long lists never wait to appear.
 */
export function MotionStaggerItem({
  index,
  children,
  className,
}: {
  index: number;
  children: ReactNode;
  className?: string;
}) {
  const delay = index < 6 ? index * 0.024 : 0;
  return (
    <m.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out, delay }}
      className={className}
    >
      {children}
    </m.div>
  );
}

/**
 * Inline form error entrance (opacity + y 4 -> 0, 160 ms, no shake).
 */
export function MotionFormError({
  message,
  className,
}: {
  message?: string | null;
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {message ? (
        <m.p
          key={message}
          role="alert"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          transition={{ duration: 0.16, ease: motionTokens.ease.out }}
          className={cn("text-xs text-[var(--rose)]", className)}
        >
          {message}
        </m.p>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Determinate upload progress bar (linear scaleX, never fabricated progress).
 */
export function MotionUploadProgress({
  progress,
  className,
}: {
  /** Normalized progress in [0, 1] reported by the upload transport. */
  progress: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]", className)}
      role="progressbar"
      aria-valuenow={Math.round(clamped * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <m.div
        className="h-full w-full bg-[var(--primary-fill)]"
        style={{ transformOrigin: "left" }}
        initial={false}
        animate={{ scaleX: clamped }}
        transition={{ ease: "linear", duration: 0.12 }}
      />
    </div>
  );
}

/**
 * Drag-to-dismiss mobile bottom sheet (critically damped spring, no overshoot).
 * Dismisses when offset.y > 120 or velocity.y > 500.
 */
export function MotionSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 500) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
          <m.button
            type="button"
            aria-label="Close dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />
          <m.div
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={handleDragEnd}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={motionTokens.spring.sheet}
            className="relative z-10 w-full max-w-[480px] rounded-t-[var(--radius-hero)] border border-[var(--line)] bg-[var(--surface-1)] p-6 shadow-[var(--shadow-elevated)] sm:rounded-[var(--radius-hero)]"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--line-strong)] sm:hidden" aria-hidden="true" />
            {children}
          </m.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Animated wrapper for the landing hero `review-stack` illustration.
 * Stamp presses in once (`scale 0.92 -> 1`, `opacity 0 -> 1`, 360 ms).
 */
export function AnimatedReviewStack({ className, label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={176}
      height={176}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("text-[var(--text-1)]", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <rect x="26" y="14" width="52" height="64" rx="5" opacity="0.28" />
      <rect x="20" y="19" width="52" height="64" rx="5" fill="var(--surface-1)" opacity="0.6" />
      <rect x="14" y="24" width="52" height="60" rx="5" fill="var(--surface-1)" />
      <path d="M24 24v18l4.5-3.5L33 42V24" fill="var(--koi)" stroke="var(--koi)" strokeWidth={1.5} />
      <line x1="22" y1="50" x2="54" y2="50" opacity="0.55" />
      <line x1="22" y1="59" x2="48" y2="59" opacity="0.38" />
      <line x1="22" y1="68" x2="40" y2="68" opacity="0.28" />
      <m.g
        initial={{ scale: 0.92, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.36, ease: motionTokens.ease.out }}
        style={{ transformOrigin: "62px 64px" }}
      >
        <circle cx="62" cy="64" r="16" fill="var(--surface-1)" stroke="var(--pond)" strokeWidth={2} />
        <circle cx="62" cy="64" r="12.5" fill="var(--pond)" fillOpacity="0.18" stroke="none" />
        <path d="M56.5 64l3.8 3.8 7.5-8" stroke="var(--pond)" strokeWidth={2.2} />
      </m.g>
    </svg>
  );
}

/**
 * Animated `onboarding-path` illustration (line draws once when scrolled into view, 400 ms).
 */
export function AnimatedOnboardingPath({ className, label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={128}
      height={128}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("text-[var(--text-1)]", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <m.path
        d="M22 68C32 68 34 48 48 48S64 28 74 28"
        opacity="0.6"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.4, ease: motionTokens.ease.out }}
      />
      <circle cx="22" cy="68" r="8" fill="var(--surface-1)" />
      <circle cx="22" cy="68" r="3" fill="currentColor" stroke="none" />
      <circle cx="48" cy="48" r="8" fill="var(--surface-1)" />
      <circle cx="48" cy="48" r="3" fill="currentColor" stroke="none" />
      <circle cx="74" cy="28" r="9" fill="var(--pond)" fillOpacity="0.18" stroke="var(--pond)" />
      <path d="M70.5 28l2.3 2.3 4.7-4.8" stroke="var(--pond)" strokeWidth={2} />
    </svg>
  );
}
