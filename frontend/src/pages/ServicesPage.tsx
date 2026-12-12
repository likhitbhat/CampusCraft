import { useMemo, useState } from "react";
import { ArrowRight, Check } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { FALLBACK_SERVICES } from "@/lib/fallbackServices";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatServicePrice } from "@/lib/utils";
import { ServiceCategory, ServiceItem } from "@/types";

const CATEGORIES: Array<{ key: "all" | ServiceCategory; label: string }> = [
  { key: "all", label: "All services" },
  { key: "presentation", label: "Presentations" },
  { key: "report", label: "Reports" },
  { key: "planning", label: "Abstract & synopsis" },
  { key: "development", label: "Project building" },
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
      <div className="flex flex-col justify-between gap-4 border-b border-[#1f1b16]/10 pb-8 sm:flex-row sm:items-end">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs text-[#8f6214] tabular">01 · Academic catalog</p>
          <h1 className="font-display heading-2 text-[#1f1b16]">
            Documentation services tailored for engineering and degree students
          </h1>
          <p className="body-3 text-[#5e554a]">
            Select individual deliverables or combine multiple services inside one project enquiry.
          </p>
        </div>
        <Button asChild variant="navy" size="lg" className="shrink-0">
          <Link to="/submit">
            <span>Submit project enquiry</span>
            <ArrowRight size={16} />
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setFilter(cat.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
              filter === cat.key
                ? "bg-[#1f1b16] text-[#f7f4ee]"
                : "border border-[#1f1b16]/12 bg-[#fdfbf7] text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16]"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-64" />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => (
            <Card key={svc._id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs text-[#7b7266] capitalize">
                    {svc.category}
                  </span>
                  <span className="font-mono text-sm font-medium text-[#8f6214] tabular">
                    {formatServicePrice(svc)}
                  </span>
                </div>
                <CardTitle className="mt-2">{svc.name}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <p className="body-6 text-[#5e554a]">{svc.description}</p>
                  {svc.features?.length > 0 && (
                    <ul className="space-y-1.5 text-xs text-[#5e554a]">
                      {svc.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check size={14} className="mt-0.5 shrink-0 text-[#8f6214]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#1f1b16]/10 pt-4">
                  <span className="font-mono text-xs text-[#7b7266] tabular">
                    Delivery: {svc.deliveryDays}
                  </span>
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/submit?service=${svc.slug}`}>Request service</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
