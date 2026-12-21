import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchAdminNotifications } from "../_shared/notifyAdmin.ts";
import { getCorsHeaders, isOriginAllowed } from "../_shared/whatsapp.ts";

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
    let payload: {
      name?: string;
      email?: string;
      whatsappNumber?: string;
      subject?: string;
      message?: string;
    };
    try {
      payload = (await req.json()) as typeof payload;
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const name = (payload.name || "").trim();
    const email = (payload.email || "").trim().toLowerCase();
    const whatsappNumber = (payload.whatsappNumber || "").trim();
    const subject = (payload.subject || "").trim();
    const message = (payload.message || "").trim();

    if (name.length < 2 || name.length > 120) {
      return new Response(JSON.stringify({ error: "Name must be 2 to 120 characters." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
      return new Response(JSON.stringify({ error: "Please enter a valid email address." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (subject.length < 2 || subject.length > 200) {
      return new Response(JSON.stringify({ error: "Subject must be 2 to 200 characters." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (message.length < 5 || message.length > 4000) {
      return new Response(JSON.stringify({ error: "Message must be 5 to 4000 characters." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Rate-limit: max 5 contact submissions per email within 10 minutes
    const tenMinsAgo = new Date(Date.now() - 10 * 60_000).toISOString();
    const { count: recentCount } = await adminClient
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("email", email)
      .gte("created_at", tenMinsAgo);

    if ((recentCount ?? 0) >= 5) {
      return new Response(
        JSON.stringify({ error: "Too many messages sent recently. Please wait a few minutes." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { error: insertErr } = await adminClient.from("contact_messages").insert({
      name,
      email,
      whatsapp_number: whatsappNumber,
      subject,
      message,
    });

    if (insertErr) {
      return new Response(JSON.stringify({ error: "Unable to save your message." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await dispatchAdminNotifications(adminClient, {
      type: "contact_message",
      enquiryId: null,
      title: `New Contact Message: ${subject}`,
      message: `${name} (${email}) sent: "${message.slice(0, 140)}${message.length > 140 ? "..." : ""}"`,
      emailSubject: `[CampusCraft] Contact Message — ${subject}`,
      emailRows: [
        { label: "From", value: name },
        { label: "Email", value: email },
        { label: "WhatsApp", value: whatsappNumber || "Not provided" },
        { label: "Subject", value: subject },
        { label: "Message", value: message },
      ],
      whatsappText: [
        `NEW CONTACT MESSAGE`,
        `From: ${name} (${email})`,
        `WhatsApp: ${whatsappNumber || "Not provided"}`,
        `Subject: ${subject}`,
        `Message: ${message}`,
      ].join("\n"),
      metadata: { email, whatsappNumber, subject },
    });

    return new Response(
      JSON.stringify({
        message: "Message sent. Our coordinator will reply to your email or WhatsApp shortly.",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(JSON.stringify({ error: "Unexpected error processing contact form." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
