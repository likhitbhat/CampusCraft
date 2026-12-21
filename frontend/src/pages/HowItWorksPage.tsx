import { ArrowRight, CheckCircle, CreditCard } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { usePageMeta } from "@/lib/usePageMeta";

const steps = [
  "Visit CampusCraft and explore available documentation services and transparent starting prices.",
  "Select one or more services (PPTs, Project/Internship Reports, Synopsis, Abstract, or custom Project Building).",
  "Complete the multi-step submission form and upload your college templates, drafts, or source code ZIP.",
  "Review your dynamically calculated service price — fixed-price orders support instant Razorpay UPI/card checkout.",
  "Submit your enquiry so CampusCraft generates a unique Enquiry ID (such as CC-2026-001) and stores your files privately.",
  "Pay immediately online via UPI, GPay, cards, or netbanking (or await your coordinator quotation for Project Building).",
  "Our payment verification webhook confirms your order, generates an official receipt, and moves your order to Confirmed.",
  "Our administrator immediately receives real-time in-app, email, WhatsApp, and push alerts with your complete submission.",
  "Our coordinator reviews your college template and coordinates any scope clarifications or custom build milestones.",
  "Track live order status and download completed PPTs, reports, or deliverables directly from your Student Dashboard.",
];

export function HowItWorksPage() {
  usePageMeta({
    title: "How It Works | CampusCraft",
    description:
      "See CampusCraft's streamlined project submission, verified Razorpay checkout, and real-time delivery workflow.",
    path: "/how-it-works",
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="space-y-2 border-b border-[#1f1b16]/10 pb-8">
        <p className="font-mono text-xs text-[#8f6214] tabular">03 · End-to-end workflow</p>
        <h1 className="font-display heading-2 text-[#1f1b16]">How CampusCraft works</h1>
        <p className="body-3 text-[#5e554a] max-w-2xl">
          Every project follows a clear 10-step workflow from template upload and server-verified
          online payment to live dashboard delivery.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] divide-y divide-[#1f1b16]/10">
        {steps.map((text, index) => (
          <div key={text} className="flex items-start gap-4 px-5 py-4 sm:px-6">
            <span className="font-mono text-xs font-medium text-[#8f6214] tabular pt-1 w-6 shrink-0">
              {String(index + 1).padStart(2, "0")}
            </span>
            <p className="body-6 text-[#1f1b16]">{text}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[#8f6214]/25 bg-[#fdfbf7] p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="flex items-center gap-2 font-medium text-[#1f1b16]">
            <CreditCard size={18} className="text-[#8f6214]" />
            <span>Server-verified payment &amp; instant admin alerts</span>
          </p>
          <p className="body-6 text-[#5e554a]">
            Orders are marked paid and confirmed only after Razorpay HMAC signature verification and
            gateway capture checks complete server-side, alerting our admin team immediately.
          </p>
        </div>
        <Button asChild variant="navy" className="shrink-0">
          <Link to="/submit">
            <span>Start submission</span>
            <ArrowRight size={16} />
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-2 text-xs text-[#7b7266]">
        <CheckCircle size={16} className="text-[#8f6214]" />
        <span>
          Online payments are verified server-side via Razorpay HMAC signatures and webhooks before
          issuing digital receipts.
        </span>
      </div>
    </div>
  );
}
