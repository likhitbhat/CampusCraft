import { Router } from "express";
import { contactSchema, submitContactMessage } from "../controllers/contactController.js";
import { validateBody } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.post("/", validateBody(contactSchema), asyncHandler(submitContactMessage));

export default router;
