BEGIN;

ALTER TABLE "semester_courses" DROP CONSTRAINT "semester_courses_semesterId_fkey";
ALTER TABLE "semester_courses" DROP CONSTRAINT "semester_courses_teacherProfileId_fkey";
ALTER TABLE "semesters" DROP CONSTRAINT "semesters_collegeId_departmentId_fkey";
ALTER TABLE "semesters" DROP CONSTRAINT "semesters_createdById_fkey";
ALTER TABLE "semesters" DROP CONSTRAINT "semesters_sessionId_departmentId_fkey";

DROP INDEX "categories_semesterCourseId_name_key";
DROP INDEX "idx_category_semester_course";
DROP INDEX "idx_semester_course_teacher";
DROP INDEX "idx_semester_scope";
DROP INDEX "semesters_collegeId_departmentId_sessionId_name_key";
DROP INDEX "semesters_id_departmentId_key";

ALTER TABLE "categories" ADD COLUMN "collegeId" UUID;

CREATE TEMP TABLE "_catalog_semesters" ON COMMIT DROP AS
SELECT number AS "number", gen_random_uuid() AS "id"
FROM generate_series(1, 8) AS series(number);

CREATE TEMP TABLE "_catalog_entry_map" ON COMMIT DROP AS
WITH candidates AS (
    SELECT
        sc."id" AS "oldId",
        substring(s."name" FROM 10)::INTEGER AS "number",
        sc."courseId",
        sc."teacherProfileId"
    FROM "semester_courses" sc
    JOIN "semesters" s ON s."id" = sc."semesterId"
    JOIN "courses" c ON c."id" = sc."courseId"
    WHERE s."name" ~ '^Semester [1-8]$'
      AND s."departmentId" = c."departmentId"
), mapped AS (
    SELECT
        candidates.*,
        first_value("oldId") OVER (
            PARTITION BY "number", "courseId" ORDER BY "oldId"
        ) AS "targetId"
    FROM candidates
)
SELECT * FROM mapped;

CREATE TEMP TABLE "_catalog_category_map" ON COMMIT DROP AS
WITH candidates AS (
    SELECT
        cat."id" AS "oldId",
        entry."targetId" AS "targetEntryId",
        s."collegeId",
        cat."name"
    FROM "categories" cat
    JOIN "semester_courses" sc ON sc."id" = cat."semesterCourseId"
    JOIN "semesters" s ON s."id" = sc."semesterId"
    LEFT JOIN "_catalog_entry_map" entry ON entry."oldId" = sc."id"
), mapped AS (
    SELECT
        candidates.*,
        CASE WHEN "targetEntryId" IS NULL THEN NULL ELSE
            first_value("oldId") OVER (
                PARTITION BY "targetEntryId", "collegeId", "name" ORDER BY "oldId"
            )
        END AS "targetId"
    FROM candidates
)
SELECT * FROM mapped;

CREATE TEMP TABLE "_catalog_resource_map" ON COMMIT DROP AS
SELECT
    r."id",
    COALESCE(entry."targetId", category."targetEntryId") AS "targetEntryId",
    CASE
        WHEN category."targetId" IS NOT NULL
         AND (entry."targetId" IS NULL OR entry."targetId" = category."targetEntryId")
        THEN category."targetId"
        ELSE NULL
    END AS "targetCategoryId"
FROM "resources" r
LEFT JOIN "_catalog_entry_map" entry ON entry."oldId" = r."semesterCourseId"
LEFT JOIN "_catalog_category_map" category ON category."oldId" = r."categoryId";

CREATE TABLE "semester_course_teachers" (
    "id" UUID NOT NULL,
    "semesterCourseId" UUID NOT NULL,
    "teacherProfileId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "semester_course_teachers_pkey" PRIMARY KEY ("id")
);

INSERT INTO "semester_course_teachers" ("id", "semesterCourseId", "teacherProfileId")
SELECT gen_random_uuid(), entry."targetId", entry."teacherProfileId"
FROM (
    SELECT DISTINCT "targetId", "teacherProfileId"
    FROM "_catalog_entry_map"
    WHERE "teacherProfileId" IS NOT NULL
) entry;

UPDATE "resources" r
SET "semesterCourseId" = mapped."targetEntryId",
    "categoryId" = mapped."targetCategoryId"
FROM "_catalog_resource_map" mapped
WHERE mapped."id" = r."id";

DELETE FROM "categories" cat
USING "_catalog_category_map" mapped
WHERE cat."id" = mapped."oldId"
  AND (mapped."targetId" IS NULL OR cat."id" <> mapped."targetId");

UPDATE "categories" cat
SET "semesterCourseId" = mapped."targetEntryId",
    "collegeId" = mapped."collegeId"
FROM "_catalog_category_map" mapped
WHERE cat."id" = mapped."targetId";

ALTER TABLE "semesters" RENAME TO "_legacy_semesters";
ALTER TABLE "_legacy_semesters" RENAME CONSTRAINT "semesters_pkey" TO "_legacy_semesters_pkey";

CREATE TABLE "semesters" (
    "id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "semesters_pkey" PRIMARY KEY ("id")
);

INSERT INTO "semesters" ("id", "number", "name", "createdAt", "updatedAt")
SELECT "id", "number", 'Semester ' || "number", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "_catalog_semesters";

UPDATE "semester_courses" sc
SET "semesterId" = semester."id"
FROM "_catalog_entry_map" entry
JOIN "_catalog_semesters" semester ON semester."number" = entry."number"
WHERE sc."id" = entry."targetId";

DELETE FROM "semester_courses" sc
WHERE NOT EXISTS (
    SELECT 1 FROM "_catalog_entry_map" entry WHERE entry."targetId" = sc."id"
);

ALTER TABLE "semester_courses"
    DROP COLUMN "name",
    DROP COLUMN "teacherProfileId";

DROP TABLE "_legacy_semesters";

ALTER TABLE "categories" ALTER COLUMN "collegeId" SET NOT NULL;

CREATE UNIQUE INDEX "semesters_number_key" ON "semesters"("number");
CREATE INDEX "idx_semester_course_teacher_profile" ON "semester_course_teachers"("teacherProfileId");
CREATE UNIQUE INDEX "semester_course_teachers_semesterCourseId_teacherProfileId_key"
    ON "semester_course_teachers"("semesterCourseId", "teacherProfileId");
CREATE INDEX "idx_category_entry_college" ON "categories"("semesterCourseId", "collegeId");
CREATE UNIQUE INDEX "categories_semesterCourseId_collegeId_name_key"
    ON "categories"("semesterCourseId", "collegeId", "name");

ALTER TABLE "semester_courses"
    ADD CONSTRAINT "semester_courses_semesterId_fkey"
    FOREIGN KEY ("semesterId") REFERENCES "semesters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "semester_course_teachers"
    ADD CONSTRAINT "semester_course_teachers_semesterCourseId_fkey"
    FOREIGN KEY ("semesterCourseId") REFERENCES "semester_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "semester_course_teachers_teacherProfileId_fkey"
    FOREIGN KEY ("teacherProfileId") REFERENCES "teacher_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "categories"
    ADD CONSTRAINT "categories_collegeId_fkey"
    FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;