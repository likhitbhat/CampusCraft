import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileCode2,
  FileText,
  FileUp,
  Layers,
  MessageCircle,
  Presentation,
  ShieldCheck,
  Sparkles,
  Timer,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnimatedStat, Reveal } from "@/components/ui/motion";
import { api } from "@/lib/api";
import { FALLBACK_SERVICES } from "@/lib/fallbackServices";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatInr, formatServicePrice } from "@/lib/utils";
import { ServiceCategory, ServiceItem } from "@/types";

interface PublicServicesResponse {
  services: ServiceItem[];
  pricingDisclaimer: string;
  whatsapp: {
    businessNumber: string;
    cloudApiEnabled: boolean;
  };
}

const faqs = [
  {
    q: "Do I need to pay anything online when submitting my project enquiry?",
    a: "No. CampusCraft does not collect any online payment on this website. You only view starting price estimates, submit your requirements and templates, and confirm your enquiry via WhatsApp. Our coordinator will personally discuss and finalize pricing with you.",
  },
  {
    q: "How does the WhatsApp confirmation work?",
    a: "Right after you submit your project enquiry, CampusCraft generates a unique Enquiry ID (e.g., CC-2026-001) and sends a confirmation message to your WhatsApp number. Once you confirm via WhatsApp, our webhook verifies it and immediately alerts our administrator to start reviewing your files.",
  },
  {
    q: "Can I upload my college's custom PPT or LaTeX/Word report template?",
    a: "Yes! Our multi-step submission form supports College PPT templates, LaTeX ZIP templates, Word report templates, existing PDF drafts, project source code ZIPs, screenshots, and diagrams.",
  },
  {
    q: "Are the displayed prices final?",
    a: "Displayed amounts are starting estimates based on the services you pick. Final pricing depends on page count, complexity, diagrams required, and urgency, and is confirmed personally after reviewing your project details.",
  },
  {
    q: "How secure are my project files and source code?",
    a: "All uploaded files are stored in private storage and can only be accessed by you and the assigned CampusCraft administrator via authenticated download endpoints.",
  },
];

const workflowSteps = [
  {
    step: "01",
    title: "Select Services",
    desc: "Pick Project PPT, Final-Year Report, Internship Report, Synopsis, Abstract, UML Diagrams, or a bundle.",
  },
  {
    step: "02",
    title: "Upload Templates",
    desc: "Attach your college PPT/Word/LaTeX template, project objectives, tech stack, and screenshots.",
  },
  {
    step: "03",
    title: "WhatsApp Confirm",
    desc: "Get your unique Enquiry ID and tap Confirm directly on WhatsApp via our Cloud API webhook.",
  },
  {
    step: "04",
    title: "Personal Delivery",
    desc: "Our coordinator calls/messages to finalize pricing, prepares your files, and delivers cleanly.",
  },
];

const HERO_TABS = [
  {
    id: "ppt",
    label: "Project PPT",
    icon: Presentation,
    badge: "Viva-Ready Slides",
    title: "Smart Attendance System — Phase 2 Defence",
    items: [
      { k: "Template Match", v: "VTU_Official_Master.pptx" },
      { k: "Included Visuals", v: "Architecture + Sequence UML" },
      { k: "Starting Estimate", v: "₹150 (Mini / Major PPT)" },
    ],
    footer: "Speaker notes & clean results charts formatted for your panel.",
  },
  {
    id: "report",
    label: "Major Report",
    icon: FileText,
    badge: "LaTeX / DOCX",
    title: "50-80 Page Academic Thesis Formatting",
    items: [
      { k: "Supported Format", v: "College LaTeX ZIP or Word" },
      { k: "Auto Indexing", v: "TOC, List of Figures & IEEE Refs" },
      { k: "Starting Estimate", v: "₹200 (Mini) / ₹400 (Major)" },
    ],
    footer: "Strict college margins, headers, and chapters checked line by line.",
  },
  {
    id: "whatsapp",
    label: "WhatsApp Flow",
    icon: MessageCircle,
    badge: "Verified Webhook",
    title: "Enquiry CC-2026-001 Confirmation",
    items: [
      { k: "1. Submit Form", v: "Awaiting WhatsApp Confirmation" },
      { k: "2. Tap Confirm", v: "Meta Cloud API Verified" },
      { k: "3. Admin Alert", v: "Coordinator Contacts You" },
    ],
    footer: "Zero online payment checkout — confirm only when ready.",
  },
] as const;

