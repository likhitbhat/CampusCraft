import { ArrowRight, CheckCircle2, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePageMeta } from "@/lib/usePageMeta";

const steps = [
  "Visit CampusCraft and explore available documentation services and starting prices.",
  "Select one or more services (PPTs, Project/Internship Reports, Synopsis, Abstract, UML Diagrams, or Packages).",
  "Complete the multi-step submission form and upload your college templates, drafts, or source code ZIP.",
  "Review your dynamically calculated estimated service price (no online payment gateway).",
  "Submit your enquiry—CampusCraft generates a unique Enquiry ID (e.g. CC-2026-001) and secures your files.",
  "Receive an automated WhatsApp confirmation message with your Enquiry ID, services, and estimate.",
  "Confirm your enquiry via WhatsApp. Only a verified WhatsApp webhook confirmation marks it Confirmed.",
  "Once confirmed, our administrator immediately receives a complete WhatsApp alert.",
  "Our coordinator personally contacts you on WhatsApp/call to discuss requirements and finalize pricing.",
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
      <div className="space-y-3">
        <Badge variant="cyan">End-to-End Business Workflow</Badge>
        <h1 className="text-4xl font-extrabold text-slate-950">How CampusCraft Works</h1>
        <p className="text-slate-600 max-w-2xl">
          Every enquiry follows a clear 10-step workflow powered by Meta WhatsApp Business Cloud
          API confirmations and personal coordinator review.
        </p>
      </div>

      <div className="grid gap-4">
        {steps.map((text, index) => (
          <Card key={text}>
            <CardContent className="flex items-start gap-4 p-5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-950 text-sm font-bold text-cyan-400">
                {index + 1}
              </div>
              <p className="pt-1 text-sm sm:text-base text-slate-700 leading-relaxed">{text}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-emerald-200 bg-emerald-50/40">
        <CardContent className="p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="flex items-center gap-2 font-bold text-emerald-950">
              <MessageCircle className="h-5 w-5 text-emerald-600" />
              Verified WhatsApp Confirmation Guarantee
            </p>
            <p className="text-sm text-emerald-900/80">
              We never mark an enquiry confirmed just because a link was opened. Status transitions
              only when WhatsApp delivers your confirmation reply to our webhook.
            </p>
          </div>
          <Button asChild variant="navy" className="shrink-0">
            <Link to="/submit">
              Start Now <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <CheckCircle2 className="h-4 w-4 text-cyan-600" />
        <span>MVP policy: No online payment gateway is integrated on this platform.</span>
      </div>
    </div>
  );
}
