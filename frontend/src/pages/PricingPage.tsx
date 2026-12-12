import { useMemo, useState } from "react";
import { Calculator, Info } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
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
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div className="max-w-3xl space-y-2 border-b border-[#1f1b16]/10 pb-8">
        <p className="font-mono text-xs text-[#8f6214] tabular">02 · Estimate calculator</p>
        <h1 className="font-display heading-2 text-[#1f1b16]">
          Transparent starting prices and instant estimator
        </h1>
        <p className="body-3 text-[#5e554a]">
          Select the services you need below to preview an estimated total before submitting your
          project enquiry.
        </p>
      </div>

      <Alert variant="info" className="flex items-start gap-3">
        <Info size={18} className="shrink-0 text-[#8f6214] mt-0.5" />
        <div>
          <p className="font-medium">Estimate and custom quotation notice</p>
          <p className="mt-0.5 text-[#5e554a]">
            {data?.pricingDisclaimer ||
              "Displayed amounts are starting estimates only. Final pricing is confirmed personally after reviewing your project requirements. No online payment gateway is used."}
          </p>
        </div>
      </Alert>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle>Select services to estimate</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[#1f1b16]/10">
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
                      className={`flex cursor-pointer items-center justify-between gap-4 py-3.5 px-3 -mx-3 rounded-lg transition-colors duration-150 ${
                        checked ? "bg-[#efe9df]/70" : "hover:bg-[#efe9df]/35"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleService(svc._id)}
                          className="mt-1 h-4 w-4 rounded border-[#1f1b16]/25 accent-[#8f6214]"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-[#1f1b16]">{svc.name}</span>
                            {svc.isCustomPrice && (
                              <span className="font-mono text-xs text-[#8f6214]">
                                Quote on review
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5e554a] mt-0.5">{svc.description}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-sm font-medium text-[#1f1b16] tabular">
                          {formatServicePrice(svc)}
                        </span>
                        <p className="text-xs text-[#7b7266] tabular">{svc.deliveryDays}</p>
                      </div>
                    </label>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="sticky top-24 border-[#f4efe6]/10 bg-[#161923] text-[#f4efe6]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[#f4efe6]">
                <Calculator size={18} className="text-[#d9aa5b]" />
                <span>Estimated total</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedServices.length === 0 ? (
                <p className="text-sm text-[#b3b6c2]">
                  Tick one or more services on the left to compute an instant estimate.
                </p>
              ) : (
                <ul className="space-y-2 border-b border-[#f4efe6]/10 pb-4 text-sm">
                  {selectedServices.map((s) => (
                    <li key={s._id} className="flex justify-between gap-2 text-[#b3b6c2]">
                      <span>{s.name}</span>
                      <span className="font-mono text-[#f4efe6] tabular">
                        {formatServicePrice(s)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div>
                <p className="font-mono text-xs text-[#878c9c]">Estimated starting amount</p>
                <p className="mt-1 font-mono text-3xl font-medium text-[#d9aa5b] tabular">
                  {formatEstimateWithCustom(selectedServices, estimatedTotal)}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-[#b3b6c2]">
                This amount is an estimate. Final price will be confirmed personally on WhatsApp
                after reviewing your uploaded templates and scope.
              </p>

              <Button asChild variant="accent" size="lg" className="w-full">
                <Link
                  to={
                    selectedServices.length > 0
                      ? `/submit?services=${selectedServices.map((s) => s.slug).join(",")}`
                      : "/submit"
                  }
                >
                  Proceed with this selection
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
