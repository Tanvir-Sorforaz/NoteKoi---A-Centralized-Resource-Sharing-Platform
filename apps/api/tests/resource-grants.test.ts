import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const mailBox = vi.hoisted(() => ({ sent: [] as { to: string; code: string }[] }));

vi.mock("../src/lib/mailer.js", () => ({
  sendOtpEmail: async (input: { to: string; code: string }) => {
    mailBox.sent.push(input);
  },
}));

const describeWithDatabase = process.env.TEST_DATABASE_URL ? describe : describe.skip;
const runId = `${Date.now().toString(36)}${Math.floor(Math.random() * 10_000)}`;
const password = "Pass1234!";
const emailOf = (kind: string): string => `grants-${kind}-${runId}@test.local`;
const api = () => request(app);

interface SignedUp {
  userId: string;
  cookie: string;
}

interface Fixtures {
  collegeId: string;
  otherCollegeId: string;
  departmentId: string;
  sessionA: string;
  sessionB: string;
  otherDepartmentSession: string;
  courseId: string;
  teacher: SignedUp;
  otherTeacher: SignedUp;
  studentA: SignedUp;
  studentB: SignedUp;
  studentOther: SignedUp;
  studentOtherCollege: SignedUp;
}

let fixtures: Fixtures;

const cookieFrom = (setCookie: unknown): string => {
  const cookies = (setCookie ?? []) as string[];
  const cookie = cookies.find((value) => value.startsWith("accessToken="));
  if (!cookie) throw new Error("The login response did not set the accessToken cookie");
  return cookie.split(";")[0] as string;
};

const lastCodeFor = (email: string): string => {
  const mail = [...mailBox.sent].reverse().find((entry) => entry.to === email);
  if (!mail) throw new Error(`No email was captured for ${email}`);
  return mail.code;
};

const signUp = async (payload: Record<string, unknown>): Promise<SignedUp> => {
  const email = String(payload.email);
  const registered = await api().post("/api/v1/auth/register").send({ password, ...payload });
  expect(registered.status).toBe(201);
  const verified = await api().post("/api/v1/auth/verify-email").send({ email, code: lastCodeFor(email) });
  expect(verified.status).toBe(200);
  const loggedIn = await api().post("/api/v1/auth/login").send({ email, password });
  expect(loggedIn.status).toBe(200);
  return { userId: String(registered.body.data.userId), cookie: cookieFrom(loggedIn.headers["set-cookie"]) };
};

const activateTeacher = (userId: string) =>
  prisma.teacherProfile.update({ where: { userId }, data: { verificationStatus: "ACTIVE", verifiedAt: new Date() } });

