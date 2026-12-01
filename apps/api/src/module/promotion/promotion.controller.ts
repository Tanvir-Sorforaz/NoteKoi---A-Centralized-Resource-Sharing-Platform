import type { RequestHandler } from "express";
import { requireAuth } from "../../middleware/checkAuth.js";
import { getValidated } from "../../middleware/validateRequest.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as service from "./promotion.service.js";
import type { CreatePromotionRequestInput, DismissPromotionRequestInput, ListPromotionRequestsQueryInput } from "./promotion.interface.js";

interface IdParams {
  id: string;
}

export const createPromotionRequest: RequestHandler = async (req, res) => {
  const { params, body } = getValidated<CreatePromotionRequestInput, never, IdParams>(res);
  const data = await service.createPromotionRequest(params.id, requireAuth(req), body.note);
  sendResponse(res, {
    statusCode: 201,
    message: "Promotion request created successfully",
    data,
  });
};

export const listPromotionRequests: RequestHandler = async (req, res) => {
  const { query } = getValidated<never, ListPromotionRequestsQueryInput>(res);
  const data = await service.listPromotionRequests(requireAuth(req), query);
  sendResponse(res, {
    message: "Promotion requests retrieved successfully",
    data: data.items,
    meta: data.meta,
  });
};

export const approvePromotionRequest: RequestHandler = async (req, res) => {
  const { params } = getValidated<never, never, IdParams>(res);
  const data = await service.approvePromotionRequest(params.id, requireAuth(req));
  sendResponse(res, {
    message: "Promotion request approved and resource promoted to platform-wide",
    data,
  });
};

export const dismissPromotionRequest: RequestHandler = async (req, res) => {
  const { params, body } = getValidated<DismissPromotionRequestInput, never, IdParams>(res);
  const data = await service.dismissPromotionRequest(params.id, requireAuth(req), body.reason);
  sendResponse(res, {
    message: "Promotion request dismissed successfully",
    data,
  });
};
