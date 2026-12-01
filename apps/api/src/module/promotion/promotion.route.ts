import { Router } from "express";
import { checkAuth } from "../../middleware/checkAuth.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import * as controller from "./promotion.controller.js";
import {
  createPromotionRequestSchema,
  dismissPromotionRequestSchema,
  listPromotionRequestsQuerySchema,
  requestIdParamSchema,
  resourceIdParamSchema,
} from "./promotion.validation.js";

export const promotionRouter: Router = Router();

promotionRouter.use(checkAuth);

promotionRouter.get(
  "/",
  validateRequest({ query: listPromotionRequestsQuerySchema }),
  controller.listPromotionRequests,
);

promotionRouter.post(
  "/:id/approve",
  validateRequest({ params: requestIdParamSchema }),
  controller.approvePromotionRequest,
);

promotionRouter.post(
  "/:id/dismiss",
  validateRequest({ params: requestIdParamSchema, body: dismissPromotionRequestSchema }),
  controller.dismissPromotionRequest,
);

export const resourcePromotionRouter: Router = Router();
resourcePromotionRouter.use(checkAuth);

resourcePromotionRouter.post(
  "/:id/promotion-requests",
  validateRequest({ params: resourceIdParamSchema, body: createPromotionRequestSchema }),
  controller.createPromotionRequest,
);
