import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Reveal } from "@/components/ui/motion";
import { api } from "@/lib/api";
import { FALLBACK_SERVICES } from "@/lib/fallbackServices";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatServicePrice } from "@/lib/utils";
import { ServiceCategory, ServiceItem } from "@/types";

const CATEGORIES: Array<{ key: "all" | ServiceCategory; label: string }> = [
  { key: "all", label: "All Services" },
  { key: "presentation", label: "Presentations" },
  { key: "report", label: "Reports" },
  { key: "planning", label: "Abstract & Synopsis" },
  { key: "development", label: "Project Building" },
];

export function ServicesPage() {
  usePageMeta({
    title: "Academic Documentation & Project Building Services | CampusCraft",
    description:
      "Explore Project PPT, Final-Year PPT, Mini & Major Project Reports, Internship Reports, Abstracts, Synopses, and custom Project Building.",
    path: "/services",
  });

  const [filter, setFilter] = useState<"all" | ServiceCategory>("all");

  const { data, isLoading } = useQuery({
    queryKey: ["public-services"],
    queryFn: async () => {
      const res = await api.get<{ services: ServiceItem[]; pricingDisclaimer: string }>(
        "/services"
      );
      return res.data;
    },
    retry: false,
  });

  const services = useMemo(() => {
    const list =
      Array.isArray(data?.services) && data.services.length > 0
        ? data.services
        : isLoading
          ? []
          : FALLBACK_SERVICES;
    if (filter === "all") return list;
    return list.filter((s) => s.category === filter);
  }, [data?.services, filter, isLoading]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end animate-cc-fade-up">
        <div className="max-w-2xl space-y-3">
          <Badge variant="cyan">Academic Services</Badge>
          <h1 className="text-4xl font-extrabold text-slate-950">
            Documentation Services Tailored for Engineering & Degree Students
          </h1>
          <p className="text-slate-600">
            Select single deliverables or combine multiple services in one project enquiry.
          </p>
        </div>
        <Button asChild variant="navy" size="lg">
          <Link to="/submit">
            Submit Project Enquiry
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setFilter(cat.key)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
              filter === cat.key
                ? "bg-blue-950 text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-700 hover:border-cyan-400"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="h-64 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {services.map((svc, idx) => (
            <Reveal key={svc._id} delayMs={idx * 45}>
              <Card className="group flex h-full flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-cyan-300 hover:shadow-lg">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-700">
                        {svc.category}
                      </span>
                      <CardTitle className="mt-1">{svc.name}</CardTitle>
                    </div>
                    <Badge variant={svc.isPackage ? "navy" : "cyan"}>
                      {svc.isCustomPrice
                        ? svc.priceLabel || "Price based on project"
                        : `From ${formatServicePrice(svc)}`}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-slate-600 leading-relaxed">{svc.description}</p>
                  {svc.features.length > 0 && (
                    <ul className="space-y-1.5 text-sm text-slate-700">
                      {svc.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="h-4 w-4 shrink-0 text-cyan-600 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                    <span>Turnaround: {svc.deliveryDays}</span>
                    <Link
                      to={`/submit?service=${svc.slug}`}
                      className="inline-flex items-center gap-1 font-semibold text-blue-950 hover:text-cyan-700"
                    >
                      Start Enquiry
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
