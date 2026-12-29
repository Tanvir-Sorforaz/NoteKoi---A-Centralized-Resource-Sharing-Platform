import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  ConnectionLostIllustration,
  EmptyFolderIllustration,
  EmptySearchIllustration,
  OfflineSavedIllustration,
  OnboardingPathIllustration,
  QueueClearIllustration,
  RestrictedAccessIllustration,
  ReviewStackIllustration,
  UploadReceivedIllustration,
} from "@/components/illustrations";

export type StatePanelVariant =
  | "library"
  | "folder"
  | "search"
  | "queue"
  | "upload"
  | "offline"
  | "restricted"
  | "error"
  | "onboarding";

const ILLUSTRATIONS: Record<StatePanelVariant, React.ComponentType<{ className?: string }>> = {
  library: ReviewStackIllustration,
  folder: EmptyFolderIllustration,
  search: EmptySearchIllustration,
  queue: QueueClearIllustration,
  upload: UploadReceivedIllustration,
  offline: OfflineSavedIllustration,
  restricted: RestrictedAccessIllustration,
  error: ConnectionLostIllustration,
  onboarding: OnboardingPathIllustration,
};

interface StatePanelProps {
  variant: StatePanelVariant;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  role?: "status" | "alert";
}

export function StatePanel({ variant, title, description, action, className, role }: StatePanelProps) {
  const Illustration = ILLUSTRATIONS[variant];
  const resolvedRole = role ?? (variant === "error" ? "alert" : "status");

  return (
    <div className={cn("nk-state-panel", className)} role={resolvedRole}>
      <Illustration className="h-24 w-24 max-w-[160px] text-[var(--text-1)]" />
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
