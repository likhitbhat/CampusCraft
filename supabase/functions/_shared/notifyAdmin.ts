import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { escapeHtml } from "./crypto.ts";
import { EnquiryRecord, normalizePhoneNumber, sendMetaCloudApiMessage } from "./whatsapp.ts";

export type AdminNotificationType =
  | "payment_captured"
  | "payment_failed"
  | "enquiry_submitted"
  | "contact_message"
  | "whatsapp_confirmed";

interface ChannelResult {
  channel: "in_app" | "email_admin" | "email_student" | "whatsapp_admin" | "telegram" | "webhook";
  status: "sent" | "skipped" | "failed";
  providerMessageId?: string;
  errorMessage?: string;
}

export interface NotifyAdminInput {
  type: AdminNotificationType;
  enquiryId?: string | null;
  title: string;
  message: string;
  emailSubject: string;
  emailRows: Array<{ label: string; value: string }>;
  whatsappText: string;
  metadata?: Record<string, unknown>;
  adminCtaUrl?: string;
}

const DEFAULT_APP_URL = "https://campuscraft-puce.vercel.app";

export async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ ok: boolean; skipped?: boolean; messageId?: string; error?: string }> {
  const apiKey = Deno.env.get("RESEND_API_KEY") || "";
  if (!apiKey) {
    return { ok: false, skipped: true, error: "RESEND_API_KEY not configured" };
  }
  const from = Deno.env.get("RESEND_FROM_EMAIL") || "CampusCraft <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      }),
    });

    const data = (await res.json()) as { id?: string; message?: string };
    if (!res.ok) {
      return { ok: false, error: data.message || `Resend HTTP ${res.status}` };
    }
    return { ok: true, messageId: data.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to call Resend API",
    };
  }
}

