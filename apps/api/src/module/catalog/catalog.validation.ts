import { z } from "zod";

const courseName = z.string().trim().min(2, "Course name must be at least 2 characters").max(160);
const categoryName = z.string().trim().min(2, "Category name must be at least 2 characters").max(80);

export const catalogQuerySchema = z.object({ semesterId: z.uuid(), departmentId: z.uuid() });
export const catalogIdParamsSchema = z.object({ id: z.uuid() });
export const createCatalogEntrySchema = z.object({
  semesterId: z.uuid(),
  departmentId: z.uuid(),
  courseId: z.uuid().optional(),
  newCourseName: courseName.optional(),
}).refine((value) => Boolean(value.courseId) !== Boolean(value.newCourseName), {
  message: "Choose an existing course or provide a new course name",
});
export const renameCatalogEntrySchema = z.object({ name: courseName });
export const teacherCourseSchema = z.object({ semesterId: z.uuid(), departmentId: z.uuid(), courseId: z.uuid() });
export const createCategorySchema = z.object({ name: categoryName });
export const updateCategorySchema = z.object({ name: categoryName });
export const categoryParamsSchema = z.object({ id: z.uuid(), categoryId: z.uuid() });

export type CatalogQuery = z.infer<typeof catalogQuerySchema>;
export type CreateCatalogEntryInput = z.infer<typeof createCatalogEntrySchema>;
export type RenameCatalogEntryInput = z.infer<typeof renameCatalogEntrySchema>;
export type TeacherCourseInput = z.infer<typeof teacherCourseSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;