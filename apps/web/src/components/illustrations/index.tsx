import type { SVGProps } from "react";

type IllustrationProps = SVGProps<SVGSVGElement> & {
  /** Provide an accessible label when the illustration conveys standalone meaning. */
  label?: string;
};

function svgA11y(label?: string) {
  return label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);
}

/**
 * NoteKoi "Ink line with one koi accent" illustration system.
 * - 96x96 viewBox, 2px stroke, round caps/joins, `currentColor` for ink
 * - Single focal accent in `--koi` or `--pond` (solid or 18% opacity fill)
 * - Pure inline SVG under 4 KB each; auto-themes via CSS custom properties
 */

export function ReviewStackIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Back and middle stacked note pages */}
      <rect x="26" y="14" width="52" height="64" rx="5" opacity="0.28" />
      <rect x="20" y="19" width="52" height="64" rx="5" fill="var(--surface-1)" opacity="0.6" />
      {/* Front note page */}
      <rect x="14" y="24" width="52" height="60" rx="5" fill="var(--surface-1)" />
      {/* Koi bookmark ribbon (single focal brand accent) */}
      <path d="M24 24v18l4.5-3.5L33 42V24" fill="var(--koi)" stroke="var(--koi)" strokeWidth={1.5} />
      {/* Note ink lines */}
      <line x1="22" y1="50" x2="54" y2="50" opacity="0.55" />
      <line x1="22" y1="59" x2="48" y2="59" opacity="0.38" />
      <line x1="22" y1="68" x2="40" y2="68" opacity="0.28" />
      {/* Pond "Reviewed" check stamp */}
      <g>
        <circle cx="62" cy="64" r="16" fill="var(--surface-1)" stroke="var(--pond)" strokeWidth={2} />
        <circle cx="62" cy="64" r="12.5" fill="var(--pond)" fillOpacity="0.18" stroke="none" />
        <path d="M56.5 64l3.8 3.8 7.5-8" stroke="var(--pond)" strokeWidth={2.2} />
      </g>
    </svg>
  );
}

export function EmptyFolderIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Open binder spine and covers */}
      <path d="M48 26c-8-5-22-5-34-1v48c12-4 26-4 34 1 8-5 22-5 34-1V25c-12-4-26-4-34 1Z" fill="var(--surface-1)" />
      <line x1="48" y1="26" x2="48" y2="74" />
      {/* Left page subtle ruled lines */}
      <line x1="22" y1="38" x2="40" y2="38" opacity="0.3" />
      <line x1="22" y1="47" x2="36" y2="47" opacity="0.22" />
      {/* Right dashed blank page */}
      <rect x="55" y="34" width="20" height="30" rx="3" strokeDasharray="3.5 3.5" fill="var(--koi)" fillOpacity="0.12" stroke="var(--koi)" />
    </svg>
  );
}

export function EmptySearchIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Page stack with one missing dashed slot */}
      <rect x="20" y="18" width="44" height="54" rx="4" strokeDasharray="4 4" opacity="0.35" />
      <rect x="14" y="24" width="44" height="54" rx="4" fill="var(--surface-1)" />
      <line x1="22" y1="36" x2="48" y2="36" opacity="0.45" />
      <line x1="22" y1="45" x2="42" y2="45" opacity="0.3" />
      <line x1="22" y1="54" x2="36" y2="54" opacity="0.22" />
      {/* Magnifier */}
      <circle cx="58" cy="54" r="15" fill="var(--surface-1)" />
      <circle cx="58" cy="54" r="11" fill="var(--koi)" fillOpacity="0.16" stroke="none" />
      <circle cx="58" cy="54" r="15" stroke="var(--koi)" />
      <line x1="69" y1="65" x2="82" y2="78" stroke="var(--koi)" strokeWidth={2.5} />
    </svg>
  );
}

export function QueueClearIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Inbox tray */}
      <path d="M16 54h19l5 9h16l5-9h19v18a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V54Z" fill="var(--surface-1)" />
      <path d="M16 54l9-28a4 4 0 0 1 3.8-2.8h38.4a4 4 0 0 1 3.8 2.8l9 28" opacity="0.65" />
      {/* Single pond check */}
      <circle cx="48" cy="39" r="11" fill="var(--pond)" fillOpacity="0.18" stroke="var(--pond)" />
      <path d="M43 39l3.3 3.3 6.7-7" stroke="var(--pond)" strokeWidth={2.2} />
    </svg>
  );
}

