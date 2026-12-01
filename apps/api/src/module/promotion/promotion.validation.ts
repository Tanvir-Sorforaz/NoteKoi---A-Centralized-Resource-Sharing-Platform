import { z } from "zod";

export const createPromotionRequestSchema = z.object({
  note: z.string().max(500).optional(),
});

export const dismissPromotionRequestSchema = z.object({
  reason: z.string().max(500).optional(),
});

export const listPromotionRequestsQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "DISMISSED"]).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(50),
});

export const resourceIdParamSchema = z.object({
  id: z.string().uuid("Invalid resource ID"),
});

export const requestIdParamSchema = z.object({
  id: z.string().uuid("Invalid request ID"),
});
