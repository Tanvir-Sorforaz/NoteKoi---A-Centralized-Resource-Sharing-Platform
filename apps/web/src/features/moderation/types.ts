import type { ResourceAudience, ResourceState, ResourceType, ResourceVersionState } from "@/features/resources/types";

export interface ModerationQueueItem {
  id: string;
  title: string;
  description: string | null;
  tags: string | null;
  resourceType: ResourceType;
  audience: ResourceAudience;
  state: ResourceState;
  versionNo: number | null;
  versionState: ResourceVersionState | null;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: string;
  uploader: { id: string; name: string; email: string };
  course: { id: string; name: string };
  session: { id: string; name: string } | null;
  semester: string | null;
  category: string | null;
  decision?: "APPROVED" | "REJECTED";
  decidedAt?: string;
}

export interface ModerationQueueResult {
  items: ModerationQueueItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ModerationHistoryItem extends ModerationQueueItem {
  decision: "APPROVED" | "REJECTED";
  decidedAt: string;
}

export interface ModerationHistoryResult extends Omit<ModerationQueueResult, "items"> {
  items: ModerationHistoryItem[];
}

export type ModerationQueueState = "PENDING" | "IN_REVIEW";