const activateStudent = (userId: string) =>
  prisma.studentProfile.update({ where: { userId }, data: { verificationStatus: "ACTIVE", verifiedAt: new Date() } });

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) return;

  const college = await prisma.college.create({ data: { name: `Grant College ${runId}` } });
  const otherCollege = await prisma.college.create({ data: { name: `Grant Other College ${runId}` } });
  const department = await prisma.department.create({ data: { name: `Grant CSE ${runId}` } });
  const otherDepartment = await prisma.department.create({ data: { name: `Grant EEE ${runId}` } });
  await prisma.collegeDepartment.createMany({
    data: [
      { collegeId: college.id, departmentId: department.id },
      { collegeId: otherCollege.id, departmentId: department.id },
      { collegeId: college.id, departmentId: otherDepartment.id },
    ],
  });
  const sessionA = await prisma.session.create({ data: { departmentId: department.id, name: `Grant Batch A ${runId}` } });
  const sessionB = await prisma.session.create({ data: { departmentId: department.id, name: `Grant Batch B ${runId}` } });
  const otherDepartmentSession = await prisma.session.create({
    data: { departmentId: otherDepartment.id, name: `Grant Other Batch ${runId}` },
  });
  const course = await prisma.course.create({
    data: { departmentId: department.id, name: `Grant Course ${runId}`, semester: 5 },
  });

  fixtures = {
    collegeId: college.id,
    otherCollegeId: otherCollege.id,
    departmentId: department.id,
    sessionA: sessionA.id,
    sessionB: sessionB.id,
    otherDepartmentSession: otherDepartmentSession.id,
    courseId: course.id,
    teacher: { userId: "", cookie: "" },
    otherTeacher: { userId: "", cookie: "" },
    studentA: { userId: "", cookie: "" },
    studentB: { userId: "", cookie: "" },
    studentOther: { userId: "", cookie: "" },
    studentOtherCollege: { userId: "", cookie: "" },
  };

  fixtures.teacher = await signUp({
    role: "TEACHER",
    name: "Grant Teacher",
    email: emailOf("teacher"),
    collegeId: college.id,
    departmentIds: [department.id],
  });
  await activateTeacher(fixtures.teacher.userId);
  fixtures.otherTeacher = await signUp({
    role: "TEACHER",
    name: "Grant Other Teacher",
    email: emailOf("other-teacher"),
    collegeId: college.id,
    departmentIds: [department.id],
  });
  await activateTeacher(fixtures.otherTeacher.userId);

  const student = async (kind: string, sessionId: string): Promise<SignedUp> => {
    const user = await signUp({
      role: "STUDENT",
      name: `Grant ${kind}`,
      email: emailOf(kind),
      collegeId: college.id,
      departmentId: department.id,
      sessionId,
      regNo: `REG-grant-${kind}-${runId}`,
    });
    await activateStudent(user.userId);
    return user;
  };

  fixtures.studentA = await student("student-a", sessionA.id);
  fixtures.studentB = await student("student-b", sessionB.id);
  fixtures.studentOther = await student("student-other", sessionA.id);
  fixtures.studentOtherCollege = await signUp({
    role: "STUDENT",
    name: "Grant Other College Student",
    email: emailOf("student-other-college"),
    collegeId: otherCollege.id,
    departmentId: department.id,
    sessionId: sessionB.id,
    regNo: `REG-grant-other-college-${runId}`,
  });
  await activateStudent(fixtures.studentOtherCollege.userId);
  await prisma.userRole.create({
    data: {
      userId: fixtures.studentOther.userId,
      role: "CR",
      scope: "DEPARTMENT_SESSION",
      collegeId: college.id,
      departmentId: department.id,
      sessionId: sessionA.id,
    },
  });
});

const uploadPrivate = async (title: string): Promise<string> => {
  const response = await api()
    .post("/api/v1/resources")
    .set("Cookie", fixtures.teacher.cookie)
    .field({ title, resourceType: "NOTES", courseId: fixtures.courseId })
    .attach("file", Buffer.from(`%PDF-1.4 ${runId} ${title}`, "utf8"), {
      filename: "grant-notes.pdf",
      contentType: "application/pdf",
    });
  expect(response.status).toBe(201);
  return String(response.body.data.id);
};

const publishTo = async (resourceId: string, sessionIds: string[]) =>
  api()
    .post(`/api/v1/resources/${resourceId}/publish`)
    .set("Cookie", fixtures.teacher.cookie)
    .send({ audience: "PERMITTED", sessionIds });

const changeVisibility = (resourceId: string, audience: "PRIVATE" | "PERMITTED" | "PLATFORM", sessionIds?: string[]) =>
  api()
    .patch(`/api/v1/resources/${resourceId}/visibility`)
    .set("Cookie", fixtures.teacher.cookie)
    .send({ audience, ...(sessionIds ? { sessionIds } : {}) });

