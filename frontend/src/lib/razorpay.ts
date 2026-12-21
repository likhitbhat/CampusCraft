export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay checkout is only available in the browser."));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve();
      else {
        scriptPromise = null;
        reject(new Error("Razorpay checkout SDK failed to initialize."));
      }
    };
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load Razorpay checkout script. Check your network or CSP settings."));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export async function openRazorpayCheckout(params: {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency: string;
  enquiryId: string;
  projectTitle: string;
  prefill: {
    name?: string;
    email?: string;
    contact?: string;
  };
}): Promise<RazorpaySuccessPayload> {
  await loadRazorpayCheckoutScript();
  const RazorpayCtor = window.Razorpay;
  if (!RazorpayCtor) {
    throw new Error("Razorpay SDK unavailable.");
  }

  return new Promise<RazorpaySuccessPayload>((resolve, reject) => {
    let settled = false;

    const rzp = new RazorpayCtor({
      key: params.keyId,
      amount: params.amountPaise,
      currency: params.currency || "INR",
      name: "CampusCraft",
      description: `${params.enquiryId} — ${params.projectTitle.slice(0, 80)}`,
      order_id: params.orderId,
      prefill: {
        name: params.prefill.name || "",
        email: params.prefill.email || "",
        contact: params.prefill.contact || "",
      },
      theme: {
        color: "#161923",
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(new Error("Payment window was closed before completing payment."));
          }
        },
      },
      handler: (response: RazorpaySuccessPayload) => {
        if (!settled) {
          settled = true;
          resolve(response);
        }
      },
    });

    rzp.on("payment.failed", (resp) => {
      if (!settled) {
        settled = true;
        reject(
          new Error(
            resp?.error?.description || "Payment was not completed. Please retry with UPI or another method."
          )
        );
      }
    });

    rzp.open();
  });
}