export function UploadReceivedIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Base stack */}
      <rect x="20" y="48" width="56" height="30" rx="5" fill="var(--surface-1)" opacity="0.55" />
      <rect x="16" y="54" width="64" height="26" rx="5" fill="var(--surface-1)" />
      {/* Sliding page */}
      <rect x="30" y="16" width="36" height="44" rx="4" fill="var(--surface-1)" />
      <line x1="38" y1="28" x2="58" y2="28" opacity="0.45" />
      <line x1="38" y1="36" x2="52" y2="36" opacity="0.3" />
      {/* Pond check */}
      <circle cx="66" cy="52" r="12" fill="var(--surface-1)" stroke="var(--pond)" />
      <circle cx="66" cy="52" r="9" fill="var(--pond)" fillOpacity="0.18" stroke="none" />
      <path d="M61.5 52l3 3 6-6.5" stroke="var(--pond)" strokeWidth={2.2} />
    </svg>
  );
}

export function OfflineSavedIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Page tucked into pocket outline */}
      <rect x="26" y="16" width="44" height="52" rx="4" fill="var(--surface-1)" />
      <path d="M18 46h18c2 8 6 12 12 12s10-4 12-12h18v26a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6V46Z" fill="var(--surface-1)" />
      {/* Pond download arrow */}
      <circle cx="48" cy="36" r="11" fill="var(--pond)" fillOpacity="0.18" stroke="none" />
      <path d="M48 28v16m0 0-5.5-5.5M48 44l5.5-5.5" stroke="var(--pond)" strokeWidth={2.2} />
    </svg>
  );
}

export function ConnectionLostIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Two pages separated by a broken dashed line */}
      <rect x="10" y="24" width="28" height="44" rx="4" fill="var(--surface-1)" />
      <line x1="17" y1="36" x2="31" y2="36" opacity="0.4" />
      <line x1="17" y1="45" x2="27" y2="45" opacity="0.28" />
      <rect x="58" y="28" width="28" height="44" rx="4" fill="var(--surface-1)" />
      <line x1="65" y1="40" x2="79" y2="40" opacity="0.4" />
      <line x1="65" y1="49" x2="75" y2="49" opacity="0.28" />
      <line x1="38" y1="48" x2="43" y2="48" strokeDasharray="2 3" opacity="0.6" />
      <line x1="53" y1="48" x2="58" y2="48" strokeDasharray="2 3" opacity="0.6" />
      <circle cx="48" cy="48" r="5" fill="var(--koi)" fillOpacity="0.2" stroke="var(--koi)" />
      <path d="M46 46l4 4m0-4-4 4" stroke="var(--koi)" strokeWidth={1.6} />
    </svg>
  );
}

export function RestrictedAccessIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Closed binder */}
      <rect x="20" y="16" width="48" height="64" rx="5" fill="var(--surface-1)" />
      <line x1="29" y1="16" x2="29" y2="80" opacity="0.45" />
      <line x1="38" y1="32" x2="58" y2="32" opacity="0.35" />
      <line x1="38" y1="42" x2="52" y2="42" opacity="0.25" />
      {/* Padlock tag */}
      <g>
        <rect x="52" y="52" width="26" height="22" rx="4" fill="var(--surface-1)" stroke="var(--koi)" />
        <rect x="52" y="52" width="26" height="22" rx="4" fill="var(--koi)" fillOpacity="0.16" stroke="none" />
        <path d="M58 52v-5a7 7 0 0 1 14 0v5" stroke="var(--koi)" />
        <circle cx="65" cy="63" r="2.2" fill="var(--koi)" stroke="none" />
      </g>
    </svg>
  );
}

export function OnboardingPathIllustration({ className, label, ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={96}
      height={96}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...svgA11y(label)}
      {...props}
    >
      {/* Connecting path line (College -> Batch -> Course) */}
      <path d="M22 68C32 68 34 48 48 48S64 28 74 28" opacity="0.55" />
      {/* College node */}
      <circle cx="22" cy="68" r="8" fill="var(--surface-1)" />
      <circle cx="22" cy="68" r="3" fill="currentColor" stroke="none" />
      {/* Batch node */}
      <circle cx="48" cy="48" r="8" fill="var(--surface-1)" />
      <circle cx="48" cy="48" r="3" fill="currentColor" stroke="none" />
      {/* Course node (pond destination) */}
      <circle cx="74" cy="28" r="9" fill="var(--pond)" fillOpacity="0.18" stroke="var(--pond)" />
      <path d="M70.5 28l2.3 2.3 4.7-4.8" stroke="var(--pond)" strokeWidth={2} />
    </svg>
  );
}