const CATEGORY_FILTERS: Array<{ key: "all" | ServiceCategory; label: string }> = [
  { key: "all", label: "All Services" },
  { key: "presentation", label: "Presentations" },
  { key: "report", label: "Reports" },
  { key: "planning", label: "Synopsis & Abstract" },
  { key: "development", label: "Project Building" },
];

export function HomePage() {
  usePageMeta({
    title: "CampusCraft – College Project Documentation Service Platform",
    description:
      "Upload your college templates and project details. Get professionally prepared PPTs, project reports, synopses, and project builds confirmed via WhatsApp.",
    path: "/",
    schema: {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      name: "CampusCraft",
      description:
        "Academic project documentation service platform for college PPTs, reports, abstracts, synopses, and project building.",
      url: typeof window !== "undefined" ? window.location.origin : "https://campuscraft.vercel.app",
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
    if (serviceFilter === "all") return services.slice(0, 6);
    return services.filter((s) => s.category === serviceFilter);
  }, [services, serviceFilter]);

  const activePreview = HERO_TABS.find((t) => t.id === heroTab) ?? HERO_TABS[0];

  const whatsappUrl = `https://wa.me/${(data?.whatsapp?.businessNumber || "919113872294").replace(
    /[^\d]/g,
    ""
  )}?text=${encodeURIComponent("Hi CampusCraft! I have a question about project documentation.")}`;

  return (
    <div className="overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative border-b border-slate-200/80 bg-white bg-grid-slate">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-0 h-96 w-96 rounded-full bg-cyan-400/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 -left-20 h-80 w-80 rounded-full bg-blue-900/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7 animate-cc-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-cyan-50/90 px-3.5 py-1.5 text-xs font-semibold text-cyan-900 shadow-2xs">
                <span className="relative flex h-2 w-2">
                  <span className="animate-cc-pulse-ring absolute inline-flex h-full w-full rounded-full bg-cyan-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-600" />
                </span>
                Built for Final-Year, Mini-Project & Internship Submissions
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-[3.5rem] leading-[1.08]">
                Your Project Deserves a{" "}
                <span className="bg-gradient-to-r from-blue-950 via-blue-800 to-cyan-600 bg-clip-text text-transparent">
                  Professional Presentation.
                </span>
              </h1>

              <p className="max-w-2xl text-lg text-slate-600 leading-relaxed">
                Upload your college templates and project details. Get professionally prepared
                PPTs and project reports according to your requirements.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Button asChild variant="navy" size="lg" className="group">
                  <Link to="/submit">
                    Submit Your Project
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/services">Explore Services</Link>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-3 text-sm text-slate-700">
                {[
                  "Exact college template match",
                  "Zero online payment needed",
                  "Verified WhatsApp updates",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 backdrop-blur-xs"
                  >
                    <CheckCircle2 className="h-4 w-4 text-cyan-600 shrink-0" />
                    <span className="text-xs font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Preview Card */}
            <div className="lg:col-span-5 animate-cc-fade-in">
              <div className="animate-cc-float">
                <Card className="border-slate-200/90 bg-white/95 shadow-xl shadow-slate-900/5 backdrop-blur-xs overflow-hidden">
                  <div className="bg-blue-950 px-5 pt-4 pb-3 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                        Live Student Preview
                      </span>
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                        CC-2026-001
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-white/10 p-1">
                      {HERO_TABS.map((tab) => {
                        const active = tab.id === heroTab;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setHeroTab(tab.id)}
                            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all cursor-pointer ${
                              active
                                ? "bg-white text-blue-950 shadow-xs"
                                : "text-slate-200 hover:bg-white/10"
                            }`}
                          >
                            <tab.icon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <CardContent className="space-y-4 p-6">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="cyan">{activePreview.badge}</Badge>
                      <span className="text-xs text-slate-400">Preview Mode</span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-950">{activePreview.title}</h3>

                    <div className="space-y-2.5 text-sm">
                      {activePreview.items.map((row) => (
                        <div
                          key={row.k}
                          className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2"
                        >
                          <span className="text-slate-500">{row.k}</span>
                          <span className="font-semibold text-slate-900 text-right">
                            {row.v}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-cyan-100 bg-cyan-50/50 p-3.5 text-xs text-slate-700 leading-relaxed">
                      {activePreview.footer}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Formats & Metrics Bar */}
      <section className="border-b border-slate-200 bg-slate-50/80 py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 text-center">
            <div>
              <p className="text-2xl font-extrabold text-blue-950">
                <AnimatedStat value={8} suffix="+" />
              </p>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                Academic & Build Services
              </p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-blue-950">
                <AnimatedStat value={50} prefix="₹" />
              </p>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                Student-Friendly Starting Price
              </p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-blue-950">
                <AnimatedStat value={24} suffix="h" />
              </p>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                Fast Abstract Turnaround
              </p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-blue-950">
                <AnimatedStat value={100} suffix="%" />
              </p>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                College Template Compatibility
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section with Interactive Category Filters */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <Badge variant="navy">Our Services</Badge>
              <h2 className="mt-3 text-3xl font-bold text-slate-950">
                Everything Needed for Your Submission & Viva
              </h2>
              <p className="mt-2 max-w-2xl text-slate-600">
                Filter by category, check starting prices, and combine multiple deliverables in one
                enquiry.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/services">View All Services</Link>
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
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-blue-950 text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-cyan-400 hover:text-blue-950"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </Reveal>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading
            ? Array.from({ length: 6 }).map((_, idx) => (
                <Card key={idx} className="h-52 animate-pulse bg-slate-100" />
              ))
            : filteredServices.map((svc, idx) => (
                <Reveal key={svc._id} delayMs={idx * 50}>
                  <Card className="group flex h-full flex-col justify-between border-slate-200/90 transition-all duration-200 hover:-translate-y-1 hover:border-cyan-300 hover:shadow-lg">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-700">
                            {svc.category}
                          </span>
                          <CardTitle className="mt-1 group-hover:text-blue-950">
                            {svc.name}
                          </CardTitle>
                        </div>
                        <Badge variant={svc.isPackage ? "navy" : "cyan"}>
                          {svc.isCustomPrice
                            ? svc.priceLabel || "Based on project"
                            : `From ${formatInr(svc.startingPrice)}`}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-sm text-slate-600 leading-relaxed">{svc.description}</p>
                      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <span>Turnaround: {svc.deliveryDays}</span>
                        <Link
                          to={`/submit?service=${svc.slug}`}
                          className="inline-flex items-center gap-1 font-semibold text-cyan-700 transition-colors group-hover:text-blue-950"
                        >
                          Select
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                </Reveal>
              ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto">
            <Badge variant="cyan">Transparent 4-Stage Flow</Badge>
            <h2 className="mt-3 text-3xl font-bold text-slate-950">How CampusCraft Works</h2>
            <p className="mt-2 text-slate-600">
              Submit your templates, confirm on WhatsApp, and talk directly with our coordinator
              before work begins.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {workflowSteps.map((item, idx) => (
              <Reveal key={item.step} delayMs={idx * 75}>
                <div className="group relative h-full rounded-2xl border border-slate-200 bg-slate-50/70 p-6 transition-all duration-200 hover:-translate-y-1 hover:bg-white hover:border-cyan-200 hover:shadow-md">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-950 font-mono text-sm font-bold text-cyan-400 transition-transform duration-200 group-hover:scale-105">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal className="text-center max-w-2xl mx-auto">
          <Badge variant="navy">Transparent Starting Prices</Badge>
          <h2 className="mt-3 text-3xl font-bold text-slate-950">
            Student-Friendly Pricing Estimates
          </h2>
          <p className="mt-2 text-slate-600">
            Preview starting rates before submitting. Final quotation is shared personally after
            reviewing your requirements.
          </p>
        </Reveal>

        <Reveal delayMs={100}>
          <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-3">
              {services.map((svc) => (
                <div
                  key={svc._id}
                  className="flex items-center justify-between gap-3 p-5 transition-colors hover:bg-cyan-50/30"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{svc.name}</p>
                    <p className="text-xs text-slate-500">{svc.deliveryDays}</p>
                  </div>
                  <span className="font-mono text-sm sm:text-base font-extrabold text-blue-950 text-right">
                    {formatServicePrice(svc)}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-200 bg-slate-50 px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-600">
                * Displayed amounts are starting estimates only. Final pricing is confirmed after
                reviewing project requirements. No online payment gateway.
              </p>
              <Button asChild variant="accent" size="sm">
                <Link to="/pricing">Calculate Estimate</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Why Choose Us Bento */}
      <section className="border-y border-slate-200 bg-blue-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl">
            <Badge className="bg-cyan-500/20 text-cyan-300 border-cyan-500/30">
              Why Choose CampusCraft
            </Badge>
            <h2 className="mt-3 text-3xl font-bold text-white">
              Built Specifically for College Submissions & Viva Defences
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: FileUp,
                title: "Your Exact Template",
                desc: "Upload college PPTX, Word, or LaTeX ZIP templates so margins and cover pages match.",
              },
              {
                icon: Layers,
                title: "Engineering Diagrams",
                desc: "Clear architecture, sequence, class, ER, and DFD diagrams tailored to your stack.",
              },
              {
                icon: FileCode2,
                title: "Source Code Aware",
                desc: "Attach your project ZIP and screenshots so documentation matches real modules.",
              },
              {
                icon: ShieldCheck,
                title: "Private & Verified",
                desc: "Files stay private per account; enquiries confirm only via verified WhatsApp.",
              },
            ].map((item, idx) => (
              <Reveal key={item.title} delayMs={idx * 65}>
                <div className="h-full rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-xs transition-all duration-200 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-white/10">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal className="text-center">
          <Badge variant="cyan">FAQ</Badge>
          <h2 className="mt-3 text-3xl font-bold text-slate-950">
            Frequently Asked Questions
          </h2>
        </Reveal>

        <Reveal delayMs={80}>
          <Accordion
            type="single"
            collapsible
            className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 shadow-xs"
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
      </section>

      {/* Contact & WhatsApp Support CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-cyan-200 bg-gradient-to-r from-cyan-50 via-white to-blue-50/70 p-8 shadow-sm sm:flex-row sm:items-center sm:p-10">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-800">
                <Timer className="h-3.5 w-3.5" /> Quick Coordinator Support
              </div>
              <h2 className="text-2xl font-bold text-slate-950">
                Ready to get your project PPT or report formatted cleanly?
              </h2>
              <p className="text-slate-600">
                Chat directly on WhatsApp or submit your requirements now with your college
                template.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="whatsapp" size="lg">
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp
                </a>
              </Button>
              <Button asChild variant="navy" size="lg">
                <Link to="/submit">
                  <Sparkles className="h-4 w-4" />
                  Submit Project
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/contact">
                  <FileCheck2 className="h-4 w-4" />
                  Contact Page
                </Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
