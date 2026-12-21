import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchAdminNotifications } from "../_shared/notifyAdmin.ts";
import {
  EnquiryRecord,
  formatEstimatedAmountLabel,
  getCorsHeaders,
  isOriginAllowed,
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

    // Cooldown / idempotency guard: only alert admin once per submission
    const adminNotifiedAt = (row.whatsapp as { adminSubmitNotifiedAt?: string })
      ?.adminSubmitNotifiedAt;
    if (adminNotifiedAt) {
      return new Response(JSON.stringify({ enquiry }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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
        {
          label: "College / Dept",
          value: `${row.personal_info.collegeName} (${row.personal_info.department})`,
        },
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

    const updatedWhatsapp = {
      ...(row.whatsapp || {}),
      adminSubmitNotifiedAt: new Date().toISOString(),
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
