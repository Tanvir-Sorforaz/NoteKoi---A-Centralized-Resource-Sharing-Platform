import type { ResourceAudience, ResourceState, ResourceType } from "@/features/resources/types";

export interface GovernanceActionResult {
  resourceId: string;
  action: "CANCELED" | "FLAGGED" | "REQUESTED" | "DELETED";
  state: string;
  requestId?: string;
}

export type ReportStatus = "PENDING" | "RESOLVED" | "DISMISSED";
export type EscalationStatus = "OPEN" | "RESOLVED" | "DISMISSED";
export type ResourceModerationAction =
  | { action: "REMOVE"; note: string }
  | { action: "VISIBILITY"; audience: "PRIVATE" | "COLLEGE" | "PLATFORM"; note: string };

export interface ReportQueueItem {
  id: string;
  resourceId: string;
  reason: string;
  status: "PENDING" | "RESOLVED" | "DISMISSED";
  createdAt: string;
  reporter: { id: string; name: string; email: string; role: string };
  resource: {
    id: string;
    title: string;
    resourceType: string;
    audience: string;
    uploaderType: string;
    uploader: { id: string; name: string };
    course: { id: string; name: string };
    session: { id: string; name: string } | null;
  };
}

export interface DeletionQueueItem {
  id: string;
  resourceId: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "DENIED";
  createdAt: string;
  decidedAt: string | null;
  requester: { id: string; name: string; email: string };
  resource: {
    id: string;
    title: string;
    state: string;
    audience: string;
    uploader: { id: string; name: string };
    course: { id: string; name: string };
    session: { id: string; name: string } | null;
    semester: string | null;
    category: string | null;
    versionNo: number | null;
    mimeType: string | null;
    sizeBytes: number | null;
  };
}

export interface EscalationQueueItem {
  id: string;
  resourceId: string;
  reportId: string | null;
  deletionRequestId: string | null;
  reason: string;
  status: "OPEN" | "RESOLVED" | "DISMISSED";
  createdAt: string;
  resolvedAt: string | null;
  escalatedBy: { id: string; name: string; role: string };
  assignedTo: { id: string; name: string } | null;
  resource: {
    id: string;
    title: string;
    resourceType: string;
    audience: string;
    uploaderType: string;
    uploader: { id: string; name: string };
    course: { id: string; name: string };
    session: { id: string; name: string } | null;
  };
  report: { id: string; reason: string; status: string } | null;
  deletionRequest: { id: string; reason: string; status: string } | null;
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actor: { id: string; name: string; email: string };
  action: string;
  targetType: string;
  targetId: string;
  justification: string | null;
  createdAt: string;
}

/** Resource fields a Platform Admin may override through `PATCH /admin/resources/:id`. */
export interface OverrideResourcePatch {
  title?: string;
  description?: string | null;
  tags?: string[];
  resourceType?: ResourceType;
  audience?: ResourceAudience;
  state?: ResourceState;
}

export interface AdminResourceView {
  id: string;
  title: string;
  description: string | null;
  tags: string[];
  resourceType: ResourceType;
  audience: ResourceAudience;
  state: ResourceState;
  uploaderId: string;
  currentVersionId: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverrideResult {
  resource: AdminResourceView;
  action: "RESOURCE_UPDATED" | "RESOURCE_SOFT_DELETED";
}
