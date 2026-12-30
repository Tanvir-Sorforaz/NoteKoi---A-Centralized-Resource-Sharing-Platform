"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiPost, apiRequest, toQueryString } from "@/lib/api";

export interface TeacherPromotionRequestItem {
  id: string;
  resourceId: string;
  status: "PENDING" | "APPROVED" | "DISMISSED";
  note: string | null;
  dismissReason: string | null;
  createdAt: string;
  resource: { id: string; title: string };
  requestedBy: { id: string; name: string; email?: string };
  session: { id: string; name: string };
}

export const promotionKeys = {
  all: ["promotion-requests"] as const,
  pending: ["promotion-requests", "PENDING"] as const,
};

export const useTeacherPromotionRequests = (enabled = true) =>
  useQuery<TeacherPromotionRequestItem[]>({
    queryKey: promotionKeys.pending,
    queryFn: async ({ signal }) => {
      const pageSize = 50;
      const first = await apiRequest<TeacherPromotionRequestItem[]>(
        `/promotion-requests${toQueryString({ status: "PENDING", page: 1, pageSize })}`,
        { signal },
      );
      const totalPages = typeof first.meta.totalPages === "number" ? first.meta.totalPages : 1;
      if (totalPages <= 1) return first.data;
      const lastPage = Math.min(totalPages, 10);
      const rest = await Promise.all(
        Array.from({ length: lastPage - 1 }, (_, idx) =>
          apiRequest<TeacherPromotionRequestItem[]>(
            `/promotion-requests${toQueryString({ status: "PENDING", page: idx + 2, pageSize })}`,
            { signal },
          ),
        ),
      );
      return [...first.data, ...rest.flatMap((r) => r.data)];
    },
    enabled,
  });

export const useApprovePromotionRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiPost<unknown>(`/promotion-requests/${encodeURIComponent(id)}/approve`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: promotionKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
      toast.success("File published to everyone");
    },
  });
};

export const useDismissPromotionRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      apiPost<unknown>(`/promotion-requests/${encodeURIComponent(id)}/dismiss`, reason ? { reason } : {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: promotionKeys.all });
      toast.success("Request dismissed");
    },
  });
};
