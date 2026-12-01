import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../../lib/authz.js";
import { AppError } from "../../utils/AppError.js";
import { initUploadSchema, listOwnResourcesQuerySchema, listResourcesQuerySchema } from "./resource.validation.js";

const mockPrisma = vi.hoisted(() => ({
  folder: { findFirst: vi.fn() },
  resource: { findFirst: vi.fn() },
  $transaction: vi.fn(),
}));

const mockRedis = vi.hoisted(() => ({
  getdel: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({ prisma: mockPrisma }));
vi.mock("../../lib/redis.js", () => ({ redis: mockRedis }));

import { completeUploadSession, editResourceMetadata, uploadResource } from "./resource.service.js";

const studentCaller: AuthUser = {
  userId: "student-1",
  jti: "jti-1",
  tokenExpiresAt: 0,
  name: "Student",
  email: "student@college.edu",
  type: "STUDENT",
  accountStatus: "ACTIVE",
  emailVerifiedAt: new Date("2026-01-01T00:00:00Z"),
  profile: {
    kind: "student",
    id: "sp-1",
    collegeId: "col-1",
    departmentId: "dept-1",
    sessionId: "sess-1",
    regNo: "2023-001",
    includeOtherColleges: true,
    verificationStatus: "ACTIVE",
  },
  roles: [],
};

describe("initUploadSchema validation", () => {
  it("rejects files larger than 50 MB", () => {
    const result = initUploadSchema.safeParse({
      fileName: "large.pdf",
      mimeType: "application/pdf",
      sizeBytes: 51 * 1024 * 1024,
      isProtected: false,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain("File size must not exceed 50 MB");
    }
  });

  it("accepts valid file sizes up to 50 MB", () => {
    const result = initUploadSchema.safeParse({
      fileName: "sample.pdf",
      mimeType: "application/pdf",
      sizeBytes: 45 * 1024 * 1024,
      isProtected: false,
    });

    expect(result.success).toBe(true);
  });

  it("rejects protected .docx or .pptx files", () => {
    const resultDoc = initUploadSchema.safeParse({
      fileName: "document.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      sizeBytes: 1024,
      isProtected: true,
    });

    expect(resultDoc.success).toBe(false);

    const resultPpt = initUploadSchema.safeParse({
      fileName: "slides.pptx",
      mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      sizeBytes: 1024,
      isProtected: true,
    });

    expect(resultPpt.success).toBe(false);
  });

  it("accepts protected PDF, PNG, and JPG files", () => {
    const resultPdf = initUploadSchema.safeParse({
      fileName: "protected.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      isProtected: true,
    });

    expect(resultPdf.success).toBe(true);

    const resultPng = initUploadSchema.safeParse({
      fileName: "image.png",
      mimeType: "image/png",
      sizeBytes: 1024,
      isProtected: true,
    });

    expect(resultPng.success).toBe(true);
  });
});

describe("listResourcesQuerySchema & listOwnResourcesQuerySchema validation", () => {
  it("accepts sessionId, departmentId, collegeId, and audience filters for multi-scope Library", () => {
    const sessionUuid = "11111111-1111-4111-8111-111111111111";
    const deptUuid = "22222222-2222-4222-8222-222222222222";
    const collegeUuid = "33333333-3333-4333-8333-333333333333";

    const result = listResourcesQuerySchema.safeParse({
      sessionId: sessionUuid,
      departmentId: deptUuid,
      collegeId: collegeUuid,
      audience: "PLATFORM",
      resourceType: "SLIDES",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sessionId).toBe(sessionUuid);
      expect(result.data.departmentId).toBe(deptUuid);
      expect(result.data.collegeId).toBe(collegeUuid);
      expect(result.data.audience).toBe("PLATFORM");
    }
  });

  it("accepts empty query with backward-compatible defaults", () => {
    const result = listOwnResourcesQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sort).toBe("newest");
      expect(result.data.page).toBe(1);
      expect(result.data.pageSize).toBe(12);
    }
  });

  it("accepts search, sort, state, audience, and resourceType filters", () => {
    const result = listOwnResourcesQuerySchema.safeParse({
      search: "data structures",
      sort: "title",
      state: "PENDING",
      audience: "PRIVATE",
      resourceType: "NOTES",
      page: "2",
      pageSize: "20",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.search).toBe("data structures");
      expect(result.data.sort).toBe("title");
      expect(result.data.state).toBe("PENDING");
      expect(result.data.audience).toBe("PRIVATE");
      expect(result.data.resourceType).toBe("NOTES");
      expect(result.data.page).toBe(2);
      expect(result.data.pageSize).toBe(20);
    }
  });

  it("treats blank optional params as undefined", () => {
    const result = listOwnResourcesQuerySchema.safeParse({
      search: "   ",
      state: "",
      audience: "",
      resourceType: "",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.search).toBeUndefined();
      expect(result.data.state).toBeUndefined();
      expect(result.data.audience).toBeUndefined();
      expect(result.data.resourceType).toBeUndefined();
    }
  });
});

describe("strict folderId rejection for Students & CRs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-null folderId from Students on uploadResource with 403 FORBIDDEN_ROLE", async () => {
    const fakeFile = {
      buffer: Buffer.from("pdf"),
      mimetype: "application/pdf",
      originalname: "notes.pdf",
      size: 3,
    };

    await expect(
      uploadResource(
        studentCaller,
        {
          title: "OS Notes",
          resourceType: "NOTES",
          courseId: "11111111-1111-4111-8111-111111111111",
          folderId: "22222222-2222-4222-8222-222222222222",
        },
        fakeFile,
      ),
    ).rejects.toSatisfy((err: unknown) => err instanceof AppError && err.statusCode === 403 && err.code === "FORBIDDEN_ROLE");
  });

  it("rejects non-null folderId from Students on completeUploadSession with 403 FORBIDDEN_ROLE", async () => {
    mockRedis.getdel.mockResolvedValue(
      JSON.stringify({
        userId: studentCaller.userId,
        fileName: "notes.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
        isProtected: false,
        resourceId: null,
      }),
    );

    await expect(
      completeUploadSession(studentCaller, {
        uploadSessionId: "11111111-1111-4111-8111-111111111111",
        title: "OS Notes",
        resourceType: "NOTES",
        courseId: "22222222-2222-4222-8222-222222222222",
        folderId: "33333333-3333-4333-8333-333333333333",
      }),
    ).rejects.toSatisfy((err: unknown) => err instanceof AppError && err.statusCode === 403 && err.code === "FORBIDDEN_ROLE");
  });

  it("rejects non-null folderId from Students on editResourceMetadata with 403 FORBIDDEN_ROLE", async () => {
    mockPrisma.resource.findFirst.mockResolvedValue({
      id: "res-1",
      collegeId: "col-1",
      departmentId: "dept-1",
      courseId: "course-1",
      sessionId: "sess-1",
      uploaderType: "STUDENT",
      semesterCourseId: null,
      categoryId: null,
      isProtected: false,
      currentVersionId: null,
      currentVersion: null,
    });

    await expect(
      editResourceMetadata(studentCaller, "res-1", {
        folderId: "33333333-3333-4333-8333-333333333333",
      }),
    ).rejects.toSatisfy((err: unknown) => err instanceof AppError && err.statusCode === 403 && err.code === "FORBIDDEN_ROLE");
  });
});
