import { Building2, Globe, Lock, Users } from "lucide-react";
import type { ResourceAudience, ResourceState, ResourceType } from "./types";

export const AUDIENCE_META: Record<
  ResourceAudience,
  { label: string; icon: typeof Lock }
> = {
  PRIVATE: { label: "Private", icon: Lock },
  PERMITTED: { label: "My session", icon: Users },
  COLLEGE: { label: "College", icon: Building2 },
  PLATFORM: { label: "Platform", icon: Globe },
};

const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  NOTES: "Notes",
  SLIDES: "Slides",
  ASSIGNMENT: "Assignment",
  QUESTION_BANK: "Question bank",
  BOOK: "Book",
  OTHER: "Resource",
};

export function formatResourceType(type: ResourceType | string): string {
  return RESOURCE_TYPE_LABELS[type as ResourceType] ?? type.replaceAll("_", " ").toLowerCase();
}

export function formatResourceState(state: ResourceState | string): string {
  const map: Record<string, string> = {
    PENDING: "Pending review",
    IN_REVIEW: "In review",
    APPROVED: "Approved",
    REJECTED: "Needs changes",
    DELETED: "Deleted",
    SUPERSEDED: "Older version",
  };
  return map[state] ?? state.replaceAll("_", " ").toLowerCase();
}

export function formatFileSize(size: number | null | undefined): string {
  if (size === null || size === undefined) return "Size unavailable";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileTileMeta(mimeType: string | null | undefined): {
  label: string;
  tone: "pdf" | "pptx" | "docx" | "png" | "default";
} {
  const mime = (mimeType ?? "").toLowerCase();
  if (mime.includes("pdf")) return { label: "PDF", tone: "pdf" };
  if (mime.includes("presentation") || mime.includes("powerpoint")) return { label: "PPT", tone: "pptx" };
  if (mime.includes("word") || mime.includes("document")) return { label: "DOC", tone: "docx" };
  if (mime.startsWith("image/")) return { label: "IMG", tone: "png" };
  return { label: "FILE", tone: "default" };
}
