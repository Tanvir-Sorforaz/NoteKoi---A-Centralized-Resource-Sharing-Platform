import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const describeWithDatabase = process.env.TEST_DATABASE_URL ? describe : describe.skip;
const runId = `${Date.now().toString(36)}${Math.floor(Math.random() * 10_000)}`;
const password = "Pass1234!";
const api = () => request(app);

const cookieFrom = (setCookie: unknown) => {
  const cookie = ((setCookie ?? []) as string[]).find((value) => value.startsWith("accessToken="));
  if (!cookie) throw new Error("Login did not set the accessToken cookie");
  return cookie.split(";")[0] as string;
};

const login = async (email: string) => {
  const response = await api().post("/api/v1/auth/login").send({ email, password });
  expect(response.status).toBe(200);
  return cookieFrom(response.headers["set-cookie"]);
};

const registerStudent = async (name: string, collegeId: string, departmentId: string, sessionId: string) => {
  const email = `user-roles-${name.replaceAll(" ", "-")}-${runId}@test.local`;
  const registration = await api().post("/api/v1/auth/register").send({
    role: "STUDENT", name, email, password, collegeId, departmentId, sessionId, regNo: `ROLE-${name}-${runId}`,
  });
  expect(registration.status).toBe(201);
  const userId = String(registration.body.data.userId);
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  await prisma.studentProfile.update({ where: { userId }, data: { verificationStatus: "ACTIVE", verifiedAt: new Date() } });
  return { userId, email, cookie: await login(email) };
};

const registerTeacher = async (name: string, collegeId: string, departmentId: string) => {
  const email = `user-roles-${name.replaceAll(" ", "-")}-${runId}@test.local`;
  const registration = await api().post("/api/v1/auth/register").send({
    role: "TEACHER", name, email, password, collegeId, departmentIds: [departmentId],
  });
  expect(registration.status).toBe(201);
  const userId = String(registration.body.data.userId);
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  await prisma.teacherProfile.update({ where: { userId }, data: { verificationStatus: "ACTIVE", verifiedAt: new Date() } });
  return { userId, email, cookie: await login(email) };
};

const roleInput = (userId: string, collegeId: string, departmentId: string, sessionId: string, role: "CR" | "CO_CR") => ({
  userId,
  collegeId,
  departmentId,
  sessionId,
  role,
});

describeWithDatabase("Sub Admin representative role API", () => {
  let collegeId: string;
  let otherCollegeId: string;
  let departmentId: string;
  let sessionId: string;
  let subAdminCookie: string;
  let otherSubAdminCookie: string;
  let studentCookie: string;
  let availableStudent: Awaited<ReturnType<typeof registerStudent>>;
  let replacementStudent: Awaited<ReturnType<typeof registerStudent>>;
  let currentRoleId: string;

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) return;
    const college = await prisma.college.create({ data: { name: `Role College ${runId}` } });
    const otherCollege = await prisma.college.create({ data: { name: `Role Other College ${runId}` } });
    collegeId = college.id;
    otherCollegeId = otherCollege.id;
    const department = await prisma.department.create({ data: { name: `Role Department ${runId}` } });
    departmentId = department.id;
    await prisma.collegeDepartment.createMany({ data: [{ collegeId, departmentId }, { collegeId: otherCollegeId, departmentId }] });
    const session = await prisma.session.create({ data: { departmentId, name: `Role Batch 2022-23 ${runId}` } });
    sessionId = session.id;

    const admin = await registerTeacher("Role Sub Admin", collegeId, departmentId);
    await prisma.userRole.create({ data: { userId: admin.userId, role: "SUB_ADMIN", scope: "COLLEGE", collegeId } });
    subAdminCookie = admin.cookie;

    const otherAdmin = await registerTeacher("Role Other Admin", otherCollegeId, departmentId);
    await prisma.userRole.create({ data: { userId: otherAdmin.userId, role: "SUB_ADMIN", scope: "COLLEGE", collegeId: otherCollegeId } });
    otherSubAdminCookie = otherAdmin.cookie;

    availableStudent = await registerStudent("Available", collegeId, departmentId, sessionId);
    replacementStudent = await registerStudent("Replacement", collegeId, departmentId, sessionId);
    studentCookie = availableStudent.cookie;
  });

  it("appoints an active student and rejects a second holder of the same slot", async () => {
    const appointed = await api().post("/api/v1/users/roles").set("Cookie", subAdminCookie)
      .send(roleInput(availableStudent.userId, collegeId, departmentId, sessionId, "CR"));
    expect(appointed.status).toBe(201);
    expect(appointed.body.data.userId).toBe(availableStudent.userId);
    currentRoleId = appointed.body.data.id as string;

    const occupied = await api().post("/api/v1/users/roles").set("Cookie", subAdminCookie)
      .send(roleInput(replacementStudent.userId, collegeId, departmentId, sessionId, "CR"));
    expect(occupied.status).toBe(409);
    expect(occupied.body.code).toBe("ROLE_SLOT_TAKEN");
  });

  it("does not appoint one student to both representative roles in a batch", async () => {
    const response = await api().post("/api/v1/users/roles").set("Cookie", subAdminCookie)
      .send(roleInput(availableStudent.userId, collegeId, departmentId, sessionId, "CO_CR"));
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("STUDENT_ALREADY_HAS_BATCH_ROLE");
  });

  it("atomically replaces a representative and preserves the batch scope and expiry", async () => {
    const response = await api().post(`/api/v1/users/roles/${currentRoleId}/replace`).set("Cookie", subAdminCookie)
      .send({ userId: replacementStudent.userId });
    expect(response.status).toBe(200);
    expect(response.body.data.userId).toBe(replacementStudent.userId);
    expect(response.body.data.session.id).toBe(sessionId);
    const revoked = await prisma.userRole.findUniqueOrThrow({ where: { id: currentRoleId } });
    expect(revoked.revokedAt).not.toBeNull();
  });

  it("rejects malformed replacement input", async () => {
    const response = await api().post(`/api/v1/users/roles/${currentRoleId}/replace`).set("Cookie", subAdminCookie)
      .send({ userId: "not-a-uuid" });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
  });

  it("requires authentication and the Sub Admin role", async () => {
    const path = `/api/v1/users/roles/${currentRoleId}/replace`;
    expect((await api().post(path).send({ userId: replacementStudent.userId })).status).toBe(401);
    expect((await api().post(path).set("Cookie", studentCookie).send({ userId: replacementStudent.userId })).status).toBe(403);
  });

  it("prevents a Sub Admin from replacing a role in another college", async () => {
    const response = await api().post(`/api/v1/users/roles/${currentRoleId}/replace`).set("Cookie", otherSubAdminCookie)
      .send({ userId: replacementStudent.userId });
    expect(response.status).toBe(403);
  });
});
