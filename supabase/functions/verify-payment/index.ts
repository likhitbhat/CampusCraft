import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyHmacSha256Hex } from "../_shared/crypto.ts";
import { finalizeVerifiedPayment } from "../_shared/notifyAdmin.ts";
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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const rzpKeyId = Deno.env.get("RAZORPAY_KEY_ID") || "";
    const rzpKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET") || "";

    if (!rzpKeyId || !rzpKeySecret) {
      return new Response(JSON.stringify({ error: "Payment gateway secret not configured" }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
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

    let body: {
      enquiryId?: string;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };
    try {
      body = (await req.json()) as typeof body;
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const enquiryId = body.enquiryId?.trim().toUpperCase() || "";
    const orderId = body.razorpay_order_id?.trim() || "";
    const paymentId = body.razorpay_payment_id?.trim() || "";
    const signature = body.razorpay_signature?.trim() || "";

    if (!/^CC-\d{4}-\d{3,}$/.test(enquiryId) || !orderId || !paymentId || !signature) {
      return new Response(JSON.stringify({ error: "Missing required payment verification parameters" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: txRow, error: txErr } = await adminClient
      .from("payment_transactions")
      .select("*")
      .eq("razorpay_order_id", orderId)
      .single();

    if (txErr || !txRow) {
      return new Response(JSON.stringify({ error: "Payment order not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (txRow.student_id !== user.id || txRow.enquiry_id !== enquiryId) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const validSig = await verifyHmacSha256Hex(rzpKeySecret, `${orderId}|${paymentId}`, signature);
    if (!validSig) {
      return new Response(JSON.stringify({ error: "Invalid payment signature" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch authoritative payment state from Razorpay REST API
    const basicAuth = btoa(`${rzpKeyId}:${rzpKeySecret}`);
    const pmtRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    const pmtData = (await pmtRes.json()) as {
      id?: string;
      order_id?: string;
      status?: string;
      amount?: number;
      currency?: string;
      method?: string;
    };

    if (!pmtRes.ok || pmtData.order_id !== orderId) {
      return new Response(JSON.stringify({ error: "Payment verification mismatch with gateway" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (Number(pmtData.amount || 0) !== Number(txRow.amount_paise) || pmtData.currency !== "INR") {
      return new Response(JSON.stringify({ error: "Paid amount does not match order amount" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let gatewayStatus = pmtData.status || "";
    if (gatewayStatus === "authorized") {
      const capRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${basicAuth}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ amount: txRow.amount_paise, currency: "INR" }),
        }
      );
      if (capRes.ok) {
        const capData = (await capRes.json()) as { status?: string };
        gatewayStatus = capData.status || "captured";
      }
    }

    if (gatewayStatus !== "captured") {
      return new Response(
        JSON.stringify({ error: `Payment status is ${gatewayStatus || "pending"}, not captured yet` }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const finalized = await finalizeVerifiedPayment(adminClient, {
      orderId,
      paymentId,
      signature,
      amountPaise: Number(pmtData.amount),
      method: pmtData.method,
      source: "verify_payment",
    });

    return new Response(
      JSON.stringify({
        verified: true,
        alreadyCaptured: finalized.alreadyCaptured,
        receiptNumber: finalized.receiptNumber,
        paymentId,
        enquiry: finalized.enquiry,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(JSON.stringify({ error: "Unexpected error verifying payment" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