describeWithDatabase("resources: later batch grants (S4-B4)", () => {
  it("adds new batches idempotently and notifies only the newly added active batch", async () => {
    const resourceId = await uploadPrivate(`Add grants ${runId}`);
    const published = await publishTo(resourceId, [fixtures.sessionA]);
    expect(published.status).toBe(200);

    const added = await api()
      .post(`/api/v1/resources/${resourceId}/grants`)
      .set("Cookie", fixtures.teacher.cookie)
      .send({ sessionIds: [fixtures.sessionB] });
    expect(added.status).toBe(200);
    expect(added.body.data.audience).toBe("PERMITTED");
    expect(added.body.data.grants.map((grant: { sessionId: string }) => grant.sessionId).sort()).toEqual(
      [fixtures.sessionA, fixtures.sessionB].sort(),
    );

    const sessionBNotifications = await api().get("/api/v1/notifications").set("Cookie", fixtures.studentB.cookie);
    expect(sessionBNotifications.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "RESOURCE_SHARED",
          payload: expect.objectContaining({ resourceId, sessionName: `Grant Batch B ${runId}` }),
        }),
      ]),
    );
    const originalBatchNotifications = await api().get("/api/v1/notifications").set("Cookie", fixtures.studentA.cookie);
    expect(originalBatchNotifications.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ payload: expect.objectContaining({ resourceId }) })]),
    );
    expect(
      originalBatchNotifications.body.data.filter(
        (notification: { type: string; payload: { resourceId?: string } }) =>
          notification.type === "RESOURCE_SHARED" && notification.payload.resourceId === resourceId,
      ),
    ).toHaveLength(1);

    const duplicate = await api()
      .post(`/api/v1/resources/${resourceId}/grants`)
      .set("Cookie", fixtures.teacher.cookie)
      .send({ sessionIds: [fixtures.sessionB] });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("RESOURCE_VISIBILITY_UNCHANGED");
    expect(await prisma.resourceBatchGrant.count({ where: { resourceId } })).toBe(2);
    const notificationsAfterDuplicate = await api().get("/api/v1/notifications").set("Cookie", fixtures.studentB.cookie);
    expect(
      notificationsAfterDuplicate.body.data.filter(
        (notification: { type: string; payload: { resourceId?: string } }) =>
          notification.type === "RESOURCE_SHARED" && notification.payload.resourceId === resourceId,
      ),
    ).toHaveLength(1);
  });

  it("keeps PERMITTED until the final grant is revoked, then returns PRIVATE", async () => {
    const resourceId = await uploadPrivate(`Revoke grants ${runId}`);
    const published = await publishTo(resourceId, [fixtures.sessionA, fixtures.sessionB]);
    expect(published.status).toBe(200);

    const firstRevoke = await api()
      .delete(`/api/v1/resources/${resourceId}/grants/${fixtures.sessionA}`)
      .set("Cookie", fixtures.teacher.cookie);
    expect(firstRevoke.status).toBe(200);
    expect(firstRevoke.body.data).toMatchObject({ audience: "PERMITTED", grants: [{ sessionId: fixtures.sessionB }] });

    const finalRevoke = await api()
      .delete(`/api/v1/resources/${resourceId}/grants/${fixtures.sessionB}`)
      .set("Cookie", fixtures.teacher.cookie);
    expect(finalRevoke.status).toBe(200);
    expect(finalRevoke.body.data).toMatchObject({ audience: "PRIVATE", grants: [] });
    expect(await prisma.resourceBatchGrant.count({ where: { resourceId } })).toBe(0);

    const studentList = await api()
      .get(`/api/v1/resources?courseId=${fixtures.courseId}`)
      .set("Cookie", fixtures.studentA.cookie);
    expect(studentList.body.data).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: resourceId })]));
  });

  it("rejects malformed, unauthorized, non-owner, and out-of-scope grant requests", async () => {
    const resourceId = await uploadPrivate(`Guard grants ${runId}`);
    await publishTo(resourceId, [fixtures.sessionA]);

    const guest = await api().post(`/api/v1/resources/${resourceId}/grants`).send({ sessionIds: [fixtures.sessionB] });
    expect(guest.status).toBe(401);

    const malformed = await api()
      .post(`/api/v1/resources/${resourceId}/grants`)
      .set("Cookie", fixtures.teacher.cookie)
      .send({ sessionIds: [] });
    expect(malformed.status).toBe(400);

    const otherScope = await api()
      .post(`/api/v1/resources/${resourceId}/grants`)
      .set("Cookie", fixtures.teacher.cookie)
      .send({ sessionIds: [fixtures.otherDepartmentSession] });
    expect(otherScope.status).toBe(400);
    expect(otherScope.body.code).toBe("INVALID_SESSIONS");

    const wrongOwner = await api()
      .delete(`/api/v1/resources/${resourceId}/grants/${fixtures.sessionA}`)
      .set("Cookie", fixtures.otherTeacher.cookie);
    expect(wrongOwner.status).toBe(404);
    expect(wrongOwner.body.code).toBe("RESOURCE_NOT_FOUND");

    const missingGrant = await api()
      .delete(`/api/v1/resources/${resourceId}/grants/${fixtures.sessionB}`)
      .set("Cookie", fixtures.teacher.cookie);
    expect(missingGrant.status).toBe(404);
    expect(missingGrant.body.code).toBe("RESOURCE_GRANT_NOT_FOUND");
  });
});

