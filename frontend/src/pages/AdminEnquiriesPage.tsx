import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileUp,
  MessageCircle,
  PhoneCall,
  Search,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, downloadPrivateFile, getApiErrorMessage } from "@/lib/api";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatBytes, formatDate, formatDateTime, formatInr } from "@/lib/utils";
import { Enquiry, EnquiryStatus } from "@/types";

const FILTER_TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "contacted", label: "Contacted" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
];

const ALL_STATUSES: EnquiryStatus[] = [
  "Draft",
  "Submitted",
  "Awaiting WhatsApp Confirmation",
  "Confirmed",
  "Under Review",
  "Contacted",
  "Work in Progress",
  "Completed",
  "Cancelled",
];

export function AdminEnquiriesPage() {
  usePageMeta({
    title: "Enquiry Management | CampusCraft Admin",
    description: "Manage student enquiries, quotations, and deliverables.",
    path: "/admin/enquiries",
    noIndex: true,
  });

  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("open"));

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Form states inside detail dialog
  const [editStatus, setEditStatus] = useState<EnquiryStatus>("Confirmed");
  const [adminNotes, setAdminNotes] = useState("");
  const [customQuote, setCustomQuote] = useState("");
  const [finalQuote, setFinalQuote] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [adminResponse, setAdminResponse] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: enquiriesData, isLoading } = useQuery({
    queryKey: ["admin-enquiries", statusFilter, debouncedSearch, page],
    queryFn: async () => {
      const res = await api.get<{
        enquiries: Enquiry[];
        pagination?: { page: number; limit: number; total: number; totalPages: number };
      }>("/admin/enquiries", {
        params: { status: statusFilter, search: debouncedSearch, page, limit: 20 },
      });
      return res.data;
    },
  });

  const { data: detailData } = useQuery({
    queryKey: ["admin-enquiry-detail", selectedId],
    queryFn: async () => {
      const res = await api.get<{ enquiry: Enquiry; whatsappContactLink: string }>(
        `/admin/enquiries/${selectedId}`
      );
      return res.data;
    },
    enabled: Boolean(selectedId),
  });

  const activeEnquiry = detailData?.enquiry;

  useEffect(() => {
    if (!activeEnquiry) return;
    setEditStatus(activeEnquiry.status);
    setAdminNotes(activeEnquiry.adminNotes ?? "");
    setCustomQuote(
      activeEnquiry.pricing.customQuote !== undefined
        ? String(activeEnquiry.pricing.customQuote)
        : ""
    );
    setFinalQuote(
      activeEnquiry.pricing.finalQuote !== undefined
        ? String(activeEnquiry.pricing.finalQuote)
        : ""
    );
    setQuoteNotes(activeEnquiry.pricing.quoteNotes ?? "");
    setAdminResponse("");
  }, [activeEnquiry]);

  const updateMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await api.patch<{ enquiry: Enquiry }>(
        `/admin/enquiries/${selectedId}`,
        payload
      );
      return res.data.enquiry;
    },
    onSuccess: () => {
      setFeedback("Enquiry updated successfully.");
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiries"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiry-detail", selectedId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
    onError: (err) => {
      setFeedback(getApiErrorMessage(err));
    },
  });

  const uploadDeliverableMutation = useMutation({
    mutationFn: async (files: FileList) => {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append("files", f));
      await api.post(`/admin/enquiries/${selectedId}/deliverables`, formData);
    },
    onSuccess: () => {
      setFeedback("Delivered file uploaded for student download.");
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiry-detail", selectedId] });
    },
    onError: (err) => {
      setFeedback(getApiErrorMessage(err));
    },
  });

  const commitSaveChanges = () => {
    setFeedback(null);
    updateMutation.mutate({
      status: editStatus,
      adminNotes,
      customQuote: customQuote === "" ? null : Number(customQuote),
      finalQuote: finalQuote === "" ? null : Number(finalQuote),
      quoteNotes,
      ...(adminResponse.trim() ? { adminResponse: adminResponse.trim() } : {}),
    });
  };

  const handleSaveChanges = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      editStatus === "Cancelled" &&
      activeEnquiry &&
      activeEnquiry.status !== "Cancelled"
    ) {
      setConfirmCancelOpen(true);
      return;
    }
    commitSaveChanges();
  };

  const closeDialog = () => {
    setSelectedId(null);
    setConfirmCancelOpen(false);
    setFeedback(null);
    searchParams.delete("open");
    setSearchParams(searchParams);
  };

  const enquiries = enquiriesData?.enquiries ?? [];
  const pagination = enquiriesData?.pagination;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Admin Dashboard
          </Link>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-950">Enquiry Management</h1>
        </div>
      </div>

      {/* Filters & Search */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  statusFilter === tab.key
                    ? "bg-blue-950 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, phone, or CC-2026-001..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Enquiry ID</th>
                <th className="px-5 py-3">Student & College</th>
                <th className="px-5 py-3">Project & Services</th>
                <th className="px-5 py-3">Files</th>
                <th className="px-5 py-3">Estimate / Quote</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-6">
                    <div className="space-y-3">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  </td>
                </tr>
              ) : enquiries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                    No matching enquiries found.
                  </td>
                </tr>
              ) : (
                enquiries.map((enq) => (
                  <tr key={enq._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-mono font-bold text-blue-950">
                      {enq.enquiryId}
                      <div className="text-[11px] font-sans font-normal text-slate-500 mt-0.5">
                        {formatDate(enq.createdAt)}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">
                        {enq.personalInfo.studentName}
                      </p>
                      <p className="text-xs text-slate-500">{enq.personalInfo.whatsappNumber}</p>
                      <p className="text-xs text-slate-500">{enq.personalInfo.collegeName}</p>
                    </td>
                    <td className="px-5 py-4 max-w-xs">
                      <p className="font-medium text-slate-900 truncate">
                        {enq.projectInfo.projectTitle}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {enq.selectedServices.map((s) => (
                          <Badge key={s.slug} variant="default" className="text-[10px]">
                            {s.name}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      {enq.files.length} uploaded
                    </td>
                    <td className="px-5 py-4 font-bold text-slate-900">
                      {formatInr(
                        enq.pricing.finalQuote ??
                          enq.pricing.customQuote ??
                          enq.pricing.estimatedTotal
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={enq.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedId(enq.enquiryId)}
                      >
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} enquiries)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Detail & Management Dialog */}
      <Dialog open={Boolean(selectedId)} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="max-w-4xl">
          {activeEnquiry ? (
            <div className="space-y-6">
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-3 pr-8">
                  <DialogTitle>{activeEnquiry.enquiryId}</DialogTitle>
                  <StatusBadge status={activeEnquiry.status} />
                  {activeEnquiry.whatsapp.confirmedAt && (
                    <Badge variant="emerald">
                      WA Confirmed {formatDateTime(activeEnquiry.whatsapp.confirmedAt)}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-slate-600">
                  {activeEnquiry.projectInfo.projectTitle}
                </p>
              </DialogHeader>

              {feedback && <Alert variant="info">{feedback}</Alert>}

              {/* Student & WhatsApp Actions */}
              <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <div className="space-y-1">
                  <p className="font-bold text-slate-900">
                    {activeEnquiry.personalInfo.studentName}
                  </p>
                  <p className="text-slate-600">
                    {activeEnquiry.personalInfo.collegeName} •{" "}
                    {activeEnquiry.personalInfo.department} (
                    {activeEnquiry.personalInfo.semester})
                  </p>
                  <p className="text-slate-600">{activeEnquiry.personalInfo.university}</p>
                  <p className="text-slate-600">
                    {activeEnquiry.personalInfo.email} •{" "}
                    <span className="font-mono">
                      {activeEnquiry.personalInfo.whatsappNumber}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {detailData?.whatsappContactLink && (
                    <Button asChild variant="whatsapp" size="sm">
                      <a
                        href={detailData.whatsappContactLink}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Contact on WhatsApp
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="navy"
                    size="sm"
                    onClick={() => updateMutation.mutate({ markContacted: true })}
                    disabled={updateMutation.isPending}
                  >
                    <PhoneCall className="h-4 w-4" />
                    Mark Contacted
                  </Button>
                </div>
              </div>

              {/* Project Description & Uploaded Files */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Project Details</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-slate-700">
                    <p>{activeEnquiry.projectInfo.projectDescription}</p>
                    <p>
                      <strong>Objectives:</strong> {activeEnquiry.projectInfo.projectObjectives}
                    </p>
                    <p>
                      <strong>Tech:</strong> {activeEnquiry.projectInfo.technologiesUsed}
                    </p>
                    <p>
                      <strong>Delivery Date:</strong>{" "}
                      {formatDate(activeEnquiry.projectInfo.requiredDeliveryDate)}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">
                      Uploaded Templates & Files ({activeEnquiry.files.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {activeEnquiry.files.length === 0 ? (
                      <p className="text-xs text-slate-500">No files uploaded.</p>
                    ) : (
                      activeEnquiry.files.map((f) => (
                        <div
                          key={f.fileId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">
                              {f.originalName}
                            </p>
                            <p className="text-slate-500">
                              {f.category.replace(/_/g, " ")} • {formatBytes(f.size)}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void downloadPrivateFile(
                                activeEnquiry.enquiryId,
                                f.fileId,
                                f.originalName
                              )
                            }
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))
                    )}

                    <div className="pt-2 border-t border-slate-100">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-cyan-400 bg-cyan-50/50 px-3 py-2 text-xs font-semibold text-cyan-900 hover:bg-cyan-50">
                        <FileUp className="h-4 w-4" />
                        Upload Deliverable for Student
                        <input
                          type="file"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                              uploadDeliverableMutation.mutate(e.target.files);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Admin Update Form */}
              <form onSubmit={handleSaveChanges} className="space-y-4 border-t pt-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Enquiry Status</Label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as EnquiryStatus)}
                      className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Custom Quote (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={customQuote}
                      onChange={(e) => setCustomQuote(e.target.value)}
                      placeholder={String(activeEnquiry.pricing.estimatedTotal)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Final Agreed Quote (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={finalQuote}
                      onChange={(e) => setFinalQuote(e.target.value)}
                      placeholder="Optional"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Internal Admin Notes (Private)</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Call notes, template complexity, internal deadline..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Send Response to Student Dashboard</Label>
                    <Textarea
                      value={adminResponse}
                      onChange={(e) => setAdminResponse(e.target.value)}
                      placeholder="Message visible to the student in their dashboard..."
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Quotation Notes</Label>
                  <Input
                    value={quoteNotes}
                    onChange={(e) => setQuoteNotes(e.target.value)}
                    placeholder="Includes 25 slides + 4 custom UML diagrams"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={closeDialog}>
                    Close
                  </Button>
                  <Button type="submit" variant="navy" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-4 py-4">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Enquiry Cancellation</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600">
            Are you sure you want to mark <strong>{activeEnquiry?.enquiryId}</strong> as{" "}
            <strong>Cancelled</strong>? This updates the student&apos;s dashboard status.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmCancelOpen(false)}>
              Keep Active
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmCancelOpen(false);
                commitSaveChanges();
              }}
            >
              Yes, Mark Cancelled
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
