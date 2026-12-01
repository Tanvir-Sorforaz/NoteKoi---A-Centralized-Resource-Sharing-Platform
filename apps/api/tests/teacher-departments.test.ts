import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { hashPassword } from "../src/lib/hash.js";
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

const createTeacher = async (label: string, collegeId: string, departmentIds: string[]) => {
  const email = `teacher-departments-${label}-${runId}@test.local`;
  const user = await prisma.user.create({
    data: { name: label, email, passwordHash: await hashPassword(password), type: "TEACHER", emailVerifiedAt: new Date() },
  });
  const profile = await prisma.teacherProfile.create({
    data: { userId: user.id, collegeId, verificationStatus: "ACTIVE", verifiedAt: new Date() },
  });
  await prisma.teacherDepartment.createMany({ data: departmentIds.map((departmentId) => ({ teacherProfileId: profile.id, departmentId })) });
  return { userId: user.id, profileId: profile.id };
};

const login = async (email: string) => {
  const response = await api().post("/api/v1/auth/login").send({ email, password });
  expect(response.status).toBe(200);
  return cookieFrom(response.headers["set-cookie"]);
};

describeWithDatabase("teacher department assignment API", () => {
  let collegeId: string;
  let otherCollegeId: string;
  let firstDepartmentId: string;
  let secondDepartmentId: string;
  let subAdminCookie: string;
  let otherSubAdminCookie: string;
  let studentCookie: string;
  let teacherWithFiles: { userId: string; profileId: string };
  let teacherWithoutFiles: { userId: string; profileId: string };

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) return;
    const college = await prisma.college.create({ data: { name: `Teacher Department College ${runId}` } });
    const otherCollege = await prisma.college.create({ data: { name: `Teacher Department Other ${runId}` } });
    collegeId = college.id;
    otherCollegeId = otherCollege.id;
    const departments = await Promise.all([
      prisma.department.create({ data: { name: `Teacher Department A ${runId}` } }),
      prisma.department.create({ data: { name: `Teacher Department B ${runId}` } }),
    ]);
    firstDepartmentId = departments[0]!.id;
    secondDepartmentId = departments[1]!.id;
    await prisma.collegeDepartment.createMany({
      data: [
        { collegeId, departmentId: firstDepartmentId },
        { collegeId, departmentId: secondDepartmentId },
        { collegeId: otherCollegeId, departmentId: firstDepartmentId },
      ],
    });

    const subAdminEmail = `teacher-departments-admin-${runId}@test.local`;
    const subAdmin = await prisma.user.create({
      data: { name: "Department Sub Admin", email: subAdminEmail, passwordHash: await hashPassword(password), type: "TEACHER", emailVerifiedAt: new Date() },
    });
    await prisma.teacherProfile.create({ data: { userId: subAdmin.id, collegeId, verificationStatus: "ACTIVE", verifiedAt: new Date() } });
    await prisma.userRole.create({ data: { userId: subAdmin.id, role: "SUB_ADMIN", scope: "COLLEGE", collegeId } });
    subAdminCookie = await login(subAdminEmail);

    const otherAdminEmail = `teacher-departments-other-admin-${runId}@test.local`;
    const otherAdmin = await prisma.user.create({
      data: { name: "Other Sub Admin", email: otherAdminEmail, passwordHash: await hashPassword(password), type: "TEACHER", emailVerifiedAt: new Date() },
    });
    await prisma.teacherProfile.create({ data: { userId: otherAdmin.id, collegeId: otherCollegeId, verificationStatus: "ACTIVE", verifiedAt: new Date() } });
    await prisma.userRole.create({ data: { userId: otherAdmin.id, role: "SUB_ADMIN", scope: "COLLEGE", collegeId: otherCollegeId } });
    otherSubAdminCookie = await login(otherAdminEmail);

    const studentEmail = `teacher-departments-student-${runId}@test.local`;
    await prisma.user.create({
      data: { name: "Not an Admin", email: studentEmail, passwordHash: await hashPassword(password), type: "STUDENT", emailVerifiedAt: new Date() },
    });
    studentCookie = await login(studentEmail);

    teacherWithFiles = await createTeacher("Files", collegeId, [firstDepartmentId, secondDepartmentId]);
    teacherWithoutFiles = await createTeacher("No Files", collegeId, [firstDepartmentId, secondDepartmentId]);
    const course = await prisma.course.create({ data: { departmentId: firstDepartmentId, name: `Teacher Department Course ${runId}` } });
    await prisma.resource.create({
      data: {
        uploaderId: teacherWithFiles.userId,
        uploaderType: "TEACHER",
        collegeId,
        departmentId: firstDepartmentId,
        courseId: course.id,
        title: `Teacher Department Resource ${runId}`,
        resourceType: "NOTES",
        audience: "PRIVATE",
        state: "PENDING",
      },
    });
  });

  it("allows removal when the teacher has no files in that department", async () => {
    const response = await api()
      .put(`/api/v1/users/teachers/${teacherWithoutFiles.profileId}/departments`)
      .set("Cookie", subAdminCookie)
      .send({ departmentIds: [secondDepartmentId] });
    expect(response.status).toBe(200);
    expect(response.body.data.departments.map((department: { id: string }) => department.id)).toEqual([secondDepartmentId]);
  });

  it("refuses removal when the teacher has a non-deleted file in that department", async () => {
    const response = await api()
      .put(`/api/v1/users/teachers/${teacherWithFiles.profileId}/departments`)
      .set("Cookie", subAdminCookie)
      .send({ departmentIds: [secondDepartmentId] });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("TEACHER_DEPARTMENT_HAS_FILES");
  });

  it("rejects malformed or unadopted department IDs", async () => {
    const response = await api()
      .put(`/api/v1/users/teachers/${teacherWithoutFiles.profileId}/departments`)
      .set("Cookie", subAdminCookie)
      .send({ departmentIds: ["00000000-0000-4000-8000-000000000001"] });
    expect(response.status).toBe(400);
  });

  it("requires a token and the Sub Admin role", async () => {
    const path = `/api/v1/users/teachers/${teacherWithoutFiles.profileId}/departments`;
    expect((await api().put(path).send({ departmentIds: [secondDepartmentId] })).status).toBe(401);
    expect((await api().put(path).set("Cookie", studentCookie).send({ departmentIds: [secondDepartmentId] })).status).toBe(403);
  });

  it("rejects a Sub Admin changing a teacher from another college", async () => {
    const otherTeacher = await createTeacher("Other College", otherCollegeId, [firstDepartmentId]);
    const response = await api()
      .put(`/api/v1/users/teachers/${otherTeacher.profileId}/departments`)
      .set("Cookie", subAdminCookie)
      .send({ departmentIds: [firstDepartmentId] });
    expect(response.status).toBe(403);
    const reverse = await api()
      .put(`/api/v1/users/teachers/${teacherWithoutFiles.profileId}/departments`)
      .set("Cookie", otherSubAdminCookie)
      .send({ departmentIds: [secondDepartmentId] });
    expect(reverse.status).toBe(403);
  });
});