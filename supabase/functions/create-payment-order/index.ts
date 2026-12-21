import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { EnquiryRecord, getCorsHeaders, isOriginAllowed } from "../_shared/whatsapp.ts";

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
    const rzpKeyId = Deno.env.get("RAZORPAY_KEY_ID") || "";
    const rzpKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET") || "";

    if (!rzpKeyId || !rzpKeySecret) {
      return new Response(
        JSON.stringify({
          error: "Online payment gateway is not configured yet. Please contact support or confirm on WhatsApp.",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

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

    let body: { enquiryId?: string };
    try {
      body = (await req.json()) as { enquiryId?: string };
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rawId = body.enquiryId?.trim().toUpperCase() || "";
    if (!/^CC-\d{4}-\d{3,}$/.test(rawId)) {
      return new Response(JSON.stringify({ error: "Valid enquiryId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: enqData, error: fetchErr } = await adminClient
      .from("enquiries")
      .select("*")
      .eq("enquiry_id", rawId)
      .single();

    if (fetchErr || !enqData) {
      return new Response(JSON.stringify({ error: "Enquiry not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const enquiry = enqData as EnquiryRecord;
    if (enquiry.student_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (enquiry.status === "Cancelled") {
      return new Response(JSON.stringify({ error: "Cannot pay for a cancelled enquiry" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (enquiry.payment_status === "paid") {
      return new Response(JSON.stringify({ error: "This enquiry has already been paid" }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Authoritative server-side amount calculation
    let payableInr = 0;
    const explicitQuote = enquiry.pricing?.finalQuote ?? enquiry.pricing?.customQuote;
    if (typeof explicitQuote === "number" && explicitQuote > 0) {
      payableInr = explicitQuote;
    } else {
      const hasCustomService = enquiry.selected_services.some((s) => s.isCustomPrice);
      if (hasCustomService) {
        return new Response(
          JSON.stringify({
            error:
              "Custom-priced orders require an administrator quotation before online payment. Your enquiry has been shared for review.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const serviceIds = enquiry.selected_services.map((s) => s.serviceId).filter(Boolean);
      const { data: svcRows } = await adminClient
        .from("services")
        .select("starting_price, is_custom_price")
        .in("id", serviceIds)
        .eq("is_active", true);

      if (svcRows && svcRows.length > 0) {
        const customFound = svcRows.some((s: { is_custom_price?: boolean }) => s.is_custom_price);
        if (customFound) {
          return new Response(
            JSON.stringify({
              error: "Custom-priced orders require an administrator quotation before online payment.",
            }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        payableInr = svcRows.reduce(
          (acc: number, s: { starting_price: number }) => acc + Number(s.starting_price || 0),
          0
        );
      } else {
        payableInr = Number(enquiry.pricing?.estimatedTotal || 0);
      }
    }

    const amountPaise = Math.round(payableInr * 100);
    if (amountPaise < 100) {
      return new Response(
        JSON.stringify({ error: "Payable amount must be at least ₹1 INR" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Reuse recent unpaid Razorpay order if amount matches (prevents duplicate orders on retry)
    const twentyMinsAgo = new Date(Date.now() - 20 * 60_000).toISOString();
    const { data: existingTx } = await adminClient
      .from("payment_transactions")
      .select("razorpay_order_id, amount_paise, currency")
      .eq("enquiry_id", enquiry.enquiry_id)
      .eq("status", "created")
      .eq("amount_paise", amountPaise)
      .gte("created_at", twentyMinsAgo)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingTx?.razorpay_order_id) {
      return new Response(
        JSON.stringify({
          orderId: existingTx.razorpay_order_id,
          amountPaise: existingTx.amount_paise,
          currency: existingTx.currency || "INR",
          keyId: rzpKeyId,
          enquiryId: enquiry.enquiry_id,
          prefill: {
            name: enquiry.personal_info.studentName,
            email: enquiry.personal_info.email,
            contact: enquiry.personal_info.whatsappNumber,
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const basicAuth = btoa(`${rzpKeyId}:${rzpKeySecret}`);
    const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `${enquiry.enquiry_id}-${Date.now().toString(36).slice(-5)}`.slice(0, 40),
        notes: {
          enquiryId: enquiry.enquiry_id,
          studentId: user.id,
          projectTitle: enquiry.project_info.projectTitle.slice(0, 120),
        },
      }),
    });

    const orderJson = (await orderRes.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };

    if (!orderRes.ok || !orderJson.id) {
      return new Response(
        JSON.stringify({
          error: orderJson.error?.description || "Unable to create payment order with Razorpay",
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await adminClient.from("payment_transactions").insert({
      enquiry_id: enquiry.enquiry_id,
      student_id: user.id,
      gateway: "razorpay",
      razorpay_order_id: orderJson.id,
      amount_paise: amountPaise,
      currency: "INR",
      status: "created",
    });

    await adminClient
      .from("enquiries")
      .update({
        payable_amount_paise: amountPaise,
        payment_status: "pending",
      })
      .eq("enquiry_id", enquiry.enquiry_id);

    return new Response(
      JSON.stringify({
        orderId: orderJson.id,
        amountPaise,
        currency: "INR",
        keyId: rzpKeyId,
        enquiryId: enquiry.enquiry_id,
        prefill: {
          name: enquiry.personal_info.studentName,
          email: enquiry.personal_info.email,
          contact: enquiry.personal_info.whatsappNumber,
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(JSON.stringify({ error: "Unexpected error creating payment order" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
