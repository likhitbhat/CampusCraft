import { CheckCircle2, FileText, GraduationCap, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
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
      <div className="max-w-3xl space-y-4">
        <Badge variant="cyan">About CampusCraft</Badge>
        <h1 className="text-4xl font-extrabold text-slate-950">
          Helping College Students Present Technical Work with Clarity
        </h1>
        <p className="text-lg text-slate-600 leading-relaxed">
          CampusCraft bridges the gap between great engineering projects and strict academic
          documentation standards. Whether you are preparing a mini-project, internship log, or
          final-year major thesis defence, we turn your code, notes, and college templates into
          structured presentations and reports.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {[
          {
            icon: GraduationCap,
            title: "Academic-First Structure",
            desc: "Formatted around university rubrics—problem statements, objectives, literature survey, architecture, testing, and references.",
          },
          {
            icon: FileText,
            title: "Template Fidelity",
            desc: "Upload your department's PPTX, Word, or LaTeX ZIP template so margins, headers, fonts, and cover pages match cleanly.",
          },
          {
            icon: ShieldCheck,
            title: "Human-Led Confirmation",
            desc: "Zero forced online checkouts. Every enquiry is verified via WhatsApp and personally discussed before work starts.",
          },
        ].map((card) => (
          <Card key={card.title}>
            <CardContent className="p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-950 text-cyan-400">
                <card.icon className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">{card.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{card.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-slate-200 bg-white">
        <CardContent className="p-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-2xl font-bold text-slate-950">Our MVP Commitment</h2>
            <ul className="space-y-1.5 text-sm text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-600" />
                Transparent starting estimates with custom quotations when needed
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-600" />
                Private storage for student templates, documents, and source ZIPs
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-600" />
                Official Meta WhatsApp Business Cloud API confirmation workflow
              </li>
            </ul>
          </div>
          <Button asChild variant="navy" size="lg">
            <Link to="/submit">Submit Your Project</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
