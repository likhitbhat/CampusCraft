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
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/motion";
import { fetchPublicServices } from "@/lib/dataService";
import { FALLBACK_SERVICES } from "@/lib/fallbackServices";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatInr } from "@/lib/utils";
import { ServiceCategory } from "@/types";

const faqs = [
  {
    q: "How do online payments work for standard vs custom project builds?",
    a: "Fixed-price services (such as PPTs, reports, synopses, and abstracts) can be paid immediately online via UPI, GPay, PhonePe, cards, or netbanking through Razorpay during submission. For custom-priced Project Building requests, submit your requirements and files first — once our coordinator sets your quotation, a Pay Now button unlocks in your dashboard.",
  },
  {
    q: "How quickly does work begin after submitting?",
    a: "For fixed-price services paid online via UPI, cards, or netbanking, your order moves to Confirmed immediately, an official receipt is issued, and our administrator receives instant notifications. For custom Project Building enquiries, our coordinator reviews your scope and unlocks your quotation link.",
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
    title: "Verified online checkout",
    detail:
      "Pay fixed-price services immediately via UPI, cards, or netbanking with instant digital receipts and real-time tracking.",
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
    desc: "Pick the services you need, attach your college template or source files, and preview your starting price estimate.",
  },
  {
    num: "02",
    title: "Pay online or request quote",
    desc: "Checkout fixed-price services immediately via UPI, cards, or netbanking — or receive a tailored quotation for Project Building.",
  },
  {
    num: "03",
    title: "Review scope and receive files",
    desc: "Our team contacts you personally to confirm the final price and timeline, then prepares and delivers your work.",
  },
];

const DESK_TABS = [
  {
    id: "ppt",
    label: "Project PPT",
    icon: Presentation,
    folio: "Specimen A · Slide master",
    title: "Smart Attendance System presentation",
    specs: [
      { k: "Template supplied", v: "VTU_Department_Master.pptx" },
      { k: "Slide sequence", v: "Objectives, system design, results" },
      { k: "Starting estimate", v: "₹150" },
    ],
    footnote: "Prepared directly inside your college slide master with speaker talking points.",
  },
  {
    id: "report",
    label: "Major report",
    icon: FileText,
    folio: "Specimen B · LaTeX / Word",
    title: "Final year project documentation",
    specs: [
      { k: "Template supplied", v: "BE_Project_Format.docx" },
      { k: "Formatting checks", v: "Margins, TOC, IEEE citations" },
      { k: "Starting estimate", v: "₹200 mini · ₹400 major" },
    ],
    footnote: "Chapters, figures, and bibliography formatted to your university manual.",
  },
  {
    id: "payment",
    label: "Online checkout",
    icon: ShieldCheck,
    folio: "Specimen C · Instant verification",
    title: "Enquiry CC-2026-001 order & receipt",
    specs: [
      { k: "Checkout methods", v: "UPI, GPay, Cards, Netbanking" },
      { k: "Verification", v: "Server-verified HMAC & webhook" },
      { k: "Next stage", v: "Digital receipt + admin alert" },
    ],
    footnote: "Payments verify server-side via Razorpay signatures and trigger immediate admin alerts.",
  },
] as const;

const CATEGORY_FILTERS: Array<{ key: "all" | ServiceCategory; label: string }> = [
  { key: "all", label: "All services" },
  { key: "presentation", label: "Presentations" },
  { key: "report", label: "Reports" },
  { key: "planning", label: "Abstract & synopsis" },
  { key: "development", label: "Project building" },
];

