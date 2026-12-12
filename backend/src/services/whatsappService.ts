import crypto from "crypto";
import { env } from "../config/env.js";
import { IEnquiry } from "../models/Enquiry.js";

export function normalizePhoneNumber(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

export function isCloudApiConfigured(): boolean {
  return Boolean(env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN);
}

export function buildClickToChatLink(phoneDigits: string, message: string): string {
  const cleanDigits = normalizePhoneNumber(phoneDigits);
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}

function formatCurrencyInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function formatEstimatedAmountLabel(enquiry: IEnquiry): string {
  const hasCustom = enquiry.selectedServices.some((s) => s.isCustomPrice);
  if (hasCustom && enquiry.pricing.estimatedTotal === 0) {
    return "Price based on project (Custom Quote)";
  }
  if (hasCustom) {
    return `${formatCurrencyInr(enquiry.pricing.estimatedTotal)} + Custom Quote (based on project)`;
  }
  return formatCurrencyInr(enquiry.pricing.estimatedTotal);
}

export function formatStudentConfirmationText(enquiry: IEnquiry): string {
  const servicesList = enquiry.selectedServices
    .map(
      (s) =>
        `- ${s.name} (${s.isCustomPrice ? s.priceLabel || "Price based on project" : formatCurrencyInr(s.startingPrice)})`
    )
    .join("\n");

  return [
    `Hello ${enquiry.personalInfo.studentName},`,
    ``,
    `Thank you for submitting your project enquiry on CampusCraft!`,
    ``,
    `Enquiry ID: ${enquiry.enquiryId}`,
    `Project Title: ${enquiry.projectInfo.projectTitle}`,
    `Selected Services:`,
    servicesList,
    `Estimated Price: ${formatEstimatedAmountLabel(enquiry)} (Estimate only; final price confirmed after review)`,
    ``,
    `To confirm your enquiry so our team can contact you, please tap "Confirm Enquiry" or reply with:`,
    `CONFIRM ${enquiry.enquiryId}`,
  ].join("\n");
}

export function formatAdminConfirmedNotificationText(enquiry: IEnquiry): string {
  const servicesList = enquiry.selectedServices.map((s) => `- ${s.name}`).join("\n");
  const estimated = formatEstimatedAmountLabel(enquiry);

  return [
    `NEW PROJECT ENQUIRY CONFIRMED`,
    ``,
    `Enquiry ID: ${enquiry.enquiryId}`,
    `Student: ${enquiry.personalInfo.studentName}`,
    `College: ${enquiry.personalInfo.collegeName}`,
    `Department: ${enquiry.personalInfo.department}`,
    `Project: ${enquiry.projectInfo.projectTitle}`,
    ``,
    `Requested Services:`,
    servicesList,
    ``,
    `Estimated Amount: ${estimated}`,
    ``,
    `WhatsApp Number: ${enquiry.personalInfo.whatsappNumber}`,
    ``,
    `Project Description: ${enquiry.projectInfo.projectDescription}`,
    ``,
    `Login to the admin dashboard to view uploaded templates and complete project details.`,
  ].join("\n");
}

async function sendMetaCloudApiMessage(payload: Record<string, unknown>): Promise<{
  ok: boolean;
  messageId?: string;
  error?: string;
}> {
  const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        ...payload,
      }),
    });

    const data = (await response.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        ok: false,
        error: data.error?.message || `Meta API HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      messageId: data.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to reach Meta WhatsApp Cloud API",
    };
  }
}

export async function sendStudentConfirmationRequest(enquiry: IEnquiry): Promise<{
  deliveryMode: "cloud_api" | "click_to_chat_fallback";
  confirmationSent: boolean;
  messageId?: string;
  fallbackLink: string;
  error?: string;
}> {
  const studentReplyText = `CONFIRM ${enquiry.enquiryId} - Hi CampusCraft, I confirm my project enquiry for "${enquiry.projectInfo.projectTitle}".`;
  const fallbackLink = buildClickToChatLink(env.WHATSAPP_BUSINESS_NUMBER, studentReplyText);

  if (!isCloudApiConfigured()) {
    return {
      deliveryMode: "click_to_chat_fallback",
      confirmationSent: false,
      fallbackLink,
    };
  }

  const to = normalizePhoneNumber(enquiry.personalInfo.whatsappNumber);
  const bodyText = formatStudentConfirmationText(enquiry);

  // If an approved template is configured, send template first; otherwise send interactive reply button message
  if (env.WHATSAPP_CONFIRM_TEMPLATE_NAME) {
    const result = await sendMetaCloudApiMessage({
      to,
      type: "template",
      template: {
        name: env.WHATSAPP_CONFIRM_TEMPLATE_NAME,
        language: { code: env.WHATSAPP_TEMPLATE_LANG },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: enquiry.personalInfo.studentName },
              { type: "text", text: enquiry.enquiryId },
              { type: "text", text: enquiry.projectInfo.projectTitle },
              { type: "text", text: formatCurrencyInr(enquiry.pricing.estimatedTotal) },
            ],
          },
        ],
      },
    });

    if (result.ok) {
      return {
        deliveryMode: "cloud_api",
        confirmationSent: true,
        messageId: result.messageId,
        fallbackLink,
      };
    }

    return {
      deliveryMode: "click_to_chat_fallback",
      confirmationSent: false,
      fallbackLink,
      error: result.error,
    };
  }

  const interactiveResult = await sendMetaCloudApiMessage({
    to,
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: bodyText },
      footer: { text: "CampusCraft Academic Documentation" },
      action: {
        buttons: [
          {
            type: "reply",
            reply: {
              id: `confirm_${enquiry.enquiryId}`,
              title: "Confirm Enquiry",
            },
          },
          {
            type: "reply",
            reply: {
              id: `changes_${enquiry.enquiryId}`,
              title: "Need Changes",
            },
          },
        ],
      },
    },
  });

  if (interactiveResult.ok) {
    return {
      deliveryMode: "cloud_api",
      confirmationSent: true,
      messageId: interactiveResult.messageId,
      fallbackLink,
    };
  }

  return {
    deliveryMode: "click_to_chat_fallback",
    confirmationSent: false,
    fallbackLink,
    error: interactiveResult.error,
  };
}

export async function sendAdminConfirmedNotification(enquiry: IEnquiry): Promise<{
  notified: boolean;
  messageId?: string;
  fallbackLink: string;
  error?: string;
}> {
  const notificationText = formatAdminConfirmedNotificationText(enquiry);
  const fallbackLink = buildClickToChatLink(env.ADMIN_WHATSAPP_NUMBER, notificationText);

  if (!isCloudApiConfigured()) {
    return {
      notified: false,
      fallbackLink,
    };
  }

  const adminPhone = normalizePhoneNumber(env.ADMIN_WHATSAPP_NUMBER);

  if (env.WHATSAPP_ADMIN_TEMPLATE_NAME) {
    const result = await sendMetaCloudApiMessage({
      to: adminPhone,
      type: "template",
      template: {
        name: env.WHATSAPP_ADMIN_TEMPLATE_NAME,
        language: { code: env.WHATSAPP_TEMPLATE_LANG },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: enquiry.enquiryId },
              { type: "text", text: enquiry.personalInfo.studentName },
              { type: "text", text: enquiry.personalInfo.collegeName },
              { type: "text", text: enquiry.projectInfo.projectTitle },
              { type: "text", text: formatCurrencyInr(enquiry.pricing.estimatedTotal) },
              { type: "text", text: enquiry.personalInfo.whatsappNumber },
            ],
          },
        ],
      },
    });

    if (result.ok) {
      return {
        notified: true,
        messageId: result.messageId,
        fallbackLink,
      };
    }
  }

  const textResult = await sendMetaCloudApiMessage({
    to: adminPhone,
    type: "text",
    text: { body: notificationText },
  });

  return {
    notified: textResult.ok,
    messageId: textResult.messageId,
    fallbackLink,
    error: textResult.error,
  };
}

export function verifyMetaWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined
): boolean {
  if (!env.WHATSAPP_APP_SECRET) {
    // In production, require WHATSAPP_APP_SECRET to prevent forged webhooks
    return env.NODE_ENV !== "production";
  }

  if (!rawBody || !signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", env.WHATSAPP_APP_SECRET).update(rawBody).digest("hex");

  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(signatureHeader);
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export interface ParsedWebhookConfirmation {
  fromPhone: string;
  messageId: string;
  action: "confirm" | "changes";
  enquiryId?: string;
}

interface MetaWebhookBody {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          id?: string;
          from?: string;
          type?: string;
          text?: { body?: string };
          button?: { payload?: string; text?: string };
          interactive?: {
            type?: string;
            button_reply?: { id?: string; title?: string };
          };
        }>;
      };
    }>;
  }>;
}

export function extractWebhookConfirmations(body: unknown): ParsedWebhookConfirmation[] {
  const parsed: ParsedWebhookConfirmation[] = [];
  const data = body as MetaWebhookBody;

  for (const entry of data?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const msg of change.value?.messages ?? []) {
        const fromPhone = msg.from ?? "";
        const messageId = msg.id ?? "";
        if (!fromPhone || !messageId) continue;

        const buttonId = msg.interactive?.button_reply?.id ?? msg.button?.payload ?? "";
        if (buttonId.startsWith("confirm_")) {
          parsed.push({
            fromPhone,
            messageId,
            action: "confirm",
            enquiryId: buttonId.replace("confirm_", "").trim().toUpperCase(),
          });
          continue;
        }
        if (buttonId.startsWith("changes_")) {
          parsed.push({
            fromPhone,
            messageId,
            action: "changes",
            enquiryId: buttonId.replace("changes_", "").trim().toUpperCase(),
          });
          continue;
        }

        const textBody = (msg.text?.body ?? msg.button?.text ?? "").trim();
        const confirmMatch = textBody.match(/\bCONFIRM\s+(CC-\d{4}-\d{3,})\b/i);
        if (confirmMatch) {
          parsed.push({
            fromPhone,
            messageId,
            action: "confirm",
            enquiryId: confirmMatch[1].toUpperCase(),
          });
          continue;
        }

        if (/^confirm$/i.test(textBody) || /^confirm enquiry$/i.test(textBody)) {
          parsed.push({
            fromPhone,
            messageId,
            action: "confirm",
          });
        }
      }
    }
  }

  return parsed;
}
