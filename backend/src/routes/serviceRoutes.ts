import { Router } from "express";
import { listPublicServices } from "../controllers/serviceController.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.get("/", asyncHandler(listPublicServices));

export default router;