describeWithDatabase("resources: owner visibility transitions", () => {
  it("supports PRIVATE, PERMITTED and PLATFORM transitions and audits every change", async () => {
    const resourceId = await uploadPrivate(`Owner visibility ${runId}`);

    const permitted = await changeVisibility(resourceId, "PERMITTED", [fixtures.sessionA]);
    expect(permitted.status).toBe(200);
    expect(permitted.body.data).toMatchObject({ audience: "PERMITTED", grants: [{ sessionId: fixtures.sessionA }] });

    const unchanged = await changeVisibility(resourceId, "PERMITTED", [fixtures.sessionA]);
    expect(unchanged.status).toBe(409);
    expect(unchanged.body.code).toBe("RESOURCE_VISIBILITY_UNCHANGED");

    const platform = await changeVisibility(resourceId, "PLATFORM");
    expect(platform.status).toBe(200);
    expect(platform.body.data).toMatchObject({ audience: "PLATFORM", grants: [] });

    const backToBatches = await changeVisibility(resourceId, "PERMITTED", [fixtures.sessionB]);
    expect(backToBatches.status).toBe(200);
    expect(backToBatches.body.data.grants.map((grant: { sessionId: string }) => grant.sessionId)).toEqual([fixtures.sessionB]);

    const privateAgain = await changeVisibility(resourceId, "PRIVATE");
    expect(privateAgain.status).toBe(200);
    expect(privateAgain.body.data).toMatchObject({ audience: "PRIVATE", grants: [] });

    const notificationsA = await api().get("/api/v1/notifications").set("Cookie", fixtures.studentA.cookie);
    const notificationsB = await api().get("/api/v1/notifications").set("Cookie", fixtures.studentB.cookie);
    expect(notificationsA.body.data.filter((item: { type: string; payload: { resourceId?: string } }) => item.type === "RESOURCE_SHARED" && item.payload.resourceId === resourceId)).toHaveLength(1);
    expect(notificationsB.body.data.filter((item: { type: string; payload: { resourceId?: string } }) => item.type === "RESOURCE_SHARED" && item.payload.resourceId === resourceId)).toHaveLength(1);

    const auditRows = await prisma.auditLog.findMany({ where: { targetId: resourceId, action: "RESOURCE_VISIBILITY_CHANGED" }, orderBy: { createdAt: "asc" } });
    expect(auditRows).toHaveLength(4);
    expect(auditRows.map((row) => row.metadata)).toEqual(expect.arrayContaining([
      expect.objectContaining({ previousAudience: "PRIVATE", nextAudience: "PERMITTED", nextBatchIds: fixtures.sessionA }),
      expect.objectContaining({ previousAudience: "PERMITTED", nextAudience: "PLATFORM", previousBatchIds: fixtures.sessionA }),
      expect.objectContaining({ previousAudience: "PLATFORM", nextAudience: "PERMITTED", nextBatchIds: fixtures.sessionB }),
      expect.objectContaining({ previousAudience: "PERMITTED", nextAudience: "PRIVATE", previousBatchIds: fixtures.sessionB }),
    ]));
  });

  it("allows PLATFORM to PRIVATE and removes old grants", async () => {
    const resourceId = await uploadPrivate(`Platform private ${runId}`);
    expect((await changeVisibility(resourceId, "PLATFORM")).status).toBe(200);
    const changed = await changeVisibility(resourceId, "PRIVATE");
    expect(changed.status).toBe(200);
    expect(changed.body.data).toMatchObject({ audience: "PRIVATE", grants: [] });
    expect(await prisma.auditLog.count({ where: { targetId: resourceId, action: "RESOURCE_VISIBILITY_CHANGED" } })).toBe(2);
  });

  it("rejects missing/wrong batches, non-owners, CRs, students, guests, and pending files", async () => {
    const resourceId = await uploadPrivate(`Visibility guards ${runId}`);
    expect((await api().patch(`/api/v1/resources/${resourceId}/visibility`).send({ audience: "PLATFORM" })).status).toBe(401);
    expect((await api().patch(`/api/v1/resources/${resourceId}/visibility`).set("Cookie", fixtures.otherTeacher.cookie).send({ audience: "PLATFORM" })).status).toBe(403);
    expect((await api().patch(`/api/v1/resources/${resourceId}/visibility`).set("Cookie", fixtures.studentB.cookie).send({ audience: "PLATFORM" })).status).toBe(403);
    expect((await api().patch(`/api/v1/resources/${resourceId}/visibility`).set("Cookie", fixtures.studentOther.cookie).send({ audience: "PLATFORM" })).status).toBe(403);
    expect((await changeVisibility(resourceId, "PERMITTED")).status).toBe(400);
    const wrongDepartment = await changeVisibility(resourceId, "PERMITTED", [fixtures.otherDepartmentSession]);
    expect(wrongDepartment.status).toBe(400);
    expect(wrongDepartment.body.code).toBe("INVALID_SESSIONS");

    await prisma.resource.update({ where: { id: resourceId }, data: { state: "PENDING" } });
    const pending = await changeVisibility(resourceId, "PLATFORM");
    expect(pending.status).toBe(409);
    expect(pending.body.code).toBe("RESOURCE_NOT_APPROVED");
  });

  it("removes other-college students' and other teachers' access after leaving PLATFORM", async () => {
    const title = `Access revocation ${runId}`;
    const resourceId = await uploadPrivate(title);
    expect((await changeVisibility(resourceId, "PLATFORM")).status).toBe(200);
    const otherCollegeBefore = await api().get(`/api/v1/resources?courseId=${fixtures.courseId}&keyword=${encodeURIComponent(title)}`).set("Cookie", fixtures.studentOtherCollege.cookie);
    expect(otherCollegeBefore.body.data).toEqual(expect.arrayContaining([expect.objectContaining({ id: resourceId })]));
    expect((await api().get(`/api/v1/resources/${resourceId}/download`).set("Cookie", fixtures.studentOtherCollege.cookie)).status).toBe(200);

    expect((await changeVisibility(resourceId, "PERMITTED", [fixtures.sessionA])).status).toBe(200);
    for (const cookie of [fixtures.studentOtherCollege.cookie, fixtures.otherTeacher.cookie]) {
      const list = await api().get(`/api/v1/resources?courseId=${fixtures.courseId}`).set("Cookie", cookie);
      expect(list.body.data).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: resourceId })]));
      const search = await api().get(`/api/v1/resources?courseId=${fixtures.courseId}&keyword=${encodeURIComponent(title)}`).set("Cookie", cookie);
      expect(search.body.data).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: resourceId })]));
      expect((await api().get(`/api/v1/resources/${resourceId}`).set("Cookie", cookie)).status).toBe(404);
      expect((await api().get(`/api/v1/resources/${resourceId}/download`).set("Cookie", cookie)).status).toBe(404);
    }
  });
});

