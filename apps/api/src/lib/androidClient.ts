import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request } from "express";
import { config } from "../config/index.js";
import { AppError } from "../utils/AppError.js";

const MAX_CLOCK_SKEW_SECONDS = 300;

export const computeAndroidSignature = (
  secret: string,
  timestamp: string,
  nonce: string,
  resourceId: string,
): string => {
  return createHmac("sha256", secret).update(`${timestamp}:${nonce}:${resourceId}`).digest("hex");
};

/**
 * Verifies that a download request for a Protected (`isProtected = true`) resource
 * originates from the NoteKoi Android client using an HMAC-signed timestamp/nonce header.
 * Rejects non-Android clients (browsers, raw curl) with `403 PROTECTED_ANDROID_ONLY`.
 */
export const assertAndroidProtectedClient = (req: Request, resourceId: string): void => {
  const client = req.header("x-notekoi-client")?.trim().toLowerCase();
  const timestampRaw = req.header("x-notekoi-timestamp")?.trim();
  const nonce = req.header("x-notekoi-nonce")?.trim();
  const signature = req.header("x-notekoi-signature")?.trim().toLowerCase();

  if (client !== "android" || !timestampRaw || !nonce || nonce.length < 8 || !signature) {
    throw AppError.forbidden(
      "This protected resource can only be accessed inside the NoteKoi Android app",
      "PROTECTED_ANDROID_ONLY",
    );
  }

  const timestamp = Number(timestampRaw);
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (!Number.isFinite(timestamp) || Math.abs(nowSeconds - timestamp) > MAX_CLOCK_SKEW_SECONDS) {
    throw AppError.forbidden(
      "This protected resource can only be accessed inside the NoteKoi Android app",
      "PROTECTED_ANDROID_ONLY",
    );
  }

  const secret = config.androidClientSecret;
  if (!secret) {
    throw new AppError(503, "Android client attestation is not configured on this server", "SERVER_MISCONFIGURED");
  }

  const expected = computeAndroidSignature(secret, timestampRaw, nonce, resourceId);
  const actualBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    throw AppError.forbidden(
      "This protected resource can only be accessed inside the NoteKoi Android app",
      "PROTECTED_ANDROID_ONLY",
    );
  }
};
