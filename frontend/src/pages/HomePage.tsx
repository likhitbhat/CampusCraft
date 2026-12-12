import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle,
  Clock,
  FileCode,
  FileText,
  Presentation,
  ShieldCheck,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Reveal, TaglineReveal } from "@/components/ui/motion";
import { api } from "@/lib/api";
import { FALLBACK_SERVICES } from "@/lib/fallbackServices";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatInr } from "@/lib/utils";
import { ServiceCategory, ServiceItem } from "@/types";

interface PublicServicesResponse {
  services: ServiceItem[];
  pricingDisclaimer: string;
  whatsapp?: {
    businessNumber?: string;
    cloudApiEnabled?: boolean;
  };
}

const faqs = [
  {
    q: "Do I pay anything online when submitting my project enquiry?",
    a: "No. CampusCraft does not collect any online payment on this website. You view starting price estimates, upload your requirements and templates, and confirm your enquiry on WhatsApp. Our coordinator contacts you personally to finalize pricing.",
  },
  {
    q: "How does the WhatsApp confirmation workflow operate?",
    a: "After you submit an enquiry, CampusCraft assigns a unique Enquiry ID and prepares a confirmation request for your WhatsApp number. Your enquiry changes to confirmed only after our webhook verifies your actual WhatsApp reply.",
  },
  {
    q: "Can I upload my college PPT, Word, or LaTeX template?",
    a: "Yes. The submission wizard accepts PowerPoint templates, LaTeX ZIP archives, Word report templates, existing PDF drafts, project source code ZIPs, screenshots, and diagrams.",
  },
  {
    q: "Are the prices shown on the website final?",
    a: "Displayed amounts are starting estimates only. Final pricing depends on page count, slide volume, project building scope, and delivery date, and is confirmed personally after review.",
  },
  {
    q: "What is included in the Project Building service?",
    a: "Custom full stack, AI, or hardware project implementation tailored to your requirements with clean source code, setup instructions, and a viva walkthrough. Pricing is quoted per project scope.",
  },
  {
    q: "Who can access my uploaded source code and report drafts?",
    a: "All uploaded files are saved in private storage and restricted to your authenticated student account and the CampusCraft administrator.",
  },
];

const benefits = [
  {
    icon: FileText,
    title: "Exact college template match",
    detail:
      "Upload your department PPTX, Word, or LaTeX archive so margins, fonts, and cover pages follow your rubric.",
  },
  {
    icon: Presentation,
    title: "Viva ready slide structure",
    detail:
      "Every presentation covers problem framing, architecture, implementation modules, results, and speaker notes.",
  },
  {
    icon: ShieldCheck,
    title: "Zero online payment risk",
    detail:
      "Submit your enquiry free, confirm on WhatsApp when ready, and agree on the final quotation before work begins.",
  },
  {
    icon: FileCode,
    title: "Source code aware writing",
    detail:
      "Attach your repository ZIP and screenshots so reports and diagrams reflect your actual working modules.",
  },
];

const howItWorksSteps = [
  {
    num: "01",
    title: "Upload templates and details",
    desc: "Pick the services you need, attach your college template or source files, and review your instant price estimate.",
  },
  {
    num: "02",
    title: "Confirm on WhatsApp",
    desc: "Receive your unique Enquiry ID and send a verified confirmation reply so our coordinator receives your files immediately.",
  },
  {
    num: "03",
    title: "Review scope and receive files",
    desc: "Our team contacts you personally to confirm the final price and timeline, then prepares and delivers your files.",
  },
];

