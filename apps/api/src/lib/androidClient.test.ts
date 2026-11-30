import type { Request } from "express";
import { describe, expect, it } from "vitest";
import { assertAndroidProtectedClient, computeAndroidSignature } from "./androidClient.js";
import { refreshTokenSchema, logoutSchema } from "../module/auth/auth.validation.js";
import {
  downloadResourceQuerySchema,
  editResourceMetadataSchema,
  uploadResourceSchema,
} from "../module/resource/resource.validation.js";
import { resubmitProfileSchema } from "../module/user/user.validation.js";

function mockRequest(headers: Record<string, string>): Request {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    header: (name: string) => lower[name.toLowerCase()],
  } as unknown as Request;
}

describe("androidClient protected download verification", () => {
  const resourceId = "11111111-1111-4111-8111-111111111111";
  const secret = "notekoi-android-dev-secret";

  it("accepts a validly signed Android client request", () => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const nonce = "nonce-12345678";
    const signature = computeAndroidSignature(secret, timestamp, nonce, resourceId);

    const req = mockRequest({
      "X-NoteKoi-Client": "android",
      "X-NoteKoi-Timestamp": timestamp,
      "X-NoteKoi-Nonce": nonce,
      "X-NoteKoi-Signature": signature,
    });

    expect(() => assertAndroidProtectedClient(req, resourceId)).not.toThrow();
  });

  it("rejects missing or non-Android headers with 403 PROTECTED_ANDROID_ONLY", () => {
    const req = mockRequest({ "User-Agent": "Mozilla/5.0" });
    expect(() => assertAndroidProtectedClient(req, resourceId)).toThrowError(/NoteKoi Android app/);
  });

  it("rejects expired timestamps", () => {
    const timestamp = String(Math.floor(Date.now() / 1000) - 600);
    const nonce = "nonce-12345678";
    const signature = computeAndroidSignature(secret, timestamp, nonce, resourceId);

    const req = mockRequest({
      "X-NoteKoi-Client": "android",
      "X-NoteKoi-Timestamp": timestamp,
      "X-NoteKoi-Nonce": nonce,
      "X-NoteKoi-Signature": signature,
    });

    expect(() => assertAndroidProtectedClient(req, resourceId)).toThrowError(/NoteKoi Android app/);
  });

  it("rejects tampered resourceId signatures", () => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const nonce = "nonce-12345678";
    const signature = computeAndroidSignature(secret, timestamp, nonce, resourceId);

    const req = mockRequest({
      "X-NoteKoi-Client": "android",
      "X-NoteKoi-Timestamp": timestamp,
      "X-NoteKoi-Nonce": nonce,
      "X-NoteKoi-Signature": signature,
    });

    expect(() =>
      assertAndroidProtectedClient(req, "22222222-2222-4222-8222-222222222222"),
    ).toThrowError(/NoteKoi Android app/);
  });
});

describe("API delta validation schemas", () => {
  it("normalizes multipart string booleans for isProtected and accepts folderId", () => {
    const parsed = uploadResourceSchema.parse({
      title: "Discrete Math Notes",
      resourceType: "NOTES",
      courseId: "11111111-1111-4111-8111-111111111111",
      isProtected: "true",
      folderId: "22222222-2222-4222-8222-222222222222",
    });

    expect(parsed.isProtected).toBe(true);
    expect(parsed.folderId).toBe("22222222-2222-4222-8222-222222222222");
  });

  it("allows unlinking folderId with null in editResourceMetadataSchema", () => {
    const parsed = editResourceMetadataSchema.parse({ folderId: null, isProtected: false });
    expect(parsed.folderId).toBeNull();
    expect(parsed.isProtected).toBe(false);
  });

  it("validates downloadResourceQuerySchema versionNo and intent", () => {
    const parsed = downloadResourceQuerySchema.parse({ versionNo: "2", intent: "offline" });
    expect(parsed.versionNo).toBe(2);
    expect(parsed.intent).toBe("offline");
  });

  it("validates refreshTokenSchema and optional logoutSchema", () => {
    expect(refreshTokenSchema.parse({ refreshToken: "a".repeat(32) }).refreshToken).toHaveLength(32);
    expect(logoutSchema.parse(undefined)).toBeUndefined();
    expect(logoutSchema.parse({ refreshToken: "b".repeat(32) })?.refreshToken).toHaveLength(32);
  });

  it("validates resubmitProfileSchema for Student and Teacher fields", () => {
    const parsed = resubmitProfileSchema.parse({
      regNo: "2022-001",
      departmentIds: ["11111111-1111-4111-8111-111111111111"],
    });
    expect(parsed.regNo).toBe("2022-001");
  });
});
