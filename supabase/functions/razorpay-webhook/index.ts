import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyHmacSha256Hex } from "../_shared/crypto.ts";
import { dispatchAdminNotifications, finalizeVerifiedPayment } from "../_shared/notifyAdmin.ts";
import { EnquiryRecord } from "../_shared/whatsapp.ts";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        method?: string;
        error_description?: string;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
      };
    };
  };
}

const DEFAULT_APP_URL = "https://campuscraft-puce.vercel.app";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET") || "";
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  const valid = await verifyHmacSha256Hex(webhookSecret, rawBody, signature);
  if (!valid) {
    return new Response(JSON.stringify({ error: "Invalid Razorpay webhook signature" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: RazorpayWebhookPayload;
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookPayload;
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
  const eventId = req.headers.get("x-razorpay-event-id") || undefined;
  const eventName = body.event || "";

  try {
    if (eventName === "payment.captured" || eventName === "order.paid") {
      const pmt = body.payload?.payment?.entity;
      if (pmt?.order_id && pmt?.id && pmt?.amount) {
        const result = await finalizeVerifiedPayment(adminClient, {
          orderId: pmt.order_id,
          paymentId: pmt.id,
          amountPaise: Number(pmt.amount),
          method: pmt.method,
          rawEventId: eventId,
          source: "razorpay_webhook",
        });
        return new Response(
          JSON.stringify({
            received: true,
            event: eventName,
            enquiryId: result.enquiry.enquiry_id,
            alreadyCaptured: result.alreadyCaptured,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
    }

    if (eventName === "payment.failed") {
      const pmt = body.payload?.payment?.entity;
      if (pmt?.order_id) {
        const { data: txRow } = await adminClient
          .from("payment_transactions")
          .select("*")
          .eq("razorpay_order_id", pmt.order_id)
          .maybeSingle();

        if (txRow && txRow.status !== "captured") {
          const reason = pmt.error_description || "Payment attempt failed";
          await adminClient
            .from("payment_transactions")
            .update({
              razorpay_payment_id: pmt.id || txRow.razorpay_payment_id,
              status: "failed",
              method: pmt.method || null,
              raw_event_id: eventId || null,
              error_reason: reason,
            })
            .eq("id", txRow.id);

          const { data: enqData } = await adminClient
            .from("enquiries")
            .select("*")
            .eq("enquiry_id", txRow.enquiry_id)
            .maybeSingle();

          const enquiry = enqData as EnquiryRecord | null;
          if (enquiry && enquiry.payment_status !== "paid") {
            await adminClient
              .from("enquiries")
              .update({ payment_status: "failed" })
              .eq("enquiry_id", enquiry.enquiry_id);

            const amountInr = Math.round(Number(txRow.amount_paise) / 100);
            await dispatchAdminNotifications(adminClient, {
              type: "payment_failed",
              enquiryId: enquiry.enquiry_id,
              title: `Payment Failed (${enquiry.enquiry_id})`,
              message: `${enquiry.personal_info.studentName}'s ₹${amountInr.toLocaleString("en-IN")} payment attempt failed: ${reason}`,
              emailSubject: `[CampusCraft] Payment Failed — ${enquiry.enquiry_id}`,
              emailRows: [
                { label: "Enquiry ID", value: enquiry.enquiry_id },
                { label: "Student", value: enquiry.personal_info.studentName },
                { label: "WhatsApp", value: enquiry.personal_info.whatsappNumber },
                { label: "Amount", value: `₹${amountInr.toLocaleString("en-IN")} INR` },
                { label: "Reason", value: reason },
              ],
              whatsappText: [
                `PAYMENT FAILED (${enquiry.enquiry_id})`,
                `Student: ${enquiry.personal_info.studentName} (${enquiry.personal_info.whatsappNumber})`,
                `Amount: ₹${amountInr.toLocaleString("en-IN")}`,
                `Reason: ${reason}`,
              ].join("\n"),
              adminCtaUrl: `${DEFAULT_APP_URL}/admin/enquiries?open=${enquiry.enquiry_id}`,
              metadata: { orderId: pmt.order_id, paymentId: pmt.id, reason },
            });
          }
        }
      }
    }

    if (eventName === "refund.processed") {
      const ref = body.payload?.refund?.entity;
      if (ref?.payment_id) {
        const { data: txRow } = await adminClient
          .from("payment_transactions")
          .select("id, enquiry_id")
          .eq("razorpay_payment_id", ref.payment_id)
          .maybeSingle();

        if (txRow) {
          await adminClient
            .from("payment_transactions")
            .update({ status: "refunded", raw_event_id: eventId || null })
            .eq("id", txRow.id);
          await adminClient
            .from("enquiries")
            .update({ payment_status: "refunded" })
            .eq("enquiry_id", txRow.enquiry_id);
        }
      }
    }

    return new Response(JSON.stringify({ received: true, event: eventName }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Webhook processing error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
