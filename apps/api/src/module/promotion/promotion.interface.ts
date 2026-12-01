export interface CreatePromotionRequestInput {
  note?: string;
}

export interface DismissPromotionRequestInput {
  reason?: string;
}

export interface ListPromotionRequestsQueryInput {
  status?: "PENDING" | "APPROVED" | "DISMISSED";
  page: number;
  pageSize: number;
}
