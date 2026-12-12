import React, { useState } from "react";
import { ArrowLeft, FloppyDisk, Plus } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, getApiErrorMessage } from "@/lib/api";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatInr } from "@/lib/utils";
import { ServiceCategory, ServiceItem } from "@/types";

export function AdminPricingPage() {
  usePageMeta({
    title: "Pricing Management | CampusCraft Admin",
    description: "Manage CampusCraft service catalog and starting prices.",
    path: "/admin/pricing",
    noIndex: true,
  });

  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Record<string, Partial<ServiceItem>>>({});
  const [pendingToggle, setPendingToggle] = useState<ServiceItem | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [newService, setNewService] = useState({
    name: "",
    category: "report" as ServiceCategory,
    startingPrice: "150",
    isCustomPrice: false,
    priceLabel: "",
    deliveryDays: "2-3 days",
    description: "",
    isPackage: false,
  });

  const { data: services, isLoading } = useQuery({
    queryKey: ["admin-services"],
    queryFn: async () => {
      const res = await api.get<{ services: ServiceItem[] }>("/admin/services");
      return res.data.services;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<ServiceItem> }) => {
      await api.patch(`/admin/services/${id}`, patch);
    },
    onSuccess: () => {
      setNotice({ type: "success", text: "Service pricing updated." });
      void queryClient.invalidateQueries({ queryKey: ["admin-services"] });
      void queryClient.invalidateQueries({ queryKey: ["public-services"] });
    },
    onError: (err) => {
      setNotice({ type: "error", text: getApiErrorMessage(err) });
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await api.post("/admin/services", {
        ...newService,
        startingPrice: Number(newService.startingPrice),
        features: [],
      });
    },
    onSuccess: () => {
      setNotice({ type: "success", text: "New service added to catalog." });
      setNewService({
        name: "",
        category: "report",
        startingPrice: "150",
        isCustomPrice: false,
        priceLabel: "",
        deliveryDays: "2-3 days",
        description: "",
        isPackage: false,
      });
      void queryClient.invalidateQueries({ queryKey: ["admin-services"] });
      void queryClient.invalidateQueries({ queryKey: ["public-services"] });
    },
    onError: (err) => {
      setNotice({ type: "error", text: getApiErrorMessage(err) });
    },
  });

  const handleFieldChange = (id: string, field: keyof ServiceItem, value: unknown) => {
    setEditing((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    createMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-[#1f1b16]/10 pb-6">
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-sm text-[#5e554a] hover:text-[#1f1b16]"
        >
          <ArrowLeft size={16} />
          <span>Admin dashboard</span>
        </Link>
        <h1 className="font-display heading-2 mt-1 text-[#1f1b16]">Pricing management</h1>
        <p className="text-sm text-[#5e554a]">
          Edit starting prices, delivery timelines, and active status for CampusCraft services.
        </p>
      </div>

      {notice && <Alert variant={notice.type}>{notice.text}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Existing services &amp; starting prices</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : (
            (Array.isArray(services) ? services : []).map((svc) => {
              const draft = editing[svc._id] ?? {};
              const priceVal = draft.startingPrice ?? svc.startingPrice;
              const daysVal = draft.deliveryDays ?? svc.deliveryDays;
              const activeVal = draft.isActive ?? svc.isActive;

              return (
                <div
                  key={svc._id}
                  className="grid gap-4 rounded-xl border border-[#1f1b16]/10 bg-[#ffffff] p-4 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-5 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#1f1b16]">{svc.name}</span>
                      <Badge variant={activeVal ? "emerald" : "default"}>
                        {activeVal ? "Active" : "Hidden"}
                      </Badge>
                      {svc.isCustomPrice && <Badge variant="brass">Custom / project</Badge>}
                    </div>
                    <p className="text-xs text-[#5e554a]">{svc.description}</p>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-xs">Price (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      disabled={Boolean(svc.isCustomPrice)}
                      value={priceVal}
                      onChange={(e) =>
                        handleFieldChange(svc._id, "startingPrice", Number(e.target.value))
                      }
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-xs">Delivery</Label>
                    <Input
                      value={daysVal}
                      onChange={(e) =>
                        handleFieldChange(svc._id, "deliveryDays", e.target.value)
                      }
                    />
                  </div>

                  <div className="sm:col-span-3 flex items-center justify-end gap-2 pt-3 sm:pt-5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (activeVal) {
                          setPendingToggle(svc);
                        } else {
                          updateMutation.mutate({
                            id: svc._id,
                            patch: { isActive: true },
                          });
                        }
                      }}
                    >
                      {activeVal ? "Disable" : "Enable"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="navy"
                      onClick={() =>
                        updateMutation.mutate({
                          id: svc._id,
                          patch: {
                            startingPrice: priceVal,
                            deliveryDays: daysVal,
                          },
                        })
                      }
                    >
                      <FloppyDisk size={14} />
                      <span className="tabular">
                        Save ({svc.isCustomPrice ? "Custom" : formatInr(priceVal)})
                      </span>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Add Service */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus size={18} className="text-[#8f6214]" />
            <span>Add new service</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Service name</Label>
                <Input
                  required
                  value={newService.name}
                  onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                  placeholder="IEEE research paper formatting"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  value={newService.category}
                  onChange={(e) =>
                    setNewService({
                      ...newService,
                      category: e.target.value as ServiceCategory,
                    })
                  }
                  className="flex h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-[#ffffff] px-3 text-sm"
                >
                  <option value="presentation">Presentation</option>
                  <option value="report">Report</option>
                  <option value="planning">Planning</option>
                  <option value="diagram">Diagram</option>
                  <option value="development">Project building</option>
                  <option value="package">Package</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Starting price (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={newService.startingPrice}
                  onChange={(e) =>
                    setNewService({ ...newService, startingPrice: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Description</Label>
                <Textarea
                  required
                  value={newService.description}
                  onChange={(e) =>
                    setNewService({ ...newService, description: e.target.value })
                  }
                  placeholder="Describe deliverables included in this service"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Typical delivery</Label>
                <Input
                  required
                  value={newService.deliveryDays}
                  onChange={(e) =>
                    setNewService({ ...newService, deliveryDays: e.target.value })
                  }
                />
              </div>
            </div>

            <Button type="submit" variant="navy" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Adding" : "Add service"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(pendingToggle)}
        onOpenChange={(open) => !open && setPendingToggle(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Disable service</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[#5e554a]">
            Are you sure you want to hide <strong>{pendingToggle?.name}</strong> from students?
            Existing enquiries referencing it remain unaffected.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPendingToggle(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (pendingToggle) {
                  updateMutation.mutate({
                    id: pendingToggle._id,
                    patch: { isActive: false },
                  });
                }
                setPendingToggle(null);
              }}
            >
              Disable service
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
