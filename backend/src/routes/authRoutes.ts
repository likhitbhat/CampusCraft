import { Router } from "express";
import {
  getMe,
  loginAdmin,
  loginSchema,
  loginStudent,
  registerSchema,
  registerStudent,
  verifyEmailSchema,
  verifyStudentEmail,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.post(
  "/register",
  authLimiter,
  validateBody(registerSchema),
  asyncHandler(registerStudent)
);
router.post(
  "/verify-email",
  authLimiter,
  validateBody(verifyEmailSchema),
  asyncHandler(verifyStudentEmail)
);
router.post("/login", authLimiter, validateBody(loginSchema), asyncHandler(loginStudent));
router.post(
  "/admin/login",
  authLimiter,
  validateBody(loginSchema),
  asyncHandler(loginAdmin)
);
router.get("/me", requireAuth, asyncHandler(getMe));

export default router;
