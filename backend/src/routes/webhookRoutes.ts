import { Router } from "express";
import { receiveWebhook, verifyWebhook } from "../controllers/webhookController.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.get("/whatsapp", verifyWebhook);
router.post("/whatsapp", asyncHandler(receiveWebhook));

export default router;