describeWithDatabase("resources: bulk batch sharing", () => {
  it("shares owned files atomically and notifies a newly granted batch once", async () => {
    const resourceId = await uploadPrivate(`Bulk share ${runId}`);
    const input = { resourceIds: [resourceId], sessionIds: [fixtures.sessionA] };

    const shared = await api().post("/api/v1/resources/share").set("Cookie", fixtures.teacher.cookie).send(input);
    expect(shared.status).toBe(200);
    expect(shared.body.data[0]).toMatchObject({ audience: "PERMITTED", grants: [{ sessionId: fixtures.sessionA }] });

    const repeated = await api().post("/api/v1/resources/share").set("Cookie", fixtures.teacher.cookie).send(input);
    expect(repeated.status).toBe(200);
    const notifications = await api().get("/api/v1/notifications").set("Cookie", fixtures.studentA.cookie);
    expect(notifications.body.data.filter((item: { type: string; payload: { resourceId?: string } }) =>
      item.type === "RESOURCE_SHARED" && item.payload.resourceId === resourceId,
    )).toHaveLength(1);
  });

  it("rejects malformed, anonymous, student, mixed-owner, and cross-department requests without partial writes", async () => {
    const ownedId = await uploadPrivate(`Bulk own ${runId}`);
    const otherUpload = await api()
      .post("/api/v1/resources")
      .set("Cookie", fixtures.otherTeacher.cookie)
      .field({ title: `Bulk other ${runId}`, resourceType: "NOTES", courseId: fixtures.courseId })
      .attach("file", Buffer.from(`%PDF-1.4 ${runId} other`, "utf8"), { filename: "other.pdf", contentType: "application/pdf" });
    expect(otherUpload.status).toBe(201);
    const otherId = String(otherUpload.body.data.id);

    const malformed = await api().post("/api/v1/resources/share").set("Cookie", fixtures.teacher.cookie).send({ resourceIds: [], sessionIds: [fixtures.sessionA] });
    expect(malformed.status).toBe(400);
    const anonymous = await api().post("/api/v1/resources/share").send({ resourceIds: [ownedId], sessionIds: [fixtures.sessionA] });
    expect(anonymous.status).toBe(401);
    const student = await api().post("/api/v1/resources/share").set("Cookie", fixtures.studentA.cookie).send({ resourceIds: [ownedId], sessionIds: [fixtures.sessionA] });
    expect(student.status).toBe(403);

    const mixedOwner = await api().post("/api/v1/resources/share").set("Cookie", fixtures.teacher.cookie).send({ resourceIds: [ownedId, otherId], sessionIds: [fixtures.sessionA] });
    expect(mixedOwner.status).toBe(403);
    expect((await prisma.resource.findUniqueOrThrow({ where: { id: ownedId } })).audience).toBe("PRIVATE");
    expect(await prisma.resourceBatchGrant.count({ where: { resourceId: ownedId } })).toBe(0);

    const wrongDepartment = await api().post("/api/v1/resources/share").set("Cookie", fixtures.teacher.cookie).send({ resourceIds: [ownedId], sessionIds: [fixtures.otherDepartmentSession] });
    expect(wrongDepartment.status).toBe(400);
    expect(wrongDepartment.body.code).toBe("INVALID_SESSIONS");
    expect((await prisma.resource.findUniqueOrThrow({ where: { id: ownedId } })).audience).toBe("PRIVATE");
  });
});

