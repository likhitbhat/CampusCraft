import { Router } from "express";
import {
  createEnquiry,
  downloadEnquiryFile,
  getStudentEnquiryById,
  listStudentEnquiries,
  submitDraftEnquiry,
  trackWhatsappLinkOpened,
} from "../controllers/enquiryController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { enquirySubmissionLimiter } from "../middleware/rateLimit.js";
import { uploadMiddleware } from "../middleware/upload.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.post(
  "/",
  requireAuth,
  requireRole("student"),
  enquirySubmissionLimiter,
  uploadMiddleware.array("files", 10),
  asyncHandler(createEnquiry)
);

router.get(
  "/my",
  requireAuth,
  requireRole("student"),
  asyncHandler(listStudentEnquiries)
);

router.get(
  "/:enquiryId",
  requireAuth,
  requireRole("student"),
  asyncHandler(getStudentEnquiryById)
);

router.post(
  "/:enquiryId/submit-draft",
  requireAuth,
  requireRole("student"),
  asyncHandler(submitDraftEnquiry)
);

router.post(
  "/:enquiryId/whatsapp-opened",
  requireAuth,
  requireRole("student"),
  asyncHandler(trackWhatsappLinkOpened)
);

// Protected file download for student owner OR admin
router.get(
  "/:enquiryId/files/:fileId",
  requireAuth,
  asyncHandler(downloadEnquiryFile)
);

export default router;
