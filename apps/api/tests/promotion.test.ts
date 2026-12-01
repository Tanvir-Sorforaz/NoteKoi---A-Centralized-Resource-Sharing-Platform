import { describe, expect, it } from "vitest";
import {
  createPromotionRequestSchema,
  dismissPromotionRequestSchema,
  listPromotionRequestsQuerySchema,
} from "../src/module/promotion/promotion.validation.js";

describe("Promotion Request Validation", () => {
  it("validates create promotion request body", () => {
    const valid = createPromotionRequestSchema.parse({ note: "Please promote this lecture note" });
    expect(valid.note).toBe("Please promote this lecture note");

    const empty = createPromotionRequestSchema.parse({});
    expect(empty.note).toBeUndefined();
  });

  it("validates dismiss promotion request body", () => {
    const valid = dismissPromotionRequestSchema.parse({ reason: "Not relevant for platform" });
    expect(valid.reason).toBe("Not relevant for platform");
  });

  it("validates list promotion requests query", () => {
    const parsed = listPromotionRequestsQuerySchema.parse({ status: "PENDING", page: "2", pageSize: "20" });
    expect(parsed.status).toBe("PENDING");
    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(20);
  });
});