describeWithDatabase("resources: teacher platform files", () => {
  it("returns PLATFORM files from other teachers, excludes private files, and rejects other roles", async () => {
    const publicId = await uploadPrivate(`Platform teacher ${runId}`);
    const privateId = await uploadPrivate(`Platform private ${runId}`);
    const published = await api().post(`/api/v1/resources/${publicId}/publish`).set("Cookie", fixtures.teacher.cookie).send({ audience: "PLATFORM" });
    expect(published.status).toBe(200);
    const otherUpload = await api().post("/api/v1/resources").set("Cookie", fixtures.otherTeacher.cookie)
      .field({ title: `Platform teacher other ${runId}`, resourceType: "NOTES", courseId: fixtures.courseId })
      .attach("file", Buffer.from(`%PDF-1.4 ${runId} other platform`, "utf8"), { filename: "other-platform.pdf", contentType: "application/pdf" });
    expect(otherUpload.status).toBe(201);
    const otherId = String(otherUpload.body.data.id);
    expect((await api().post(`/api/v1/resources/${otherId}/publish`).set("Cookie", fixtures.otherTeacher.cookie).send({ audience: "PLATFORM" })).status).toBe(200);

    const ownList = await api().get("/api/v1/resources/platform?pageSize=50").set("Cookie", fixtures.teacher.cookie);
    expect(ownList.status).toBe(200);
    expect(ownList.body.data).toEqual(expect.arrayContaining([expect.objectContaining({ id: publicId, uploaderType: "TEACHER", audience: "PLATFORM" }), expect.objectContaining({ id: otherId, uploaderType: "TEACHER", audience: "PLATFORM" })]));
    expect(ownList.body.data).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: privateId })]));

    const anonymous = await api().get("/api/v1/resources/platform");
    expect(anonymous.status).toBe(401);
    const student = await api().get("/api/v1/resources/platform").set("Cookie", fixtures.studentA.cookie);
    expect(student.status).toBe(403);
  });
});

describeWithDatabase("resources: teacher-owned delete", () => {
  it("soft-deletes the teacher's own file and rejects anonymous, student, and wrong-owner requests", async () => {
    const resourceId = await uploadPrivate(`Teacher delete ${runId}`);
    expect((await changeVisibility(resourceId, "PLATFORM")).status).toBe(200);
    expect((await api().delete(`/api/v1/resources/${resourceId}`)).status).toBe(401);
    expect((await api().delete(`/api/v1/resources/${resourceId}`).set("Cookie", fixtures.studentA.cookie)).status).toBe(403);
    const wrongOwner = await api().delete(`/api/v1/resources/${resourceId}`).set("Cookie", fixtures.otherTeacher.cookie);
    expect(wrongOwner.status).toBe(404);

    const deleted = await api().delete(`/api/v1/resources/${resourceId}`).set("Cookie", fixtures.teacher.cookie);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.state).toBe("DELETED");
    expect(await prisma.auditLog.count({ where: { targetId: resourceId, action: "TEACHER_RESOURCE_DELETED" } })).toBe(1);
  });
});

afterAll(async () => {
  if (!process.env.TEST_DATABASE_URL) return;
  await prisma.resource.updateMany({
    where: { title: { startsWith: "Platform teacher" }, audience: "PLATFORM" },
    data: { state: "DELETED", deletedAt: new Date() },
  });
});