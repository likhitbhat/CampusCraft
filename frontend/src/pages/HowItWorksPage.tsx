import { ArrowRight, CheckCircle, WhatsappLogo } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { usePageMeta } from "@/lib/usePageMeta";

const steps = [
  "Visit CampusCraft and explore available documentation services and starting prices.",
  "Select one or more services (PPTs, Project/Internship Reports, Synopsis, Abstract, UML Diagrams, or Project Building).",
  "Complete the multi-step submission form and upload your college templates, drafts, or source code ZIP.",
  "Review your dynamically calculated service price — fixed-price orders support instant Razorpay UPI/card checkout.",
  "Submit your enquiry so CampusCraft generates a unique Enquiry ID (such as CC-2026-001) and stores your files privately.",
  "Pay immediately online (or request a custom quotation for Project Building, or confirm via WhatsApp).",
  "Confirm your enquiry via WhatsApp. Only a verified WhatsApp webhook confirmation marks it Confirmed.",
  "Once confirmed, our administrator immediately receives a complete WhatsApp alert.",
  "Our coordinator personally contacts you on WhatsApp or phone to discuss requirements and finalize pricing.",
  "Track progress from your Student Dashboard and download deliverables once completed.",
];

export function HowItWorksPage() {
  usePageMeta({
    title: "How It Works | CampusCraft",
    description:
      "See CampusCraft's 10-step project submission, WhatsApp Business Cloud API confirmation, and personal coordinator workflow.",
    path: "/how-it-works",
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="space-y-2 border-b border-[#1f1b16]/10 pb-8">
        <p className="font-mono text-xs text-[#8f6214] tabular">03 · End-to-end workflow</p>
        <h1 className="font-display heading-2 text-[#1f1b16]">How CampusCraft works</h1>
        <p className="body-3 text-[#5e554a] max-w-2xl">
          Every enquiry follows a clear 10-step workflow powered by Meta WhatsApp Business Cloud
          API confirmations and personal coordinator review.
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

      <div className="rounded-2xl border border-[#15803d]/20 bg-[#fdfbf7] p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="flex items-center gap-2 font-medium text-[#1f1b16]">
            <WhatsappLogo size={18} className="text-[#15803d]" />
            <span>Verified WhatsApp confirmation guarantee</span>
          </p>
          <p className="body-6 text-[#5e554a]">
            We never mark an enquiry confirmed just because a link was opened. Status transitions
            only when WhatsApp delivers your confirmation reply to our webhook.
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
