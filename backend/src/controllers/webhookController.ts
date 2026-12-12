import { Request, Response } from "express";
import { env } from "../config/env.js";
import { Enquiry } from "../models/Enquiry.js";
import {
  extractWebhookConfirmations,
  normalizePhoneNumber,
  sendAdminConfirmedNotification,
  verifyMetaWebhookSignature,
} from "../services/whatsappService.js";

export interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

export function verifyWebhook(req: Request, res: Response): void {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === env.WHATSAPP_VERIFY_TOKEN && typeof challenge === "string") {
    res.status(200).type("text/plain").send(challenge);
    return;
  }

  res.status(403).json({ error: "Webhook verification failed." });
}

function phonesMatch(phoneA: string, phoneB: string): boolean {
  const a = normalizePhoneNumber(phoneA);
  const b = normalizePhoneNumber(phoneB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 10 && b.length >= 10) {
    return a.slice(-10) === b.slice(-10);
  }
  return false;
}

export async function receiveWebhook(req: RawBodyRequest, res: Response): Promise<void> {
  const signature = req.header("x-hub-signature-256");
  const validSignature = verifyMetaWebhookSignature(req.rawBody, signature);
  if (!validSignature) {
    res.status(401).json({ error: "Invalid WhatsApp webhook signature." });
    return;
  }

  const confirmations = extractWebhookConfirmations(req.body);
  const processed: Array<{ enquiryId: string; status: string; adminNotified: boolean }> = [];

  for (const item of confirmations) {
    let enquiry = null;

    if (item.enquiryId) {
      enquiry = await Enquiry.findOne({ enquiryId: item.enquiryId });
    } else {
      // Find latest awaiting confirmation enquiry matching sender phone
      const candidates = await Enquiry.find({
        status: { $in: ["Awaiting WhatsApp Confirmation", "Submitted"] },
      }).sort({ createdAt: -1 });
      enquiry =
        candidates.find((c) => phonesMatch(c.personalInfo.whatsappNumber, item.fromPhone)) ?? null;
    }

    if (!enquiry) continue;

    // Ensure the WhatsApp sender matches the student's registered WhatsApp number
    if (!phonesMatch(enquiry.personalInfo.whatsappNumber, item.fromPhone)) {
      continue;
    }

    if (item.action === "changes") {
      enquiry.statusHistory.push({
        status: enquiry.status,
        note: `Student requested changes via WhatsApp (${item.fromPhone})`,
        updatedByRole: "whatsapp_webhook",
        updatedAt: new Date(),
      });
      await enquiry.save();
      processed.push({
        enquiryId: enquiry.enquiryId,
        status: enquiry.status,
        adminNotified: false,
      });
      continue;
    }

    if (
      item.action === "confirm" &&
      (enquiry.status === "Awaiting WhatsApp Confirmation" || enquiry.status === "Submitted")
    ) {
      enquiry.status = "Confirmed";
      enquiry.whatsapp.confirmedAt = new Date();
      enquiry.whatsapp.confirmedByPhone = item.fromPhone;
      enquiry.whatsapp.webhookMessageId = item.messageId;
      enquiry.statusHistory.push({
        status: "Confirmed",
        note: `Confirmed via verified WhatsApp webhook (${item.fromPhone})`,
        updatedByRole: "whatsapp_webhook",
        updatedAt: new Date(),
      });

      const adminResult = await sendAdminConfirmedNotification(enquiry);
      enquiry.whatsapp.adminNotifiedAt = adminResult.notified ? new Date() : undefined;
      enquiry.whatsapp.adminMessageId = adminResult.messageId;
      enquiry.whatsapp.adminFallbackLink = adminResult.fallbackLink;
      if (adminResult.error) {
        enquiry.whatsapp.lastError = adminResult.error;
      }

      await enquiry.save();
      processed.push({
        enquiryId: enquiry.enquiryId,
        status: enquiry.status,
        adminNotified: adminResult.notified,
      });
    }
  }

  res.status(200).json({ received: true, processed });
}
