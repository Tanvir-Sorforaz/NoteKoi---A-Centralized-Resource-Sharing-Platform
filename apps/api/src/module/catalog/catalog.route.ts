import { Router } from "express";
import { checkAuth } from "../../middleware/checkAuth.js";
import { checkRole } from "../../middleware/checkRole.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import * as controller from "./catalog.controller.js";
import {
  catalogIdParamsSchema,
  catalogQuerySchema,
  categoryParamsSchema,
  createCategorySchema,
  createCatalogEntrySchema,
  renameCatalogEntrySchema,
  teacherCourseSchema,
  updateCategorySchema,
} from "./catalog.validation.js";

export const catalogRouter: Router = Router();
export const teacherCourseRouter: Router = Router();

catalogRouter.get("/", checkAuth, validateRequest({ query: catalogQuerySchema }), controller.listCatalog);
catalogRouter.post("/", checkAuth, checkRole("PLATFORM_ADMIN"), validateRequest({ body: createCatalogEntrySchema }), controller.addCatalogEntry);
catalogRouter.patch("/:id", checkAuth, checkRole("PLATFORM_ADMIN"), validateRequest({ params: catalogIdParamsSchema, body: renameCatalogEntrySchema }), controller.renameCatalogEntry);
catalogRouter.delete("/:id", checkAuth, checkRole("PLATFORM_ADMIN"), validateRequest({ params: catalogIdParamsSchema }), controller.removeCatalogEntry);
catalogRouter.post("/:id/categories", checkAuth, checkRole("CR", "CO_CR"), validateRequest({ params: catalogIdParamsSchema, body: createCategorySchema }), controller.createCategory);
catalogRouter.patch("/:id/categories/:categoryId", checkAuth, checkRole("CR", "CO_CR"), validateRequest({ params: categoryParamsSchema, body: updateCategorySchema }), controller.updateCategory);
catalogRouter.delete("/:id/categories/:categoryId", checkAuth, checkRole("CR", "CO_CR"), validateRequest({ params: categoryParamsSchema }), controller.deleteCategory);

teacherCourseRouter.get("/", checkAuth, controller.listTeacherCourses);
teacherCourseRouter.post("/", checkAuth, validateRequest({ body: teacherCourseSchema }), controller.addTeacherCourse);
teacherCourseRouter.delete("/:id", checkAuth, validateRequest({ params: catalogIdParamsSchema }), controller.removeTeacherCourse);