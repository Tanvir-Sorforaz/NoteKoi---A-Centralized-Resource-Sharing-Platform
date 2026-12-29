import { apiDelete, apiGet, apiPatch, apiPost, apiRequest, toQueryString } from "@/lib/api";
import type { DeletionQueueItem, GovernanceActionResult, ReportQueueItem, EscalationQueueItem, AuditLogItem, ReportStatus, EscalationStatus, ResourceModerationAction } from "./types";

export const fileResourceReport = async (resourceId: string, reason: string): Promise<unknown> =>
  (await apiPost<unknown>("/reports", { resourceId, reason })).data;

export const requestResourceDeletion = async (resourceId: string, reason?: string): Promise<GovernanceActionResult> =>
  (await apiPost<GovernanceActionResult>(`/deletions/resources/${resourceId}`, reason ? { reason } : {})).data;

export const fetchPendingReports = (signal?: AbortSignal): Promise<ReportQueueItem[]> =>
  apiGet<ReportQueueItem[]>(`/reports${toQueryString({ status: "PENDING", pageSize: 50 })}`, signal);

export const fetchReports = (status: ReportStatus, signal?: AbortSignal): Promise<ReportQueueItem[]> =>
  apiGet<ReportQueueItem[]>(`/reports${toQueryString({ status, pageSize: 50 })}`, signal);

const fetchQueueTotal = async (path: string): Promise<number> => {
  const response = await apiRequest<unknown[]>(path);
  return typeof response.meta.total === "number" ? response.meta.total : response.data.length;
};

export const fetchReportTotal = (status: ReportStatus): Promise<number> =>
  fetchQueueTotal(`/reports${toQueryString({ status, pageSize: 1 })}`);

export const fetchEscalationTotal = (status: EscalationStatus): Promise<number> =>
  fetchQueueTotal(`/moderation/escalations${toQueryString({ status, pageSize: 1 })}`);

export const resolveReport = (id: string, note?: string): Promise<unknown> =>
  apiPost<unknown>(`/reports/${id}/resolve`, note ? { note } : {}).then((response) => response.data);

export const dismissReport = (id: string, note?: string): Promise<unknown> =>
  apiPost<unknown>(`/reports/${id}/dismiss`, note ? { note } : {}).then((response) => response.data);

export const actOnReport = (id: string, input: ResourceModerationAction): Promise<unknown> =>
  apiPost<unknown>(`/reports/${id}/action`, input).then((response) => response.data);

export const fetchPendingDeletionRequests = (signal?: AbortSignal): Promise<DeletionQueueItem[]> =>
  apiGet<DeletionQueueItem[]>(`/deletions/requests${toQueryString({ status: "PENDING", pageSize: 50 })}`, signal);

export const fetchDeletionRequests = (status: "PENDING" | "APPROVED" | "DENIED", signal?: AbortSignal): Promise<DeletionQueueItem[]> =>
  apiGet<DeletionQueueItem[]>(`/deletions/requests${toQueryString({ status, pageSize: 50 })}`, signal);

export const fetchDeletionRequestTotal = (status: "PENDING" | "APPROVED" | "DENIED" = "PENDING"): Promise<number> =>
  fetchQueueTotal(`/deletions/requests${toQueryString({ status, pageSize: 1 })}`);

export const approveDeletionRequest = (id: string): Promise<unknown> =>
  apiPost<unknown>(`/deletions/requests/${id}/approve`, {}).then((response) => response.data);

export const denyDeletionRequest = (id: string, reason: string): Promise<unknown> =>
  apiPost<unknown>(`/deletions/requests/${id}/deny`, { reason }).then((response) => response.data);

export const cancelDeletionRequest = (id: string): Promise<unknown> => apiDelete<unknown>(`/deletions/requests/${id}`);

export const promoteResource = (id: string): Promise<unknown> =>
  apiPost<unknown>(`/resources/${id}/promote`, {}).then((response) => response.data);

export const escalateReport = (reportId: string, reason: string): Promise<unknown> =>
  apiPost<unknown>("/moderation/escalations", { reportId, reason }).then((response) => response.data);

export const escalateDeletionRequest = (deletionRequestId: string, reason: string): Promise<unknown> =>
  apiPost<unknown>("/moderation/escalations", { deletionRequestId, reason }).then((response) => response.data);

export const fetchEscalations = (status: EscalationStatus = "OPEN", signal?: AbortSignal): Promise<EscalationQueueItem[]> =>
  apiGet<EscalationQueueItem[]>(`/moderation/escalations${toQueryString({ status, pageSize: 50 })}`, signal);

export const decideEscalation = (id: string, decision: "RESOLVED" | "DISMISSED" | "APPROVED" | "DENIED", note?: string): Promise<unknown> =>
  apiPost<unknown>(`/moderation/escalations/${id}/decide`, { decision, ...(note ? { note } : {}) }).then((response) => response.data);

export const actOnEscalatedResource = (id: string, input: ResourceModerationAction): Promise<unknown> =>
  apiPost<unknown>(`/moderation/escalations/${id}/resource-action`, input).then((response) => response.data);

export const revokePlatformResource = (id: string): Promise<unknown> =>
  apiPost<unknown>(`/resources/${id}/revoke-platform`, {}).then((response) => response.data);

export const overrideResourceUpdate = (id: string, justification: string, patch: Record<string, unknown>): Promise<unknown> =>
  apiPatch<unknown>(`/admin/resources/${id}`, { justification, ...patch });

export const fetchAuditLogs = (signal?: AbortSignal): Promise<AuditLogItem[]> =>
  apiGet<AuditLogItem[]>(`/admin/audit-logs${toQueryString({ pageSize: 50 })}`, signal);

export const softDeleteOverride = (id: string, justification: string): Promise<unknown> =>
  apiDelete<unknown>(`/admin/resources/${id}`, { data: { justification } });

export const overrideResourceDelete = (id: string, justification: string): Promise<unknown> =>
  apiDelete<unknown>(`/admin/resources/${id}`, { justification });