function buildAdminEmailHtml(input: NotifyAdminInput): string {
  const ctaUrl = input.adminCtaUrl || `${DEFAULT_APP_URL}/admin/enquiries`;
  const rowsHtml = input.emailRows
    .map(
      (r) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;color:#5e554a;font-size:13px;width:180px;">${escapeHtml(r.label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;color:#1f1b16;font-size:13px;font-weight:500;">${escapeHtml(r.value)}</td>
        </tr>`
    )
    .join("");

  return `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f7f4ee;padding:24px;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e7e0d4;border-radius:12px;overflow:hidden;">
      <div style="background:#161923;padding:20px 24px;color:#f4efe6;">
        <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#d9aa5b;">CampusCraft Operations Alert</div>
        <h2 style="margin:6px 0 0;font-size:20px;font-weight:600;">${escapeHtml(input.title)}</h2>
      </div>
      <div style="padding:20px 24px;">
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#5e554a;">${escapeHtml(input.message)}</p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #e7e0d4;border-radius:8px;overflow:hidden;">
          ${rowsHtml}
        </table>
        <div style="margin-top:20px;">
          <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#161923;color:#f4efe6;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;">
            Open Admin Console
          </a>
        </div>
      </div>
    </div>
  </div>`;
}

async function sendTelegramAlert(text: string): Promise<ChannelResult> {
  const botToken = Deno.env.get("ADMIN_TELEGRAM_BOT_TOKEN") || "";
  const chatId = Deno.env.get("ADMIN_TELEGRAM_CHAT_ID") || "";
  if (!botToken || !chatId) {
    return {
      channel: "telegram",
      status: "skipped",
      errorMessage: "ADMIN_TELEGRAM_BOT_TOKEN or ADMIN_TELEGRAM_CHAT_ID not configured",
    };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      result?: { message_id?: number };
      description?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        channel: "telegram",
        status: "failed",
        errorMessage: data.description || `Telegram HTTP ${res.status}`,
      };
    }
    return {
      channel: "telegram",
      status: "sent",
      providerMessageId: String(data.result?.message_id ?? ""),
    };
  } catch (err) {
    return {
      channel: "telegram",
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "Telegram send error",
    };
  }
}

async function sendAlertWebhook(input: NotifyAdminInput): Promise<ChannelResult> {
  const webhookUrl = (Deno.env.get("ADMIN_ALERT_WEBHOOK_URL") || "").trim();
  if (!webhookUrl) {
    return {
      channel: "webhook",
      status: "skipped",
      errorMessage: "ADMIN_ALERT_WEBHOOK_URL not configured",
    };
  }

  // Strictly block non-HTTPS or private/loopback hostnames to mitigate SSRF
  let parsed: URL;
  try {
    parsed = new URL(webhookUrl);
  } catch {
    return { channel: "webhook", status: "failed", errorMessage: "Invalid webhook URL format" };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    parsed.protocol !== "https:" ||
    host === "localhost" ||
    host.startsWith("127.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host === "169.254.169.254"
  ) {
    return {
      channel: "webhook",
      status: "failed",
      errorMessage: "Webhook URL rejected by egress policy",
    };
  }

  try {
    const res = await fetch(parsed.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `${input.title}\n${input.message}`,
        content: `**${input.title}**\n${input.message}`,
        type: input.type,
        enquiryId: input.enquiryId ?? null,
        metadata: input.metadata ?? {},
      }),
    });
    if (!res.ok) {
      return { channel: "webhook", status: "failed", errorMessage: `Webhook HTTP ${res.status}` };
    }
    return { channel: "webhook", status: "sent" };
  } catch (err) {
    return {
      channel: "webhook",
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "Webhook delivery failed",
    };
  }
}

export async function dispatchAdminNotifications(
  adminClient: SupabaseClient,
  input: NotifyAdminInput
): Promise<{ notificationId: string | null; deliveries: ChannelResult[] }> {
  const { data: notifRow, error: notifErr } = await adminClient
    .from("admin_notifications")
    .insert({
      type: input.type,
      enquiry_id: input.enquiryId ?? null,
      title: input.title,
      message: input.message,
      metadata: input.metadata ?? {},
    })
    .select("id")
    .single();

  if (notifErr || !notifRow) {
    return {
      notificationId: null,
      deliveries: [
        {
          channel: "in_app",
          status: "failed",
          errorMessage: notifErr?.message || "Failed to insert admin_notifications",
        },
      ],
    };
  }

  const notificationId = notifRow.id as string;
  const adminEmail = Deno.env.get("ADMIN_EMAIL") || "bhatlikhit297@gmail.com";
  const adminPhone = Deno.env.get("ADMIN_WHATSAPP_NUMBER") || "+919113872294";

  const [emailRes, waRes, tgRes, whRes] = await Promise.allSettled([
    sendResendEmail({
      to: adminEmail,
      subject: input.emailSubject,
      html: buildAdminEmailHtml(input),
    }),
    sendMetaCloudApiMessage({
      to: normalizePhoneNumber(adminPhone),
      type: "text",
      text: { body: input.whatsappText },
    }),
    sendTelegramAlert(`${input.title}\n\n${input.whatsappText}`),
    sendAlertWebhook(input),
  ]);

  const deliveries: ChannelResult[] = [{ channel: "in_app", status: "sent" }];

  if (emailRes.status === "fulfilled") {
    const r = emailRes.value;
    deliveries.push({
      channel: "email_admin",
      status: r.ok ? "sent" : r.skipped ? "skipped" : "failed",
      providerMessageId: r.messageId,
      errorMessage: r.error,
    });
  } else {
    deliveries.push({ channel: "email_admin", status: "failed", errorMessage: "Email task rejected" });
  }

  if (waRes.status === "fulfilled") {
    const r = waRes.value;
    const isSkipped = !r.ok && r.error === "Cloud API credentials not configured";
    deliveries.push({
      channel: "whatsapp_admin",
      status: r.ok ? "sent" : isSkipped ? "skipped" : "failed",
      providerMessageId: r.messageId,
      errorMessage: r.error,
    });
  } else {
    deliveries.push({
      channel: "whatsapp_admin",
      status: "failed",
      errorMessage: "WhatsApp task rejected",
    });
  }

  deliveries.push(
    tgRes.status === "fulfilled"
      ? tgRes.value
      : { channel: "telegram", status: "failed", errorMessage: "Telegram task rejected" }
  );

  deliveries.push(
    whRes.status === "fulfilled"
      ? whRes.value
      : { channel: "webhook", status: "failed", errorMessage: "Webhook task rejected" }
  );

  await adminClient.from("notification_deliveries").insert(
    deliveries.map((d) => ({
      notification_id: notificationId,
      channel: d.channel,
      status: d.status,
      provider_message_id: d.providerMessageId ?? null,
      error_message: d.errorMessage ?? null,
    }))
  );

  return { notificationId, deliveries };
}

export async function sendStudentReceiptEmail(params: {
  adminClient: SupabaseClient;
  notificationId?: string | null;
  studentEmail: string;
  studentName: string;
  enquiryId: string;
  projectTitle: string;
  amountInr: number;
  receiptNumber: string;
  paymentId: string;
  method?: string;
}): Promise<void> {
  const appUrl = Deno.env.get("APP_URL") || DEFAULT_APP_URL;
  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f7f4ee;padding:24px;">
    <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e7e0d4;border-radius:12px;overflow:hidden;">
      <div style="background:#161923;padding:20px 24px;color:#f4efe6;">
        <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#d9aa5b;">Payment Receipt</div>
        <h2 style="margin:6px 0 0;font-size:20px;">Thank you, ${escapeHtml(params.studentName)}</h2>
      </div>
      <div style="padding:20px 24px;color:#1f1b16;font-size:14px;line-height:1.6;">
        <p style="margin:0 0 14px;color:#5e554a;">We received your verified online payment for <strong>${escapeHtml(params.projectTitle)}</strong>.</p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #e7e0d4;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;color:#5e554a;">Enquiry ID</td><td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;font-weight:600;">${escapeHtml(params.enquiryId)}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;color:#5e554a;">Receipt Number</td><td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;font-weight:600;">${escapeHtml(params.receiptNumber)}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;color:#5e554a;">Amount Paid</td><td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;font-weight:600;">₹${params.amountInr.toLocaleString("en-IN")} INR</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;color:#5e554a;">Transaction ID</td><td style="padding:8px 12px;border-bottom:1px solid #e7e0d4;font-family:monospace;">${escapeHtml(params.paymentId)}</td></tr>
          <tr><td style="padding:8px 12px;color:#5e554a;">Payment Method</td><td style="padding:8px 12px;text-transform:uppercase;">${escapeHtml(params.method || "Online")}</td></tr>
        </table>
        <div style="margin-top:20px;">
          <a href="${escapeHtml(`${appUrl}/enquiries/${params.enquiryId}`)}" style="display:inline-block;background:#8f6214;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;">
            View Enquiry & Receipt
          </a>
        </div>
      </div>
    </div>
  </div>`;

  const res = await sendResendEmail({
    to: params.studentEmail,
    subject: `[CampusCraft] Payment Receipt ${params.receiptNumber} (${params.enquiryId})`,
    html,
  });

  if (params.notificationId) {
    await params.adminClient.from("notification_deliveries").insert({
      notification_id: params.notificationId,
      channel: "email_student",
      status: res.ok ? "sent" : res.skipped ? "skipped" : "failed",
      provider_message_id: res.messageId ?? null,
      error_message: res.error ?? null,
    });
  }
}

export async function finalizeVerifiedPayment(
  adminClient: SupabaseClient,
  params: {
    orderId: string;
    paymentId: string;
    signature?: string;
    amountPaise: number;
    method?: string;
    rawEventId?: string;
    source: "verify_payment" | "razorpay_webhook";
  }
): Promise<{ alreadyCaptured: boolean; enquiry: EnquiryRecord; receiptNumber: string }> {
  const { data: txRow, error: txErr } = await adminClient
    .from("payment_transactions")
    .select("*")
    .eq("razorpay_order_id", params.orderId)
    .single();

  if (txErr || !txRow) {
    throw new Error("Payment transaction not found for order");
  }

  const { data: enqData, error: enqErr } = await adminClient
    .from("enquiries")
    .select("*")
    .eq("enquiry_id", txRow.enquiry_id)
    .single();

  if (enqErr || !enqData) {
    throw new Error("Associated enquiry not found");
  }

  const enquiry = enqData as EnquiryRecord;
  const receiptNumber =
    enquiry.receipt_number ||
    txRow.receipt_number ||
    `CCR-${enquiry.enquiry_id.replace(/^CC-/i, "")}`;

  // Idempotency guard: if already captured with this payment ID & enquiry paid, return immediately
  if (
    txRow.status === "captured" &&
    enquiry.payment_status === "paid" &&
    (txRow.razorpay_payment_id === params.paymentId || !params.paymentId)
  ) {
    return { alreadyCaptured: true, enquiry, receiptNumber };
  }

  const nowIso = new Date().toISOString();
  const safeMethod =
    params.method && ["upi", "card", "netbanking", "wallet"].includes(params.method.toLowerCase())
      ? params.method.toLowerCase()
      : null;

  await adminClient
    .from("payment_transactions")
    .update({
      razorpay_payment_id: params.paymentId,
      ...(params.signature ? { razorpay_signature: params.signature } : {}),
      status: "captured",
      method: safeMethod,
      receipt_number: receiptNumber,
      ...(params.rawEventId ? { raw_event_id: params.rawEventId } : {}),
    })
    .eq("id", txRow.id);

  const newPaidPaise = Math.max(Number(enquiry.paid_amount_paise || 0), params.amountPaise);
  const payablePaise = Math.max(Number(enquiry.payable_amount_paise || 0), params.amountPaise);
  const nextPaymentStatus = newPaidPaise >= payablePaise ? "paid" : "partially_paid";

  const promotableStatuses = ["Draft", "Submitted", "Awaiting WhatsApp Confirmation"];
  const nextEnquiryStatus = promotableStatuses.includes(enquiry.status)
    ? "Confirmed"
    : enquiry.status;

  const amountInr = Math.round(params.amountPaise / 100);
  const nextHistory = [
    ...(enquiry.status_history || []),
    {
      status: nextEnquiryStatus,
      note: `Verified Razorpay payment ₹${amountInr.toLocaleString("en-IN")} captured (${params.paymentId}, Receipt ${receiptNumber}) via ${params.source}`,
      updatedByRole: "payment_gateway",
      updatedAt: nowIso,
    },
  ];

  const { data: updatedEnq, error: updErr } = await adminClient
    .from("enquiries")
    .update({
      payment_status: nextPaymentStatus,
      paid_amount_paise: newPaidPaise,
      payment_verified_at: enquiry.payment_verified_at || nowIso,
      receipt_number: receiptNumber,
      status: nextEnquiryStatus,
      status_history: nextHistory,
    })
    .eq("enquiry_id", enquiry.enquiry_id)
    .select("*")
    .single();

  if (updErr || !updatedEnq) {
    throw new Error(updErr?.message || "Failed to update enquiry payment status");
  }

  const finalEnquiry = updatedEnq as EnquiryRecord;
  const serviceNames = finalEnquiry.selected_services.map((s) => s.name).join(", ");
  const filesCount = Array.isArray(finalEnquiry.files) ? finalEnquiry.files.length : 0;

  const { notificationId } = await dispatchAdminNotifications(adminClient, {
    type: "payment_captured",
    enquiryId: finalEnquiry.enquiry_id,
    title: `Payment Received: ₹${amountInr.toLocaleString("en-IN")} (${finalEnquiry.enquiry_id})`,
    message: `${finalEnquiry.personal_info.studentName} paid ₹${amountInr.toLocaleString("en-IN")} via ${(safeMethod || "online").toUpperCase()} for "${finalEnquiry.project_info.projectTitle}".`,
    emailSubject: `[CampusCraft] Payment Received ₹${amountInr.toLocaleString("en-IN")} — ${finalEnquiry.enquiry_id}`,
    emailRows: [
      { label: "Enquiry ID", value: finalEnquiry.enquiry_id },
      { label: "Receipt Number", value: receiptNumber },
      { label: "Amount Paid", value: `₹${amountInr.toLocaleString("en-IN")} INR` },
      { label: "Payment Method", value: (safeMethod || "Online").toUpperCase() },
      { label: "Razorpay Payment ID", value: params.paymentId },
      { label: "Student", value: finalEnquiry.personal_info.studentName },
      { label: "WhatsApp", value: finalEnquiry.personal_info.whatsappNumber },
      { label: "Email", value: finalEnquiry.personal_info.email },
      { label: "College / Dept", value: `${finalEnquiry.personal_info.collegeName} (${finalEnquiry.personal_info.department})` },
      { label: "Project", value: finalEnquiry.project_info.projectTitle },
      { label: "Services", value: serviceNames },
      { label: "Uploaded Files", value: `${filesCount} file(s)` },
    ],
    whatsappText: [
      `PAYMENT RECEIVED (${finalEnquiry.enquiry_id})`,
      `Receipt: ${receiptNumber}`,
      `Amount: ₹${amountInr.toLocaleString("en-IN")} (${(safeMethod || "online").toUpperCase()})`,
      `Payment ID: ${params.paymentId}`,
      `Student: ${finalEnquiry.personal_info.studentName} (${finalEnquiry.personal_info.whatsappNumber})`,
      `Project: ${finalEnquiry.project_info.projectTitle}`,
      `Services: ${serviceNames}`,
      `Files: ${filesCount}`,
      `Open admin: ${DEFAULT_APP_URL}/admin/enquiries?open=${finalEnquiry.enquiry_id}`,
    ].join("\n"),
    adminCtaUrl: `${DEFAULT_APP_URL}/admin/enquiries?open=${finalEnquiry.enquiry_id}`,
    metadata: {
      amountPaise: params.amountPaise,
      paymentId: params.paymentId,
      orderId: params.orderId,
      receiptNumber,
      method: safeMethod,
      source: params.source,
    },
  });

  if (finalEnquiry.personal_info?.email) {
    await sendStudentReceiptEmail({
      adminClient,
      notificationId,
      studentEmail: finalEnquiry.personal_info.email,
      studentName: finalEnquiry.personal_info.studentName,
      enquiryId: finalEnquiry.enquiry_id,
      projectTitle: finalEnquiry.project_info.projectTitle,
      amountInr,
      receiptNumber,
      paymentId: params.paymentId,
      method: safeMethod || undefined,
    });
  }

  return { alreadyCaptured: false, enquiry: finalEnquiry, receiptNumber };
}