export function HomePage() {
  usePageMeta({
    title: "CampusCraft | College Project Documentation & Custom Builds",
    description:
      "Upload your college templates and project details. Get professionally prepared PPTs, project reports, synopses, and custom builds with secure online checkout.",
    path: "/",
    schema: {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      name: "CampusCraft",
      description:
        "Academic project documentation service platform for college PPTs, reports, abstracts, synopses, and project building.",
      url:
        typeof window !== "undefined"
          ? window.location.origin
          : "https://campuscraft-puce.vercel.app",
    },
  });

  const [deskTab, setDeskTab] = useState<(typeof DESK_TABS)[number]["id"]>("ppt");
  const [serviceFilter, setServiceFilter] = useState<"all" | ServiceCategory>("all");

  const { data, isLoading } = useQuery({
    queryKey: ["public-services"],
    queryFn: fetchPublicServices,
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

  const activeSpecimen = DESK_TABS.find((t) => t.id === deskTab) ?? DESK_TABS[0];

  const whatsappUrl = `https://wa.me/${(data?.whatsapp?.businessNumber || "919113872294").replace(
    /[^\d]/g,
    ""
  )}?text=${encodeURIComponent(
    "Hi CampusCraft, I have a question about project documentation."
  )}`;

  return (
    <div className="bg-[#f7f4ee] text-[#1f1b16]">
      {/* 1. Scene Hero on deep studio slate (#161923 matching logo.png) */}
      <section className="relative overflow-hidden bg-[#161923] text-[#f4efe6]">
        {/* Studio scene artwork positioned right with soft blends into #161923 */}
        <div className="pointer-events-none absolute inset-0">
          <img
            src="/hero-scene.webp"
            alt="Linen-bound thesis volume, architectural geometry sheets, and brushed antique brass compass on a dark slate drafting desk"
            fetchPriority="high"
            width={1344}
            height={756}
            className="h-full w-full object-cover object-right opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#161923] via-[#161923]/80 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#161923] to-transparent"
          />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 sm:pt-24 sm:pb-20 lg:px-8">
          <div className="max-w-2xl space-y-6">
            <h1 className="font-display heading-1 text-[#f4efe6]">
              Your Project Deserves
              <br />
              a Professional Presentation
            </h1>

            <p className="max-w-[34rem] text-[17px] leading-[1.6] text-[#b3b6c2]">
              Upload your college templates and project details. Get professionally prepared PPTs
              and project reports according to your requirements.
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <Button asChild variant="accent" size="lg" className="group">
                <Link to="/submit">
                  <span>Submit your project</span>
                  <ArrowRight
                    size={16}
                    className="transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
                  />
                </Link>
              </Button>
              <Link
                to="/services"
                className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[#f4efe6] underline decoration-[#f4efe6]/35 underline-offset-4 transition-colors duration-150 hover:text-[#d9aa5b] hover:decoration-[#d9aa5b]"
              >
                Explore services
              </Link>
            </div>

            <div className="flex items-center gap-2.5 pt-2 text-[13px] text-[#b3b6c2]">
              <CheckCircle size={16} className="shrink-0 text-[#d9aa5b]" />
              <span className="tabular">
                Starting estimates from ₹50 with secure Razorpay UPI/card checkout and instant admin
                notifications.
              </span>
            </div>
          </div>

          {/* Product desk window rising smoothly from the bottom of the hero */}
          <div className="mt-14 rounded-2xl border border-[#f4efe6]/12 bg-[#1c202c]/95 p-4 shadow-[0_16px_40px_rgba(7,8,13,0.45)] sm:mt-16 sm:p-6">
            <div className="flex flex-col gap-4 border-b border-[#f4efe6]/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-xs bg-[#d9aa5b]" aria-hidden="true" />
                <span className="font-mono text-xs text-[#b3b6c2] tabular">
                  Deliverable desk · CC-2026-001
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Deliverable specimens"
                className="grid grid-cols-3 gap-1 rounded-xl bg-[#11131b] p-1"
              >
                {DESK_TABS.map((tab) => {
                  const active = tab.id === deskTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDeskTab(tab.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                        active
                          ? "bg-[#252a38] text-[#f4efe6] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                          : "text-[#878c9c] hover:text-[#f4efe6]"
                      }`}
                    >
                      <tab.icon size={15} className={active ? "text-[#d9aa5b]" : ""} />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-6 pt-5 lg:grid-cols-12 lg:items-center">
              <div className="space-y-2 lg:col-span-5">
                <p className="font-mono text-xs text-[#d9aa5b] tabular">{activeSpecimen.folio}</p>
                <h2 className="text-xl font-medium text-[#f4efe6]">{activeSpecimen.title}</h2>
                <p className="text-sm leading-relaxed text-[#b3b6c2]">{activeSpecimen.footnote}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:col-span-7">
                {activeSpecimen.specs.map((row) => (
                  <div
                    key={row.k}
                    className="rounded-xl border border-[#f4efe6]/10 bg-[#161923] p-4 space-y-1.5"
                  >
                    <p className="text-xs text-[#878c9c]">{row.k}</p>
                    <p className="text-sm font-medium text-[#f4efe6] tabular">{row.v}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Problem to Approach */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-8 space-y-3">
                <p className="font-mono text-xs text-[#7b7266] tabular">01 · The friction</p>
                <h2 className="heading-4 text-[#1f1b16]">
                  Good projects lose marks when slides and reports miss college rules
                </h2>
                <p className="body-3 text-[#5e554a]">
                  Students spend days fixing broken Word margins, LaTeX packages, and rushed slide
                  layouts right before final submission instead of preparing for their viva panel.
                </p>
              </div>

              <div className="rounded-2xl border border-[#1f1b16]/10 bg-[#161923] p-6 sm:p-8 text-[#f4efe6] space-y-3">
                <p className="font-mono text-xs text-[#d9aa5b] tabular">02 · The desk workflow</p>
                <h2 className="heading-4 text-[#f4efe6]">
                  Built from your college template with verified online checkout
                </h2>
                <p className="body-3 text-[#b3b6c2]">
                  Attach your department PPTX, Word, or LaTeX archive alongside project details. Pay
                  fixed-price items directly via UPI or cards, or request a custom quotation for
                  project builds.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 3. Benefits — ruled editorial strip */}
      <section className="border-y border-[#1f1b16]/10 bg-[#fdfbf7] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs text-[#8f6214] tabular">Why CampusCraft</p>
              <h2 className="font-display heading-2 text-[#1f1b16]">
                Structured around university rubrics and submission dates
              </h2>
            </div>
          </Reveal>

          <div className="mt-10 grid border-t border-b border-[#1f1b16]/10 divide-y md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x divide-[#1f1b16]/10">
            {benefits.map((b, idx) => (
              <Reveal key={b.title} delayMs={idx * 45}>
                <div className="flex h-full flex-col gap-3 py-6 md:px-6 md:first:pl-0 md:last:pr-0">
                  <div className="flex items-center gap-2 text-[#5e554a]">
                    <b.icon size={18} />
                    <span className="font-mono text-xs text-[#7b7266] tabular">
                      0{idx + 1}
                    </span>
                  </div>
                  <h3 className="title-2 text-[#1f1b16]">{b.title}</h3>
                  <p className="body-6 text-[#5e554a]">{b.detail}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Editorial Thesis Statement */}
      <section className="bg-[#efe9df]/70 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="border-l-2 border-[#8f6214] pl-6 space-y-3">
              <p className="font-display text-2xl sm:text-4xl leading-[1.2] tracking-[-0.015em] text-[#1f1b16]">
                Present your engineering work clearly without losing nights to formatting
              </p>
              <p className="max-w-2xl body-3 text-[#5e554a]">
                Every presentation deck, project report, synopsis, and custom build starts from your
                college template and proceeds only after personal coordinator confirmation.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 5. Services & Starting Prices — ruled specification ledger */}
      <section className="border-t border-[#1f1b16]/10 bg-[#f7f4ee] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl space-y-2">
                <p className="font-mono text-xs text-[#8f6214] tabular">
                  Rate schedule &amp; deliverables
                </p>
                <h2 className="font-display heading-2 text-[#1f1b16]">
                  Individual services or custom project builds
                </h2>
                <p className="body-6 text-[#5e554a]">
                  All figures below are starting estimates only. Final pricing is confirmed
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
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                      active
                        ? "bg-[#1f1b16] text-[#f7f4ee]"
                        : "border border-[#1f1b16]/12 bg-[#fdfbf7] text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16]"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </Reveal>

          <div className="overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7]">
            <div className="hidden grid-cols-12 gap-4 border-b border-[#1f1b16]/10 bg-[#efe9df]/55 px-6 py-3 text-xs font-medium text-[#5e554a] sm:grid">
              <div className="col-span-5">Deliverable</div>
              <div className="col-span-2">Category</div>
              <div className="col-span-2">Turnaround</div>
              <div className="col-span-2 text-right">Starting estimate</div>
              <div className="col-span-1 text-right">Action</div>
            </div>

            <div className="divide-y divide-[#1f1b16]/10">
              {filteredServices.map((svc) => (
                <div
                  key={svc._id}
                  className="grid items-center gap-3 px-4 py-4 transition-colors duration-150 hover:bg-[#efe9df]/35 sm:grid-cols-12 sm:gap-4 sm:px-6"
                >
                  <div className="sm:col-span-5 space-y-1">
                    <h3 className="text-[15px] font-medium text-[#1f1b16]">{svc.name}</h3>
                    <p className="text-xs leading-relaxed text-[#5e554a]">{svc.description}</p>
                  </div>

                  <div className="flex items-center gap-4 sm:contents">
                    <div className="sm:col-span-2">
                      <span className="font-mono text-xs text-[#7b7266] capitalize">
                        {svc.category}
                      </span>
                    </div>

                    <div className="sm:col-span-2 flex items-center gap-1.5 text-xs text-[#5e554a]">
                      <Clock size={14} className="text-[#7b7266] shrink-0" />
                      <span className="tabular">{svc.deliveryDays}</span>
                    </div>

                    <div className="ml-auto sm:ml-0 sm:col-span-2 sm:text-right">
                      <span className="font-mono text-sm font-medium text-[#1f1b16] tabular">
                        {svc.isCustomPrice
                          ? "Custom quote"
                          : formatInr(svc.startingPrice)}
                      </span>
                    </div>

                    <div className="sm:col-span-1 sm:text-right">
                      <Link
                        to={`/submit?service=${svc.slug}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#8f6214] transition-colors duration-150 hover:bg-[#efe9df] hover:text-[#1f1b16]"
                      >
                        Select
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. How It Works */}
      <section className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal>
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs text-[#8f6214] tabular">Workflow</p>
              <h2 className="font-display heading-2 text-[#1f1b16]">
                Three steps from draft files to viva delivery
              </h2>
            </div>
          </Reveal>

          <div className="grid gap-6 md:grid-cols-3">
            {howItWorksSteps.map((step, idx) => (
              <Reveal key={step.num} delayMs={idx * 50}>
                <div className="h-full rounded-2xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#1f1b16]/10 pb-3">
                    <span className="font-mono text-sm font-medium text-[#8f6214] tabular">
                      {step.num}
                    </span>
                    <span className="h-2 w-2 rounded-xs bg-[#d9aa5b]" aria-hidden="true" />
                  </div>
                  <h3 className="title-1 text-[#1f1b16]">{step.title}</h3>
                  <p className="body-6 text-[#5e554a]">{step.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section className="border-t border-[#1f1b16]/10 bg-[#f7f4ee] py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="space-y-2">
              <p className="font-mono text-xs text-[#8f6214] tabular">Questions</p>
              <h2 className="font-display heading-2 text-[#1f1b16]">
                Common questions from students
              </h2>
            </div>
          </Reveal>

          <Accordion
            type="single"
            collapsible
            className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] px-6"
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
        </div>
      </section>

      {/* 8. Final CTA */}
      <section className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#f4efe6]/10 bg-[#161923] p-8 sm:p-12 text-[#f4efe6] flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl space-y-3">
              <p className="font-mono text-xs text-[#d9aa5b] tabular">
                UPI, Cards &amp; Custom Quotes Supported
              </p>
              <h2 className="font-display heading-3 text-[#f4efe6]">
                Ready to submit your templates and get started
              </h2>
              <p className="body-3 text-[#b3b6c2]">
                Submit your project files online, pay seamlessly for standard packages or request a
                custom quotation for full builds, and track deliverables live.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button asChild variant="accent" size="lg">
                <Link to="/submit">
                  <span>Submit your project</span>
                  <ArrowRight size={16} />
                </Link>
              </Button>
              <Button asChild variant="dark-outline" size="lg">
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <WhatsappLogo size={16} />
                  <span>Chat on WhatsApp</span>
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
