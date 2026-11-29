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

const registerStudent = async (name: string, collegeId: string, departmentId: string, sessionId: string, regNo: string, active: boolean) => {
  const email = `batch-${name}-${runId}@test.local`;
  const registration = await api().post("/api/v1/auth/register").send({ role: "STUDENT", name, email, password, collegeId, departmentId, sessionId, regNo });
  expect(registration.status).toBe(201);
  const userId = String(registration.body.data.userId);
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  const login = await api().post("/api/v1/auth/login").send({ email, password });
  expect(login.status).toBe(200);
  if (active) await prisma.studentProfile.update({ where: { userId }, data: { verificationStatus: "ACTIVE", verifiedAt: new Date() } });
  return { userId, cookie: cookieFrom(login.headers["set-cookie"]) };
};

const registerTeacher = async (collegeId: string, departmentId: string) => {
  const email = `batch-teacher-${runId}@test.local`;
  const registration = await api().post("/api/v1/auth/register").send({ role: "TEACHER", name: "Batch Teacher", email, password, collegeId, departmentIds: [departmentId] });
  expect(registration.status).toBe(201);
  const userId = String(registration.body.data.userId);
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  const login = await api().post("/api/v1/auth/login").send({ email, password });
  expect(login.status).toBe(200);
  return cookieFrom(login.headers["set-cookie"]);
};

describeWithDatabase("batch students API", () => {
  let collegeId: string;
  let otherCollegeId: string;
  let departmentId: string;
  let sessionId: string;
  let otherSessionId: string;
  let student: { userId: string; cookie: string };
  let cr: { userId: string; cookie: string };
  let teacherCookie: string;

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) return;
    const college = await prisma.college.create({ data: { name: `Batch College ${runId}` } });
    const otherCollege = await prisma.college.create({ data: { name: `Batch Other College ${runId}` } });
    const department = await prisma.department.create({ data: { name: `Batch CSE ${runId}` } });
    collegeId = college.id;
    otherCollegeId = otherCollege.id;
    departmentId = department.id;
    await prisma.collegeDepartment.createMany({ data: [{ collegeId, departmentId }, { collegeId: otherCollegeId, departmentId }] });
    const session = await prisma.session.create({ data: { departmentId, name: `Batch CSE, 2022-23 ${runId}` } });
    const otherSession = await prisma.session.create({ data: { departmentId, name: `Batch CSE, 2023-24 ${runId}` } });
    sessionId = session.id;
    otherSessionId = otherSession.id;
    student = await registerStudent("Member", collegeId, departmentId, sessionId, `S-${runId}`, true);
    cr = await registerStudent("Representative", collegeId, departmentId, sessionId, `C-${runId}`, true);
    await prisma.userRole.create({ data: { userId: cr.userId, role: "CR", scope: "DEPARTMENT_SESSION", collegeId, departmentId, sessionId } });
    await registerStudent("Pending", collegeId, departmentId, sessionId, `P-${runId}`, false);
    await registerStudent("OtherBatch", collegeId, departmentId, otherSessionId, `O-${runId}`, true);
    await registerStudent("OtherCollege", otherCollegeId, departmentId, sessionId, `X-${runId}`, true);
    teacherCookie = await registerTeacher(collegeId, departmentId);
  });

  it("returns only active members of the viewer's batch and hides registration numbers from students", async () => {
    const response = await api().get("/api/v1/users/batch").set("Cookie", student.cookie);
    expect(response.status).toBe(200);
    expect(response.body.data.map((item: { name: string }) => item.name)).toEqual(["Member", "Representative"]);
    expect(response.body.data.every((item: Record<string, unknown>) => !("regNo" in item) && !("email" in item))).toBe(true);
    expect(JSON.stringify(response.body.data)).not.toContain("Pending");
    expect(JSON.stringify(response.body.data)).not.toContain("OtherBatch");
    expect(JSON.stringify(response.body.data)).not.toContain("OtherCollege");

    const crResponse = await api().get("/api/v1/users/batch").set("Cookie", cr.cookie);
    expect(crResponse.status).toBe(200);
    expect(crResponse.body.data.every((item: { regNo?: string }) => typeof item.regNo === "string")).toBe(true);
    expect(crResponse.body.data.find((item: { name: string }) => item.name === "Representative").role).toBe("CR");
    expect((await api().get("/api/v1/users/batch").set("Cookie", cr.cookie).query({ q: `C-${runId}` })).body.data.map((item: { name: string }) => item.name)).toEqual(["Representative"]);
    expect((await api().get("/api/v1/users/batch").set("Cookie", student.cookie).query({ q: `C-${runId}` })).body.data).toHaveLength(0);
  });

  it("requires authentication, rejects other roles, and validates query input", async () => {
    expect((await api().get("/api/v1/users/batch")).status).toBe(401);
    expect((await api().get("/api/v1/users/batch").set("Cookie", teacherCookie)).status).toBe(403);
    expect((await api().get("/api/v1/users/batch").set("Cookie", student.cookie).query({ q: "x".repeat(121) })).status).toBe(400);
    expect((await api().get("/api/v1/users/batch").set("Cookie", student.cookie).query({ sessionId: otherSessionId })).status).toBe(400);
  });
});