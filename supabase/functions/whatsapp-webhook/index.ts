import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  buildClickToChatLink,
  EnquiryRecord,
  formatAdminConfirmedNotificationText,
  normalizePhoneNumber,
  phonesMatch,
  sendMetaCloudApiMessage,
  verifyMetaWebhookSignature,
} from "../_shared/whatsapp.ts";

interface MetaWebhookBody {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          id?: string;
          from?: string;
          text?: { body?: string };
          button?: { payload?: string; text?: string };
          interactive?: { button_reply?: { id?: string; title?: string } };
        }>;
      };
    }>;
  }>;
}

Deno.serve(async (req: Request) => {
  // 1. Meta Webhook Verification (GET)
  if (req.method === "GET") {
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    const expectedToken =
      Deno.env.get("WHATSAPP_VERIFY_TOKEN") || "campuscraft_webhook_verify_token";

    if (mode === "subscribe" && token === expectedToken && challenge !== null) {
      return new Response(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }
    return new Response(JSON.stringify({ error: "Webhook verification failed" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 2. Meta HMAC-SHA256 Signature Check
  const rawBody = await req.text();
  const validSig = await verifyMetaWebhookSignature(
    rawBody,
    req.headers.get("x-hub-signature-256")
  );
  if (!validSig) {
    return new Response(JSON.stringify({ error: "Invalid WhatsApp webhook signature" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let payload: MetaWebhookBody;
  try {
    payload = JSON.parse(rawBody) as MetaWebhookBody;
  } catch {
    return new Response(JSON.stringify({ error: "Malformed JSON payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const adminClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
  const adminPhone = Deno.env.get("ADMIN_WHATSAPP_NUMBER") || "+919113872294";

  const processed: Array<{ enquiryId: string; status: string; adminNotified: boolean }> = [];

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const msg of change.value?.messages ?? []) {
        const fromPhone = msg.from ?? "";
        const messageId = msg.id ?? "";
        if (!fromPhone || !messageId) continue;

        let action: "confirm" | "changes" | null = null;
        let enquiryId: string | undefined;

        const buttonId = msg.interactive?.button_reply?.id ?? msg.button?.payload ?? "";
        if (buttonId.startsWith("confirm_")) {
          action = "confirm";
          enquiryId = buttonId.replace("confirm_", "").trim().toUpperCase();
        } else if (buttonId.startsWith("changes_")) {
          action = "changes";
          enquiryId = buttonId.replace("changes_", "").trim().toUpperCase();
        } else {
          const textBody = (msg.text?.body ?? msg.button?.text ?? "").trim();
          const match = textBody.match(/\bCONFIRM\s+(CC-\d{4}-\d{3,})\b/i);
          if (match) {
            action = "confirm";
            enquiryId = match[1].toUpperCase();
          } else if (/^confirm$/i.test(textBody) || /^confirm enquiry$/i.test(textBody)) {
            action = "confirm";
          }
        }

        if (!action) continue;

        let enquiryRow: EnquiryRecord | null = null;
        if (enquiryId) {
          const { data } = await adminClient
            .from("enquiries")
            .select("*")
            .eq("enquiry_id", enquiryId)
            .single();
          enquiryRow = (data as EnquiryRecord) || null;
        } else {
          const { data: candidates } = await adminClient
            .from("enquiries")
            .select("*")
            .in("status", ["Awaiting WhatsApp Confirmation", "Submitted"])
            .order("created_at", { ascending: false })
            .limit(20);
          enquiryRow =
            ((candidates as EnquiryRecord[]) ?? []).find((c) =>
              phonesMatch(c.personal_info.whatsappNumber, fromPhone)
            ) ?? null;
        }

        if (!enquiryRow) continue;
        if (!phonesMatch(enquiryRow.personal_info.whatsappNumber, fromPhone)) continue;

        if (action === "changes") {
          const nextHistory = [
            ...(enquiryRow.status_history || []),
            {
              status: enquiryRow.status,
              note: `Student requested changes via WhatsApp (${fromPhone})`,
              updatedByRole: "whatsapp_webhook",
              updatedAt: new Date().toISOString(),
            },
          ];
          await adminClient
            .from("enquiries")
            .update({ status_history: nextHistory })
            .eq("enquiry_id", enquiryRow.enquiry_id);

          processed.push({
            enquiryId: enquiryRow.enquiry_id,
            status: enquiryRow.status,
            adminNotified: false,
          });
          continue;
        }

        if (
          enquiryRow.status === "Awaiting WhatsApp Confirmation" ||
          enquiryRow.status === "Submitted"
        ) {
          const adminText = formatAdminConfirmedNotificationText(enquiryRow);
          const adminFallbackLink = buildClickToChatLink(adminPhone, adminText);
          const notifyResult = await sendMetaCloudApiMessage({
            to: normalizePhoneNumber(adminPhone),
            type: "text",
            text: { body: adminText },
          });

          const nextWhatsapp = {
            ...(enquiryRow.whatsapp || {}),
            confirmedAt: new Date().toISOString(),
            confirmedByPhone: fromPhone,
            webhookMessageId: messageId,
            adminNotifiedAt: notifyResult.ok ? new Date().toISOString() : undefined,
            adminMessageId: notifyResult.messageId,
            adminFallbackLink,
            ...(notifyResult.error ? { lastError: notifyResult.error } : {}),
          };

          const nextHistory = [
            ...(enquiryRow.status_history || []),
            {
              status: "Confirmed",
              note: `Confirmed via verified WhatsApp webhook (${fromPhone})`,
              updatedByRole: "whatsapp_webhook",
              updatedAt: new Date().toISOString(),
            },
          ];

          await adminClient
            .from("enquiries")
            .update({
              status: "Confirmed",
              whatsapp: nextWhatsapp,
              status_history: nextHistory,
            })
            .eq("enquiry_id", enquiryRow.enquiry_id);

          processed.push({
            enquiryId: enquiryRow.enquiry_id,
            status: "Confirmed",
            adminNotified: notifyResult.ok,
          });
        }
      }
    }
  }

  return new Response(JSON.stringify({ received: true, processed }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
