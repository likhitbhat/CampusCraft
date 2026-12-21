import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchAdminNotifications } from "../_shared/notifyAdmin.ts";
import {
  buildClickToChatLink,
  EnquiryRecord,
  formatEstimatedAmountLabel,
  formatStudentConfirmationText,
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

    const { enquiryId } = (await req.json()) as { enquiryId?: string };
    if (!enquiryId || !/^CC-\d{4}-\d{3,}$/i.test(enquiryId.trim())) {
      return new Response(JSON.stringify({ error: "Valid enquiryId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: enquiry, error: fetchErr } = await adminClient
      .from("enquiries")
      .select("*")
      .eq("enquiry_id", enquiryId.trim().toUpperCase())
      .single();

    if (fetchErr || !enquiry) {
      return new Response(JSON.stringify({ error: "Enquiry not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const row = enquiry as EnquiryRecord;
    if (row.student_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Cooldown guard: avoid duplicate notification dispatch within 60s
    const sentAtStr = (row.whatsapp as { confirmationSentAt?: string; adminSubmitNotifiedAt?: string })
      ?.adminSubmitNotifiedAt;
    if (sentAtStr && Date.now() - new Date(sentAtStr).getTime() < 60_000) {
      return new Response(JSON.stringify({ enquiry }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const businessNumber = Deno.env.get("WHATSAPP_BUSINESS_NUMBER") || "919113872294";
    const confirmMsg = `CONFIRM ${row.enquiry_id} - Hi CampusCraft, I confirm my project enquiry for "${row.project_info.projectTitle}".`;
    const fallbackLink = buildClickToChatLink(businessNumber, confirmMsg);

    const hasCloudApi = Boolean(
      Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") && Deno.env.get("WHATSAPP_ACCESS_TOKEN")
    );

    let deliveryMode: "cloud_api" | "click_to_chat_fallback" = "click_to_chat_fallback";
    let confirmationSent = false;
    let messageId: string | undefined;
    let lastError: string | undefined;

    if (hasCloudApi) {
      const to = normalizePhoneNumber(row.personal_info.whatsappNumber);
      const templateName = Deno.env.get("WHATSAPP_CONFIRM_TEMPLATE_NAME");
      const lang = Deno.env.get("WHATSAPP_TEMPLATE_LANG") || "en";

      const result = templateName
        ? await sendMetaCloudApiMessage({
            to,
            type: "template",
            template: {
              name: templateName,
              language: { code: lang },
              components: [
                {
                  type: "body",
                  parameters: [
                    { type: "text", text: row.personal_info.studentName },
                    { type: "text", text: row.enquiry_id },
                    { type: "text", text: row.project_info.projectTitle },
                    { type: "text", text: formatEstimatedAmountLabel(row) },
                  ],
                },
              ],
            },
          })
        : await sendMetaCloudApiMessage({
            to,
            type: "interactive",
            interactive: {
              type: "button",
              body: { text: formatStudentConfirmationText(row) },
              footer: { text: "CampusCraft Academic Documentation" },
              action: {
                buttons: [
                  {
                    type: "reply",
                    reply: { id: `confirm_${row.enquiry_id}`, title: "Confirm Enquiry" },
                  },
                  {
                    type: "reply",
                    reply: { id: `changes_${row.enquiry_id}`, title: "Need Changes" },
                  },
                ],
              },
            },
          });

      if (result.ok) {
        deliveryMode = "cloud_api";
        confirmationSent = true;
        messageId = result.messageId;
      } else {
        lastError = result.error;
      }
    }

    // Dispatch multi-channel admin alert on new submission (only once per submission)
    let adminSubmitNotifiedAt = (row.whatsapp as { adminSubmitNotifiedAt?: string })
      ?.adminSubmitNotifiedAt;
    if (!adminSubmitNotifiedAt) {
      const serviceNames = row.selected_services.map((s) => s.name).join(", ");
      const filesCount = Array.isArray(row.files) ? row.files.length : 0;
      const amountLabel = formatEstimatedAmountLabel(row);

      await dispatchAdminNotifications(adminClient, {
        type: "enquiry_submitted",
        enquiryId: row.enquiry_id,
        title: `New Project Enquiry: ${row.enquiry_id}`,
        message: `${row.personal_info.studentName} (${row.personal_info.collegeName}) submitted "${row.project_info.projectTitle}" (${amountLabel}).`,
        emailSubject: `[CampusCraft] New Enquiry ${row.enquiry_id} — ${row.project_info.projectTitle}`,
        emailRows: [
          { label: "Enquiry ID", value: row.enquiry_id },
          { label: "Student", value: row.personal_info.studentName },
          { label: "WhatsApp", value: row.personal_info.whatsappNumber },
          { label: "Email", value: row.personal_info.email },
          { label: "College / Dept", value: `${row.personal_info.collegeName} (${row.personal_info.department})` },
          { label: "Project", value: row.project_info.projectTitle },
          { label: "Selected Services", value: serviceNames },
          { label: "Estimate / Quote", value: amountLabel },
          { label: "Uploaded Files", value: `${filesCount} file(s)` },
        ],
        whatsappText: [
          `NEW ENQUIRY SUBMITTED (${row.enquiry_id})`,
          `Student: ${row.personal_info.studentName} (${row.personal_info.whatsappNumber})`,
          `College: ${row.personal_info.collegeName}`,
          `Project: ${row.project_info.projectTitle}`,
          `Services: ${serviceNames}`,
          `Estimate: ${amountLabel}`,
          `Files: ${filesCount}`,
          `Open admin: ${DEFAULT_APP_URL}/admin/enquiries?open=${row.enquiry_id}`,
        ].join("\n"),
        adminCtaUrl: `${DEFAULT_APP_URL}/admin/enquiries?open=${row.enquiry_id}`,
        metadata: {
          servicesCount: row.selected_services.length,
          filesCount,
          estimatedTotal: row.pricing.estimatedTotal,
          hasCustomPrice: row.selected_services.some((s) => s.isCustomPrice),
        },
      });

      adminSubmitNotifiedAt = new Date().toISOString();
    }

    const updatedWhatsapp = {
      ...(row.whatsapp || {}),
      deliveryMode,
      confirmationSent,
      confirmationSentAt: confirmationSent ? new Date().toISOString() : undefined,
      adminSubmitNotifiedAt,
      messageId,
      fallbackLink,
      lastError,
      linkOpenedCount: Number((row.whatsapp as { linkOpenedCount?: number })?.linkOpenedCount || 0),
    };

    const { data: updated, error: updateErr } = await adminClient
      .from("enquiries")
      .update({ whatsapp: updatedWhatsapp })
      .eq("enquiry_id", row.enquiry_id)
      .select("*")
      .single();

    if (updateErr) {
      return new Response(JSON.stringify({ error: "Failed to persist notification status" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ enquiry: updated }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Unexpected notification service error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
