import { describe, expect, it, vi, beforeEach } from "vitest";
import type { AuthUser } from "../../lib/authz.js";
import { AppError } from "../../utils/AppError.js";

const mockPrisma = vi.hoisted(() => ({
  folder: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  },
  course: {
    findUnique: vi.fn(),
  },
  resource: {
    updateMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: mockPrisma,
}));

import { createFolder, deleteFolder, listFolders, updateFolder } from "./folder.service.js";

const studentAuth = (isCr = false): AuthUser => ({
  userId: "student-1",
  jti: "jti-1",
  tokenExpiresAt: 0,
  name: "Student User",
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
    includeOtherColleges: false,
    verificationStatus: "ACTIVE",
  },
  roles: isCr
    ? [
        {
          id: "role-cr",
          role: "CR",
          scope: "DEPARTMENT_SESSION",
          collegeId: "col-1",
          departmentId: "dept-1",
          sessionId: "sess-1",
          expiresAt: null,
          collegeName: "College A",
          departmentName: "CSE",
          sessionName: "2023-24",
        },
      ]
    : [],
});

const teacherAuth = (): AuthUser => ({
  userId: "teacher-1",
  jti: "jti-2",
  tokenExpiresAt: 0,
  name: "Teacher User",
  email: "teacher@college.edu",
  type: "TEACHER",
  accountStatus: "ACTIVE",
  emailVerifiedAt: new Date("2026-01-01T00:00:00Z"),
  profile: {
    kind: "teacher",
    id: "tp-1",
    collegeId: "col-1",
    departmentIds: ["dept-1"],
    verificationStatus: "ACTIVE",
  },
  roles: [],
});

const adminAuth = (): AuthUser => ({
  userId: "admin-1",
  jti: "jti-3",
  tokenExpiresAt: 0,
  name: "Platform Admin",
  email: "admin@notekoi.app",
  type: "PLATFORM_ADMIN",
  accountStatus: "ACTIVE",
  emailVerifiedAt: new Date("2026-01-01T00:00:00Z"),
  profile: null,
  roles: [
    {
      id: "role-admin",
      role: "PLATFORM_ADMIN",
      scope: "PLATFORM",
      collegeId: null,
      departmentId: null,
      sessionId: null,
      expiresAt: null,
      collegeName: null,
      departmentName: null,
      sessionName: null,
    },
  ],
});

const expectForbiddenRole = async (fn: () => Promise<unknown>) => {
  await expect(fn()).rejects.toSatisfy((err: unknown) => {
    return err instanceof AppError && err.statusCode === 403 && err.code === "FORBIDDEN_ROLE";
  });
};

describe("folder.service strict role governance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.folder.findMany.mockResolvedValue([]);
    mockPrisma.folder.create.mockResolvedValue({
      id: "folder-1",
      name: "Midterm",
      parentId: null,
      courseId: null,
      depth: 0,
      state: "ACTIVE",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      _count: { resources: 0, children: 0 },
    });
  });

  it("rejects Students with 403 FORBIDDEN_ROLE on list, create, update, and delete", async () => {
    const student = studentAuth(false);
    await expectForbiddenRole(() => listFolders(student, {}));
    await expectForbiddenRole(() => createFolder(student, { name: "Notes" }));
    await expectForbiddenRole(() => updateFolder(student, "f-1", { name: "Renamed" }));
    await expectForbiddenRole(() => deleteFolder(student, "f-1"));
  });

  it("rejects CRs with 403 FORBIDDEN_ROLE on list, create, update, and delete", async () => {
    const cr = studentAuth(true);
    await expectForbiddenRole(() => listFolders(cr, {}));
    await expectForbiddenRole(() => createFolder(cr, { name: "CR Notes" }));
    await expectForbiddenRole(() => updateFolder(cr, "f-1", { name: "Renamed" }));
    await expectForbiddenRole(() => deleteFolder(cr, "f-1"));
  });

  it("allows verified Teachers and Platform Admins to list and create folders", async () => {
    const teacherResult = await listFolders(teacherAuth(), {});
    expect(teacherResult).toEqual({ items: [] });

    const created = await createFolder(adminAuth(), { name: "Admin Vault" });
    expect(created.name).toBe("Midterm");
    expect(mockPrisma.folder.create).toHaveBeenCalledOnce();
  });
});