const HERO_TABS = [
  {
    id: "ppt",
    label: "Project PPT",
    icon: Presentation,
    badge: "Viva slides",
    title: "Smart Attendance System presentation",
    rows: [
      { k: "Template used", v: "College_Master.pptx" },
      { k: "Slide structure", v: "Architecture, flow, results" },
      { k: "Starting estimate", v: "₹150" },
    ],
    note: "Prepared directly inside your uploaded college slide master.",
  },
  {
    id: "report",
    label: "Major report",
    icon: FileText,
    badge: "LaTeX or Word",
    title: "Final year academic thesis formatting",
    rows: [
      { k: "Template used", v: "Department_Report.docx" },
      { k: "Formatting", v: "Margins, TOC, IEEE citations" },
      { k: "Starting estimate", v: "₹200 mini / ₹400 major" },
    ],
    note: "Chapters, figures, and references checked against college rules.",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    icon: WhatsappLogo,
    badge: "Verified reply",
    title: "Enquiry CC 2026 001 confirmation",
    rows: [
      { k: "Step 1", v: "Awaiting WhatsApp confirmation" },
      { k: "Step 2", v: "Student confirms on WhatsApp" },
      { k: "Step 3", v: "Coordinator contacts you" },
    ],
    note: "No online payment checkout. Confirm only when you are ready.",
  },
] as const;

const CATEGORY_FILTERS: Array<{ key: "all" | ServiceCategory; label: string }> = [
  { key: "all", label: "All services" },
  { key: "presentation", label: "Presentations" },
  { key: "report", label: "Reports" },
  { key: "planning", label: "Abstract & synopsis" },
  { key: "development", label: "Project building" },
];

function cleanNoHyphens(text: string): string {
  return text.replace(/-/g, " ");
}

