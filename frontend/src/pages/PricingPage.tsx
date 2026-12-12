import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calculator, Info } from "lucide-react";
import { Link } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { FALLBACK_SERVICES } from "@/lib/fallbackServices";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatEstimateWithCustom, formatServicePrice } from "@/lib/utils";
import { ServiceItem } from "@/types";

export function PricingPage() {
  usePageMeta({
    title: "Pricing & Instant Service Estimator | CampusCraft",
    description:
      "Preview transparent starting prices starting from ₹50 for abstracts and synopses, ₹150 for PPTs, ₹200–₹400 for reports, and custom quotes for Project Building.",
    path: "/pricing",
  });

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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

  const services =
    Array.isArray(data?.services) && data.services.length > 0
      ? data.services
      : isLoading
        ? []
        : FALLBACK_SERVICES;

  const toggleService = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedServices = useMemo(
    () => services.filter((s) => selectedIds.includes(s._id)),
    [services, selectedIds]
  );

  const estimatedTotal = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.startingPrice, 0),
    [selectedServices]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-3xl space-y-3">
        <Badge variant="navy">Dynamic Pricing & Estimator</Badge>
        <h1 className="text-4xl font-extrabold text-slate-950">
          Transparent Starting Prices & Instant Estimate Calculator
        </h1>
        <p className="text-slate-600">
          Select the services you need below to preview an estimated total before submitting your
          project enquiry.
        </p>
      </div>

      <Alert variant="info" className="flex items-start gap-3">
        <Info className="h-5 w-5 shrink-0 text-cyan-700 mt-0.5" />
        <div>
          <p className="font-semibold">Estimate & Custom Quotation Notice</p>
          <p className="mt-0.5 text-slate-700">
            {data?.pricingDisclaimer ||
              "Displayed amounts are starting estimates only. Final pricing is confirmed personally after reviewing your project requirements. No online payment gateway is used."}
          </p>
        </div>
      </Alert>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle>Select Services to Estimate</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              {isLoading ? (
                <div className="space-y-3 py-4">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : (
                services.map((svc) => {
                  const checked = selectedIds.includes(svc._id);
                  return (
                    <label
                      key={svc._id}
                      className="flex cursor-pointer items-center justify-between gap-4 py-4 hover:bg-slate-50/60 px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleService(svc._id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-600"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">{svc.name}</span>
                            {svc.isPackage && <Badge variant="cyan">Best Value</Badge>}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{svc.description}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-base font-extrabold text-blue-950">
                          {formatServicePrice(svc)}
                        </p>
                        <p className="text-xs text-slate-400">
                          {svc.isCustomPrice ? "Custom quote" : "Starting price"}
                        </p>
                      </div>
                    </label>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="sticky top-24 border-blue-950/15 shadow-md">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-cyan-600" />
                Estimated Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              {selectedServices.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Tick one or more services on the left to calculate an estimated price.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {selectedServices.map((svc) => (
                    <li key={svc._id} className="flex items-center justify-between gap-2">
                      <span className="text-slate-700">{svc.name}</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {formatServicePrice(svc)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="border-t border-slate-200 pt-4 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-700">Estimated Total</span>
                <span className="text-xl font-extrabold text-blue-950 text-right">
                  {formatEstimateWithCustom(selectedServices, estimatedTotal)}
                </span>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                This is an initial estimate only. Custom quotations are supported for large
                reports, urgent timelines, or specialized templates. Zero online payment required.
              </p>

              <Button asChild variant="navy" className="w-full" size="lg">
                <Link
                  to={
                    selectedServices.length > 0
                      ? `/submit?services=${selectedServices.map((s) => s.slug).join(",")}`
                      : "/submit"
                  }
                >
                  Proceed to Submit Project
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
