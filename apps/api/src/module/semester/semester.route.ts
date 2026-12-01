import { Router } from "express";
import { checkAuth } from "../../middleware/checkAuth.js";
import { checkRole } from "../../middleware/checkRole.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import * as controller from "./semester.controller.js";
import { semesterIdParamsSchema, updateSemesterSchema } from "./semester.validation.js";

export const semesterRouter: Router = Router();
semesterRouter.get("/", checkAuth, controller.listSemesters);
semesterRouter.get("/:id", checkAuth, validateRequest({ params: semesterIdParamsSchema }), controller.getSemester);
semesterRouter.patch("/:id", checkAuth, checkRole("PLATFORM_ADMIN"), validateRequest({ params: semesterIdParamsSchema, body: updateSemesterSchema }), controller.updateSemester);
semesterRouter.post("/", checkAuth, controller.rejectFixedSemesterMutation);
semesterRouter.delete("/:id", checkAuth, controller.rejectFixedSemesterMutation);
