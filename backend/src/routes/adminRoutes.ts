import { Router } from "express";
import {
  getAdminAnalytics,
  getAdminEnquiryById,
  listAdminEnquiries,
  updateAdminEnquiry,
  uploadDeliveredFiles,
} from "../controllers/adminController.js";
import {
  createService,
  deleteService,
  listAdminServices,
  serviceBodySchema,
  updateService,
} from "../controllers/serviceController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { uploadMiddleware } from "../middleware/upload.js";
import { validateBody } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/analytics", asyncHandler(getAdminAnalytics));
router.get("/enquiries", asyncHandler(listAdminEnquiries));
router.get("/enquiries/:enquiryId", asyncHandler(getAdminEnquiryById));
router.patch("/enquiries/:enquiryId", asyncHandler(updateAdminEnquiry));
router.post(
  "/enquiries/:enquiryId/deliverables",
  uploadMiddleware.array("files", 10),
  asyncHandler(uploadDeliveredFiles)
);

router.get("/services", asyncHandler(listAdminServices));
router.post("/services", validateBody(serviceBodySchema), asyncHandler(createService));
router.patch("/services/:id", asyncHandler(updateService));
router.delete("/services/:id", asyncHandler(deleteService));

export default router;
