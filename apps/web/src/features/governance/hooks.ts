"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  approveDeletionRequest,
  cancelDeletionRequest,
  denyDeletionRequest,
  dismissReport,
  escalateDeletionRequest,
  escalateReport,
  fetchPendingDeletionRequests,
  fetchDeletionRequests,
  fetchDeletionRequestTotal,
  fetchPendingReports,
  fetchReports,
  fetchReportTotal,
  fetchEscalationTotal,
  fileResourceReport,
  promoteResource,
  requestResourceDeletion,
  resolveReport,
  decideEscalation,
  actOnReport,
  actOnEscalatedResource,
  fetchEscalations,
  fetchAuditLogs,
  overrideResourceUpdate,
  overrideResourceDelete,
  revokePlatformResource,
} from "./api";
import type { GovernanceActionResult, ReportStatus, EscalationStatus, ResourceModerationAction, OverrideResourcePatch, AdminOverrideResult } from "./types";

export const governanceKeys = {
  all: ["governance"] as const,
};

export const useFileResourceReport = () => {
  const queryClient = useQueryClient();
  return useMutation<unknown, unknown, { resourceId: string; reason: string }>({
    mutationFn: ({ resourceId, reason }) => fileResourceReport(resourceId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: governanceKeys.all });
      toast.success("Report submitted");
    },
  });
};

export const useRequestResourceDeletion = () => {
  const queryClient = useQueryClient();
  return useMutation<GovernanceActionResult, unknown, { resourceId: string; reason?: string }>({
    mutationFn: ({ resourceId, reason }) => requestResourceDeletion(resourceId, reason),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
      void queryClient.invalidateQueries({ queryKey: ["deletionRequests"] });
      toast.success(
        result.action === "REQUESTED"
          ? "Deletion request submitted"
          : result.action === "FLAGGED"
            ? "Deletion flagged for review"
            : result.action === "CANCELED"
              ? "Pending upload canceled"
              : "Resource deleted",
      );
    },
  });
};

export const useFetchPendingReports = () => {
  return useQuery({
    queryKey: ["pendingReports"],
    queryFn: ({ signal }) => fetchPendingReports(signal),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
};

export const useFetchPendingDeletionRequests = (status: "PENDING" | "APPROVED" | "DENIED" = "PENDING", enabled = true) => {
  return useQuery({
    queryKey: ["deletionRequests", status],
    queryFn: ({ signal }) => status === "PENDING" ? fetchPendingDeletionRequests(signal) : fetchDeletionRequests(status, signal),
    enabled,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
};

export const usePendingDeletionRequestTotal = (enabled = true) => useQuery({
  queryKey: ["deletionRequests", "PENDING", "total"],
  queryFn: () => fetchDeletionRequestTotal("PENDING"),
  enabled,
  staleTime: 30_000,
});

const useGovernanceMutation = <TVariables, TData = unknown>(mutationFn: (variables: TVariables) => Promise<TData>, message: string) => {
  const queryClient = useQueryClient();
  return useMutation<TData, unknown, TVariables>({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: governanceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
      void queryClient.invalidateQueries({ queryKey: ["deletionRequests"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
      void queryClient.invalidateQueries({ queryKey: ["pendingReports"] });
      void queryClient.invalidateQueries({ queryKey: ["escalations"] });
      toast.success(message);
    },
  });
};

export const useResolveReport = () => useGovernanceMutation((value: string | { id: string; note?: string }) => resolveReport(typeof value === "string" ? value : value.id, typeof value === "string" ? undefined : value.note), "Report resolved");
export const useDismissReport = () => useGovernanceMutation((value: string | { id: string; note?: string }) => dismissReport(typeof value === "string" ? value : value.id, typeof value === "string" ? undefined : value.note), "Report dismissed");
export const useActOnReport = () => useGovernanceMutation(({ id, input }: { id: string; input: ResourceModerationAction }) => actOnReport(id, input), "Report action completed");
export const useActOnEscalatedResource = () => useGovernanceMutation(({ id, input }: { id: string; input: ResourceModerationAction }) => actOnEscalatedResource(id, input), "Escalation action completed");
export const useApproveDeletionRequest = () => useGovernanceMutation((id: string) => approveDeletionRequest(id), "Deletion approved");
export const useDenyDeletionRequest = () => useGovernanceMutation(({ id, reason }: { id: string; reason: string }) => denyDeletionRequest(id, reason), "Deletion denied");
export const useCancelDeletionRequest = () => useGovernanceMutation((id: string) => cancelDeletionRequest(id), "Deletion request canceled");
export const usePromoteResource = () => useGovernanceMutation((id: string) => promoteResource(id), "Resource promoted to PLATFORM");
export const useEscalateReport = () =>
  useGovernanceMutation(({ reportId, reason }: { reportId: string; reason: string }) => escalateReport(reportId, reason), "Report escalated");
export const useEscalateDeletionRequest = () =>
  useGovernanceMutation(
    ({ deletionRequestId, reason }: { deletionRequestId: string; reason: string }) => escalateDeletionRequest(deletionRequestId, reason),
    "Deletion request escalated",
  );
export const useDecideEscalation = () =>
  useGovernanceMutation(
    ({ id, decision, note }: { id: string; decision: "RESOLVED" | "DISMISSED" | "APPROVED" | "DENIED"; note?: string }) => decideEscalation(id, decision, note),
    "Escalation resolved",
  );
export const useRevokePlatformResource = () =>
  useGovernanceMutation((id: string) => revokePlatformResource(id), "PLATFORM publication revoked");
export const useOverrideResourceUpdate = () =>
  useGovernanceMutation<{ id: string; justification: string; patch: OverrideResourcePatch }, AdminOverrideResult>(
    ({ id, justification, patch }) => overrideResourceUpdate(id, justification, patch),
    "Resource overridden",
  );
export const useOverrideResourceDelete = () =>
  useGovernanceMutation<{ id: string; justification: string }, AdminOverrideResult>(
    ({ id, justification }) => overrideResourceDelete(id, justification),
    "Resource soft-deleted",
  );
export const useFetchEscalations = (status: EscalationStatus = "OPEN", enabled = true) => {
  return useQuery({
    queryKey: ["escalations", status],
    queryFn: ({ signal }) => fetchEscalations(status, signal),
    enabled,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
};

export const useFetchReports = (status: ReportStatus, enabled = true) => useQuery({
  queryKey: ["reports", status],
  queryFn: ({ signal }) => fetchReports(status, signal),
  enabled,
  staleTime: 30_000,
});

export const usePendingReportTotal = (enabled = true) => useQuery({
  queryKey: ["reports", "PENDING", "total"],
  queryFn: () => fetchReportTotal("PENDING"),
  enabled,
  staleTime: 30_000,
});

export const useOpenEscalationTotal = (enabled = true) => useQuery({
  queryKey: ["escalations", "OPEN", "total"],
  queryFn: () => fetchEscalationTotal("OPEN"),
  enabled,
  staleTime: 30_000,
});

export const useAuditLogs = (enabled = true) =>
  useQuery({
    queryKey: [...governanceKeys.all, "audit-logs"],
    queryFn: ({ signal }) => fetchAuditLogs(signal),
    enabled,
  });
