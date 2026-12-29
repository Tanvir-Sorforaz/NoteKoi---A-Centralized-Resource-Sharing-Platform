import { Router } from "express";
import { z } from "zod";
import { optionalAuth } from "../../middleware/optionalAuth.js";
import { rateLimiter } from "../../middleware/rateLimiter.js";
import { getValidated, validateRequest } from "../../middleware/validateRequest.js";
import { sendResponse } from "../../utils/sendResponse.js";

const crashReportSchema = z.object({
  platform: z.enum(["android", "web"]).default("android"),
  message: z.string().trim().min(1).max(1000),
  stackTrace: z.string().min(1).max(16000),
  exceptionClass: z.string().trim().max(200).optional(),
  threadName: z.string().trim().max(100).optional(),
  deviceModel: z.string().trim().max(120).optional(),
  manufacturer: z.string().trim().max(80).optional(),
  androidVersion: z.string().trim().max(40).optional(),
  sdkInt: z.number().int().min(1).max(100).optional(),
  appVersion: z.string().trim().max(40).optional(),
  occurredAt: z.string().trim().max(64).optional(),
});

/**
 * Mounted by routes/index.ts at `/api/v1/diagnostics`.
 * Logs sanitized client crash reports directly to runtime logs (zero DB migration).
 */
export const diagnosticsRouter: Router = Router();

diagnosticsRouter.post(
  "/crash",
  rateLimiter({ name: "diagnostics:crash", max: 10, windowSeconds: 60 }),
  optionalAuth,
  validateRequest({ body: crashReportSchema }),
  (req, res) => {
    const { body: payload } = getValidated<z.infer<typeof crashReportSchema>>(res);

    console.error(
      `[client-crash] ${JSON.stringify({
        platform: payload.platform,
        userId: req.auth?.userId ?? null,
        exceptionClass: payload.exceptionClass ?? null,
        message: payload.message,
        threadName: payload.threadName ?? null,
        manufacturer: payload.manufacturer ?? null,
        deviceModel: payload.deviceModel ?? null,
        androidVersion: payload.androidVersion ?? null,
        sdkInt: payload.sdkInt ?? null,
        appVersion: payload.appVersion ?? null,
        occurredAt: payload.occurredAt ?? null,
        receivedAt: new Date().toISOString(),
        stackTrace: payload.stackTrace,
      })}`,
    );

    sendResponse(res, {
      statusCode: 202,
      message: "Crash report received",
      data: { received: true },
    });
  },
);
