import type { RequestHandler } from "express";
import { requireAuth } from "../../middleware/checkAuth.js";
import { getValidated } from "../../middleware/validateRequest.js";
import { AppError } from "../../utils/AppError.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as semesterService from "./semester.global.service.js";
import type { UpdateSemesterInput } from "./semester.validation.js";

export const listSemesters: RequestHandler = async (req, res) => {
  const semesters = await semesterService.listSemesters(requireAuth(req));
  sendResponse(res, { message: "Semesters loaded", data: semesters, meta: { total: semesters.length } });
};

export const getSemester: RequestHandler = async (req, res) => {
  const { params } = getValidated<never, never, { id: string }>(res);
  const semester = await semesterService.getSemester(requireAuth(req), params.id);
  sendResponse(res, { message: "Semester loaded", data: semester });
};

export const updateSemester: RequestHandler = async (req, res) => {
  const { params, body } = getValidated<UpdateSemesterInput, never, { id: string }>(res);
  const semester = await semesterService.updateSemester(requireAuth(req), params.id, body);
  sendResponse(res, { message: "Semester updated", data: semester });
};

export const rejectFixedSemesterMutation: RequestHandler = () => {
  throw AppError.forbidden("The eight semesters cannot be created or deleted", "FIXED_SEMESTER");
};