export function HomePage() {
  usePageMeta({
    title: "CampusCraft | College Project Documentation Service Platform",
    description:
      "Upload your college templates and project details. Get professionally prepared PPTs, project reports, synopses, and custom builds confirmed via WhatsApp.",
    path: "/",
    schema: {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      name: "CampusCraft",
      description:
        "Academic project documentation service platform for college PPTs, reports, abstracts, synopses, and project building.",
      url: typeof window !== "undefined" ? window.location.origin : "https://campuscraft-puce.vercel.app",
    },
  });

  const [heroTab, setHeroTab] = useState<(typeof HERO_TABS)[number]["id"]>("ppt");
  const [serviceFilter, setServiceFilter] = useState<"all" | ServiceCategory>("all");

  const { data, isLoading } = useQuery({
    queryKey: ["public-services"],
    queryFn: async () => {
      const res = await api.get<PublicServicesResponse>("/services");
      return res.data;
    },
    retry: false,
  });

  const services =
    Array.isArray(data?.services) && data.services.length > 0
      ? data.services
      : isLoading
        ? []
        : FALLBACK_SERVICES;

  const filteredServices = useMemo(() => {
    if (serviceFilter === "all") return services;
    return services.filter((s) => s.category === serviceFilter);
  }, [services, serviceFilter]);

  const activePreview = HERO_TABS.find((t) => t.id === heroTab) ?? HERO_TABS[0];

  const whatsappUrl = `https://wa.me/${(data?.whatsapp?.businessNumber || "919113872294").replace(
    /[^\d]/g,
    ""
  )}?text=${encodeURIComponent("Hi CampusCraft, I have a question about project documentation.")}`;

  return (
    <div className="overflow-x-hidden bg-slate-50">
      {/* 1. Hero Section (B5: flat bg, gradient only on heading text, max-w 680px, meaningful breaks, 1 primary CTA) */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <Badge variant="cyan" className="px-3 py-1 caption-3">
                Academic documentation &amp; custom project builds
              </Badge>

              <h1 className="heading-1 max-w-[680px] leading-tight bg-gradient-to-r from-[#000000] to-[#666666] bg-clip-text text-transparent">
                Your Project Deserves
                <br />
                a Professional Presentation.
              </h1>

              <p className="body-3 max-w-[680px] text-slate-600">
                Upload your college templates and project details. Get professionally prepared
                PPTs and project reports according to your requirements.
              </p>

              {/* One primary CTA + quiet secondary navigation link (A4) */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Button asChild variant="navy" size="lg" className="group">
                  <Link to="/submit">
                    Submit your project
                    <ArrowRight
                      size={18}
                      className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
                    />
                  </Link>
                </Button>
                <Link
                  to="/services"
                  className="button-md text-slate-700 underline underline-offset-4 hover:text-slate-950 transition-colors duration-300 py-2 px-3"
                >
                  Explore services
                </Link>
              </div>

              {/* Single concrete proof signal (A2 + B8: real facts only) */}
              <div className="flex flex-wrap items-center gap-3 pt-2 caption-1 text-slate-700">
                <CheckCircle size={18} weight="fill" className="text-cyan-600 shrink-0" />
                <span>
                  Starting from ₹50 with zero online payment. Enquiries confirm on WhatsApp after
                  submission.
                </span>
              </div>
            </div>

            {/* Hero visual: flat white card, outer rounded-3xl (24px) + p-4 (16px) -> inner rounded-lg (8px) */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono caption-3 uppercase tracking-wider text-slate-500">
                      Deliverable preview
                    </span>
                    <span className="font-mono caption-3 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-800">
                      CC 2026 001
                    </span>
                  </div>

                  {/* Nested radius: container rounded-xl (12px) + p-1 (4px) -> buttons rounded-lg (8px) */}
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                    {HERO_TABS.map((tab) => {
                      const active = tab.id === heroTab;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setHeroTab(tab.id)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 caption-3 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                            active
                              ? "bg-white text-slate-950 shadow-xs"
                              : "text-slate-600 hover:text-slate-950"
                          }`}
                        >
                          <tab.icon size={14} weight={active ? "bold" : "regular"} />
                          <span className="truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-3 pt-1">
                    <Badge variant="cyan">{activePreview.badge}</Badge>
                    <h2 className="heading-6 text-slate-950">{activePreview.title}</h2>
                    <div className="space-y-2">
                      {activePreview.rows.map((row) => (
                        <div
                          key={row.k}
                          className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 body-6"
                        >
                          <span className="text-slate-500">{row.k}</span>
                          <span className="body-4 text-slate-900 text-right">{row.v}</span>
                        </div>
                      ))}
                    </div>
                    <p className="caption-2 text-slate-600">{activePreview.note}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Problem to Solution (A2) */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-8 space-y-3">
                <span className="caption-3 uppercase tracking-wider text-slate-500">
                  The problem
                </span>
                <h2 className="heading-4 text-slate-950">
                  Good projects lose marks when slides and reports miss college formatting
                </h2>
                <p className="body-3 text-slate-600">
                  Students spend days fighting Word margins, broken LaTeX packages, and rushed
                  slide layouts right before their final viva instead of preparing for panel
                  questions.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-blue-950 p-8 text-white space-y-3">
                <span className="caption-3 uppercase tracking-wider text-cyan-300">
                  The CampusCraft approach
                </span>
                <h2 className="heading-4 text-white">
                  Built from your template and verified directly on WhatsApp
                </h2>
                <p className="body-3 text-slate-300">
                  Upload your exact department template, project notes, or code archive. Preview
                  starting estimates immediately, confirm via WhatsApp, and finalize scope directly
                  with our coordinator.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 3. Benefits (A2: 4 outcome driven bullets) */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="max-w-[680px] space-y-3">
              <span className="caption-3 uppercase tracking-wider text-cyan-700">
                Why CampusCraft
              </span>
              <h2 className="heading-3 text-slate-950">
                Built around university guidelines and student timelines
              </h2>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((b, idx) => (
              <Reveal key={b.title} delayMs={idx * 75}>
                <div className="h-full rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-3 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-950 text-cyan-400">
                    <b.icon size={20} weight="duotone" />
                  </div>
                  <h3 className="title-2 text-slate-950">{b.title}</h3>
                  <p className="body-6 text-slate-600">{b.detail}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Mandatory Tagline Reveal Section (B11: separate mid page moment, min 2 lines, word by word scroll activation) */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <TaglineReveal
            lines={[
              "Present your engineering work clearly",
              "without losing nights to formatting.",
            ]}
          />
          <p className="mt-4 max-w-[680px] body-3 text-slate-600">
            Every slide deck, report, synopsis, and custom project build starts from your college
            rules and ends with direct coordinator review.
          </p>
        </div>
      </section>

      {/* 5. Services & Starting Prices (real backend/fallback catalog, zero invented numbers) */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-[680px] space-y-2">
                <span className="caption-3 uppercase tracking-wider text-cyan-700">
                  Services &amp; starting estimates
                </span>
                <h2 className="heading-3 text-slate-950">
                  Pick individual deliverables or custom project building
                </h2>
                <p className="body-6 text-slate-600">
                  Displayed prices are starting estimates only. Final pricing is confirmed
                  personally after reviewing your requirements.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/pricing">Open price estimator</Link>
              </Button>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              {CATEGORY_FILTERS.map((cat) => {
                const active = serviceFilter === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setServiceFilter(cat.key)}
                    className={`rounded-lg py-2 px-3 button-sm transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                      active
                        ? "bg-blue-950 text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </Reveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredServices.map((svc, idx) => (
              <Reveal key={svc._id} delayMs={idx * 40}>
                <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-6 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono caption-4 uppercase text-cyan-700">
                        {svc.category}
                      </span>
                      <span className="font-mono body-4 text-blue-950">
                        {svc.isCustomPrice
                          ? "Custom quote"
                          : `From ${formatInr(svc.startingPrice)}`}
                      </span>
                    </div>
                    <h3 className="title-2 text-slate-950">{cleanNoHyphens(svc.name)}</h3>
                    <p className="body-6 text-slate-600">
                      {cleanNoHyphens(svc.description)}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between pt-3">
                    <span className="inline-flex items-center gap-1.5 caption-4 text-slate-500">
                      <Clock size={14} />
                      {cleanNoHyphens(svc.deliveryDays)}
                    </span>
                    <Link
                      to={`/submit?service=${svc.slug}`}
                      className="button-sm text-blue-950 hover:text-cyan-700 transition-colors duration-300"
                    >
                      Select service
                    </Link>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 6. How It Works (A2: 3 clear steps) */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal>
            <div className="max-w-[680px] space-y-2">
              <span className="caption-3 uppercase tracking-wider text-cyan-700">
                How it works
              </span>
              <h2 className="heading-3 text-slate-950">Three steps from draft to viva ready</h2>
            </div>
          </Reveal>

          <div className="grid gap-6 md:grid-cols-3">
            {howItWorksSteps.map((step, idx) => (
              <Reveal key={step.num} delayMs={idx * 80}>
                <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-950 font-mono button-sm text-cyan-400">
                    {step.num}
                  </span>
                  <h3 className="title-1 text-slate-950">{step.title}</h3>
                  <p className="body-6 text-slate-600">{step.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FAQ (A2 + A7: 6 plain Q&A pairs for AEO) */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="space-y-2">
              <span className="caption-3 uppercase tracking-wider text-cyan-700">FAQ</span>
              <h2 className="heading-3 text-slate-950">Common student questions</h2>
            </div>
          </Reveal>

          <Reveal delayMs={60}>
            <Accordion
              type="single"
              collapsible
              className="rounded-2xl border border-slate-200 bg-slate-50 px-6"
            >
              {faqs.map((item, idx) => (
                <AccordionItem
                  key={item.q}
                  value={`faq-${idx}`}
                  className={idx === faqs.length - 1 ? "border-b-0" : ""}
                >
                  <AccordionTrigger>{item.q}</AccordionTrigger>
                  <AccordionContent>{item.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </div>
      </section>

      {/* 8. Risk Reversal + Final CTA (A2: identical primary CTA) */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="rounded-3xl border border-slate-200 bg-blue-950 p-8 sm:p-12 text-white flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-[680px] space-y-3">
                <span className="caption-3 uppercase tracking-wider text-cyan-300">
                  Zero online payment
                </span>
                <h2 className="heading-3 text-white">
                  Ready to submit your templates and get started?
                </h2>
                <p className="body-3 text-slate-300">
                  Submit your project requirements now, confirm on WhatsApp, and finalize everything
                  personally before any work starts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button asChild variant="accent" size="lg">
                  <Link to="/submit">
                    Submit your project
                    <ArrowRight size={18} />
                  </Link>
                </Button>
                <Button asChild variant="whatsapp" size="lg">
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <WhatsappLogo size={18} weight="bold" />
                    Chat on WhatsApp
                  </a>
                </Button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
