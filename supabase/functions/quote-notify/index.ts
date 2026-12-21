import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { escapeHtml } from "../_shared/crypto.ts";
import { sendResendEmail } from "../_shared/notifyAdmin.ts";
import {
  EnquiryRecord,
  getCorsHeaders,
  isOriginAllowed,
  normalizePhoneNumber,
  sendMetaCloudApiMessage,
} from "../_shared/whatsapp.ts";

const DEFAULT_APP_URL = "https://campuscraft-puce.vercel.app";

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const origin = req.headers.get("Origin");

  if (!isOriginAllowed(origin)) {
    return new Response(JSON.stringify({ error: "Origin not allowed by CORS policy" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authErr,
    } = await userClient.auth.getUser();

    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: profile } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      return new Response(JSON.stringify({ error: "Forbidden: admin role required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { enquiryId } = (await req.json()) as { enquiryId?: string };
    const cleanId = enquiryId?.trim().toUpperCase() || "";
    if (!/^CC-\d{4}-\d{3,}$/.test(cleanId)) {
      return new Response(JSON.stringify({ error: "Valid enquiryId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: enqData, error: fetchErr } = await adminClient
      .from("enquiries")
      .select("*")
      .eq("enquiry_id", cleanId)
      .single();

    if (fetchErr || !enqData) {
      return new Response(JSON.stringify({ error: "Enquiry not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const enquiry = enqData as EnquiryRecord;
    const quotedInr =
      enquiry.pricing.finalQuote ??
      enquiry.pricing.customQuote ??
      enquiry.pricing.estimatedTotal;

    if (!quotedInr || quotedInr <= 0) {
      return new Response(JSON.stringify({ error: "Set a quotation amount greater than ₹0 first." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const appUrl = Deno.env.get("APP_URL") || DEFAULT_APP_URL;
    const payUrl = `${appUrl}/enquiries/${enquiry.enquiry_id}`;

    const [emailRes, waRes] = await Promise.allSettled([
      sendResendEmail({
        to: enquiry.personal_info.email,
        subject: `[CampusCraft] Quotation Ready (₹${quotedInr.toLocaleString("en-IN")}) — ${enquiry.enquiry_id}`,
        html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f7f4ee;padding:24px;">
          <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e7e0d4;border-radius:12px;overflow:hidden;">
            <div style="background:#161923;padding:20px 24px;color:#f4efe6;">
              <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#d9aa5b;">Quotation Ready</div>
              <h2 style="margin:6px 0 0;font-size:20px;">Enquiry ${escapeHtml(enquiry.enquiry_id)}</h2>
            </div>
            <div style="padding:20px 24px;color:#1f1b16;font-size:14px;line-height:1.6;">
              <p>Hi ${escapeHtml(enquiry.personal_info.studentName)},</p>
              <p>Our coordinator has reviewed your requirements for <strong>${escapeHtml(enquiry.project_info.projectTitle)}</strong> and updated your quotation to <strong>₹${quotedInr.toLocaleString("en-IN")} INR</strong>.</p>
              ${enquiry.pricing.quoteNotes ? `<p style="background:#f7f4ee;padding:10px 12px;border-radius:8px;color:#5e554a;">${escapeHtml(enquiry.pricing.quoteNotes)}</p>` : ""}
              <div style="margin-top:20px;">
                <a href="${escapeHtml(payUrl)}" style="display:inline-block;background:#8f6214;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;">
                  Review Quote &amp; Pay Online
                </a>
              </div>
            </div>
          </div>
        </div>`,
      }),
      sendMetaCloudApiMessage({
        to: normalizePhoneNumber(enquiry.personal_info.whatsappNumber),
        type: "text",
        text: {
          body: [
            `Hi ${enquiry.personal_info.studentName}, your quotation for ${enquiry.enquiry_id} (${enquiry.project_info.projectTitle}) is ready: ₹${quotedInr.toLocaleString("en-IN")} INR.`,
            enquiry.pricing.quoteNotes ? `Notes: ${enquiry.pricing.quoteNotes}` : "",
            `Pay securely online via UPI/Card/Netbanking here: ${payUrl}`,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      }),
    ]);

    return new Response(
      JSON.stringify({
        notifiedEmail: emailRes.status === "fulfilled" && emailRes.value.ok,
        notifiedWhatsapp: waRes.status === "fulfilled" && waRes.value.ok,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(JSON.stringify({ error: "Failed to notify student of quotation" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
