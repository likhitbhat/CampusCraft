const DEFAULT_ALLOWED_ORIGINS = [
  "https://campuscraft-puce.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

export function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return true;
  const extra = (Deno.env.get("ALLOWED_ORIGIN") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...DEFAULT_ALLOWED_ORIGINS, ...extra].includes(origin);
}

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin");
  const allowedOrigin =
    origin && isOriginAllowed(origin) ? origin : "https://campuscraft-puce.vercel.app";

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
}

export interface SelectedServiceRow {
  serviceId: string;
  slug: string;
  name: string;
  startingPrice: number;
  isCustomPrice?: boolean;
  priceLabel?: string;
}

export interface EnquiryRecord {
  enquiry_id: string;
  student_id: string;
  status: string;
  personal_info: {
    studentName: string;
    whatsappNumber: string;
    email: string;
    collegeName: string;
    department: string;
    semester: string;
    university: string;
  };
  project_info: {
    projectTitle: string;
    projectDescription: string;
  };
  selected_services: SelectedServiceRow[];
  pricing: {
    estimatedTotal: number;
    currency: string;
  };
  whatsapp: Record<string, unknown>;
  status_history: Array<Record<string, unknown>>;
}

export function normalizePhoneNumber(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

export function phonesMatch(phoneA: string, phoneB: string): boolean {
  const a = normalizePhoneNumber(phoneA);
  const b = normalizePhoneNumber(phoneB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 10 && b.length >= 10) {
    return a.slice(-10) === b.slice(-10);
  }
  return false;
}

export function buildClickToChatLink(phoneDigits: string, message: string): string {
  return `https://wa.me/${normalizePhoneNumber(phoneDigits)}?text=${encodeURIComponent(message)}`;
}

function formatCurrencyInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatEstimatedAmountLabel(enquiry: EnquiryRecord): string {
  const hasCustom = enquiry.selected_services.some((s) => s.isCustomPrice);
  if (hasCustom && enquiry.pricing.estimatedTotal === 0) {
    return "Price based on project (Custom Quote)";
  }
  if (hasCustom) {
    return `${formatCurrencyInr(enquiry.pricing.estimatedTotal)} + Custom Quote`;
  }
  return formatCurrencyInr(enquiry.pricing.estimatedTotal);
}

export function formatStudentConfirmationText(enquiry: EnquiryRecord): string {
  const servicesList = enquiry.selected_services
    .map(
      (s) =>
        `- ${s.name} (${s.isCustomPrice ? s.priceLabel || "Price based on project" : formatCurrencyInr(s.startingPrice)})`
    )
    .join("\n");

  return [
    `Hello ${enquiry.personal_info.studentName},`,
    ``,
    `Thank you for submitting your project enquiry on CampusCraft.`,
    ``,
    `Enquiry ID: ${enquiry.enquiry_id}`,
    `Project Title: ${enquiry.project_info.projectTitle}`,
    `Selected Services:`,
    servicesList,
    `Estimated Price: ${formatEstimatedAmountLabel(enquiry)} (Estimate only; final price confirmed after review)`,
    ``,
    `To confirm your enquiry so our coordinator can contact you, tap "Confirm Enquiry" or reply with:`,
    `CONFIRM ${enquiry.enquiry_id}`,
  ].join("\n");
}

export function formatAdminConfirmedNotificationText(enquiry: EnquiryRecord): string {
  const servicesList = enquiry.selected_services.map((s) => `- ${s.name}`).join("\n");

  return [
    `NEW PROJECT ENQUIRY CONFIRMED`,
    ``,
    `Enquiry ID: ${enquiry.enquiry_id}`,
    `Student: ${enquiry.personal_info.studentName}`,
    `College: ${enquiry.personal_info.collegeName}`,
    `Department: ${enquiry.personal_info.department}`,
    `Project: ${enquiry.project_info.projectTitle}`,
    ``,
    `Requested Services:`,
    servicesList,
    ``,
    `Estimated Amount: ${formatEstimatedAmountLabel(enquiry)}`,
    ``,
    `WhatsApp Number: ${enquiry.personal_info.whatsappNumber}`,
    ``,
    `Project Description: ${enquiry.project_info.projectDescription}`,
    ``,
    `Sign in to the CampusCraft admin console to inspect uploaded templates.`,
  ].join("\n");
}

export async function sendMetaCloudApiMessage(payload: Record<string, unknown>): Promise<{
  ok: boolean;
  messageId?: string;
  error?: string;
}> {
  const version = Deno.env.get("WHATSAPP_API_VERSION") || "v21.0";
  const phoneNumberId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") || "";
  const accessToken = Deno.env.get("WHATSAPP_ACCESS_TOKEN") || "";

  if (!phoneNumberId || !accessToken) {
    return { ok: false, error: "Cloud API credentials not configured" };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        ...payload,
      }),
    });

    const data = (await res.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return { ok: false, error: data.error?.message || `Meta API HTTP ${res.status}` };
    }
    return { ok: true, messageId: data.messages?.[0]?.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to reach Meta WhatsApp Cloud API",
    };
  }
}

export async function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): Promise<boolean> {
  const appSecret = Deno.env.get("WHATSAPP_APP_SECRET") || "";
  if (!appSecret) {
    return false;
  }
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const expected = `sha256=${expectedHex}`;

  if (expected.length !== signatureHeader.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ signatureHeader.charCodeAt(i);
  }
  return diff === 0;
}
