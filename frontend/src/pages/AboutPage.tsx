import { CheckCircle, FileText, GraduationCap, ShieldCheck } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePageMeta } from "@/lib/usePageMeta";

export function AboutPage() {
  usePageMeta({
    title: "About Us | CampusCraft",
    description:
      "Learn how CampusCraft helps engineering and degree students format college project presentations, reports, and synopses.",
    path: "/about",
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="max-w-3xl space-y-3 border-b border-[#1f1b16]/10 pb-8">
        <p className="font-mono text-xs text-[#8f6214] tabular">04 · About CampusCraft</p>
        <h1 className="font-display heading-2 text-[#1f1b16]">
          Helping college students present technical work with clarity
        </h1>
        <p className="body-3 text-[#5e554a]">
          CampusCraft bridges the gap between engineering builds and strict university
          documentation standards. Whether you are preparing a mini-project, internship log, or
          final-year thesis defence, we turn your code, notes, and college templates into structured
          presentations and reports.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {[
          {
            icon: GraduationCap,
            title: "Academic-first structure",
            desc: "Formatted around university rubrics: problem statements, objectives, literature survey, architecture, testing, and references.",
          },
          {
            icon: FileText,
            title: "Template fidelity",
            desc: "Upload your department PPTX, Word, or LaTeX ZIP template so margins, headers, fonts, and cover pages match cleanly.",
          },
          {
            icon: ShieldCheck,
            title: "Verified online checkout & receipts",
            desc: "Pay fixed-price services immediately via UPI, cards, or netbanking, or request a tailored quote for custom builds.",
          },
        ].map((card) => (
          <Card key={card.title}>
            <CardContent className="p-6 space-y-3">
              <card.icon size={18} className="text-[#8f6214]" />
              <h2 className="title-1 text-[#1f1b16]">{card.title}</h2>
              <p className="body-6 text-[#5e554a]">{card.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-[#fdfbf7]">
        <CardContent className="p-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3 max-w-2xl">
            <h2 className="heading-4 text-[#1f1b16]">Our platform commitment</h2>
            <ul className="space-y-2 body-6 text-[#5e554a]">
              <li className="flex items-center gap-2">
                <CheckCircle size={16} className="shrink-0 text-[#8f6214]" />
                <span>Transparent starting estimates with custom quotations for full builds</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle size={16} className="shrink-0 text-[#8f6214]" />
                <span>Private storage for student templates, documents, and source ZIPs</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle size={16} className="shrink-0 text-[#8f6214]" />
                <span>Server-verified Razorpay UPI/card checkout and instant admin notifications</span>
              </li>
            </ul>
          </div>
          <Button asChild variant="navy" size="lg" className="shrink-0">
            <Link to="/submit">Submit your project</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
