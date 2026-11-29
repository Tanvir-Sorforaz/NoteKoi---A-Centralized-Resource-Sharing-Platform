import type { RequestHandler } from "express";
import { requireAuth } from "../../middleware/checkAuth.js";
import { getValidated } from "../../middleware/validateRequest.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as catalogService from "./catalog.service.js";
import type {
  CatalogQuery,
  CreateCategoryInput,
  CreateCatalogEntryInput,
  RenameCatalogEntryInput,
  TeacherCourseInput,
  UpdateCategoryInput,
} from "./catalog.validation.js";

export const listCatalog: RequestHandler = async (req, res) => {
  const { query } = getValidated<never, CatalogQuery>(res);
  const data = await catalogService.listCatalog(requireAuth(req), query);
  sendResponse(res, { message: "Course catalog loaded", data, meta: { total: data.length } });
};

export const addCatalogEntry: RequestHandler = async (req, res) => {
  const { body } = getValidated<CreateCatalogEntryInput>(res);
  const data = await catalogService.addCatalogEntry(requireAuth(req), body);
  sendResponse(res, { message: "Course added to catalog", data, statusCode: 201 });
};

export const renameCatalogEntry: RequestHandler = async (req, res) => {
  const { params, body } = getValidated<RenameCatalogEntryInput, never, { id: string }>(res);
  const data = await catalogService.renameCatalogEntry(requireAuth(req), params.id, body);
  sendResponse(res, { message: "Course renamed", data });
};

export const removeCatalogEntry: RequestHandler = async (req, res) => {
  const { params } = getValidated<never, never, { id: string }>(res);
  const data = await catalogService.removeCatalogEntry(requireAuth(req), params.id);
  sendResponse(res, { message: "Course removed from catalog", data });
};

export const listTeacherCourses: RequestHandler = async (req, res) => {
  const data = await catalogService.listTeacherCourses(requireAuth(req));
  sendResponse(res, { message: "Teacher courses loaded", data, meta: { total: data.length } });
};

export const addTeacherCourse: RequestHandler = async (req, res) => {
  const { body } = getValidated<TeacherCourseInput>(res);
  const data = await catalogService.addTeacherCourse(requireAuth(req), body);
  sendResponse(res, { message: "Course added to your teaching list", data, statusCode: 201 });
};

export const removeTeacherCourse: RequestHandler = async (req, res) => {
  const { params } = getValidated<never, never, { id: string }>(res);
  const data = await catalogService.removeTeacherCourse(requireAuth(req), params.id);
  sendResponse(res, { message: "Course removed from your teaching list", data });
};

export const createCategory: RequestHandler = async (req, res) => {
  const { params, body } = getValidated<CreateCategoryInput, never, { id: string }>(res);
  const data = await catalogService.createCategory(requireAuth(req), params.id, body);
  sendResponse(res, { message: "Category created", data, statusCode: 201 });
};

export const updateCategory: RequestHandler = async (req, res) => {
  const { params, body } = getValidated<UpdateCategoryInput, never, { id: string; categoryId: string }>(res);
  const data = await catalogService.updateCategory(requireAuth(req), params.id, params.categoryId, body);
  sendResponse(res, { message: "Category updated", data });
};

export const deleteCategory: RequestHandler = async (req, res) => {
  const { params } = getValidated<never, never, { id: string; categoryId: string }>(res);
  const data = await catalogService.deleteCategory(requireAuth(req), params.id, params.categoryId);
  sendResponse(res, { message: "Category removed", data });
};