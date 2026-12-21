import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowSquareOut,
  DownloadSimple,
  FileArrowUp,
  MagnifyingGlass,
  PhoneCall,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { validateUploadFileSignature } from "@/components/enquiry/FileUploader";
import { PaymentStatusBadge } from "@/components/enquiry/PaymentStatusBadge";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import {
  adminUpdateEnquiry,
  adminUploadDeliverables,
  downloadPrivateFile,
  getAdminEnquiryDetail,
  listAdminEnquiries,
  notifyStudentQuoteReady,
} from "@/lib/dataService";
import { getSupabaseErrorMessage } from "@/lib/supabase";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatBytes, formatDate, formatDateTime, formatInr } from "@/lib/utils";
import { EnquiryStatus } from "@/types";

const FILTER_TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "contacted", label: "Contacted" },
  { key: "in_progress", label: "In progress" },
  { key: "completed", label: "Completed" },
];

const PAYMENT_FILTERS = [
  { key: "all", label: "All payments" },
  { key: "paid", label: "Paid" },
  { key: "unpaid", label: "Unpaid / Pending" },
  { key: "failed_refunded", label: "Failed / Refunded" },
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

  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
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

  const [editStatus, setEditStatus] = useState<EnquiryStatus>("Confirmed");
  const [adminNotes, setAdminNotes] = useState("");
  const [customQuote, setCustomQuote] = useState("");
  const [finalQuote, setFinalQuote] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [adminResponse, setAdminResponse] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: enquiriesData, isLoading } = useQuery({
    queryKey: ["admin-enquiries", statusFilter, paymentFilter, debouncedSearch, page],
    queryFn: () =>
      listAdminEnquiries({
        status: statusFilter,
        paymentStatus: paymentFilter,
        search: debouncedSearch,
        page,
        limit: 20,
      }),
  });

  const { data: detailData } = useQuery({
    queryKey: ["admin-enquiry-detail", selectedId],
    queryFn: () => getAdminEnquiryDetail(selectedId || ""),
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
    mutationFn: async (payload: Parameters<typeof adminUpdateEnquiry>[2]) => {
      if (!activeEnquiry) throw new Error("No enquiry loaded.");
      return adminUpdateEnquiry(activeEnquiry, user?.name || "CampusCraft Admin", payload);
    },
    onSuccess: () => {
      setFeedback("Enquiry updated successfully.");
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiries"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiry-detail", selectedId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
    onError: (err) => {
      setFeedback(getSupabaseErrorMessage(err));
    },
  });

  const uploadDeliverableMutation = useMutation({
    mutationFn: async (files: FileList) => {
      if (!activeEnquiry) throw new Error("No enquiry loaded.");
      for (const f of Array.from(files)) {
        const errMsg = await validateUploadFileSignature(f);
        if (errMsg) throw new Error(errMsg);
      }
      return adminUploadDeliverables(activeEnquiry, files);
    },
    onSuccess: () => {
      setFeedback("Delivered file uploaded for student download.");
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiry-detail", selectedId] });
    },
    onError: (err) => {
      setFeedback(getSupabaseErrorMessage(err));
    },
  });

  const notifyQuoteMutation = useMutation({
    mutationFn: async () => {
      if (!activeEnquiry) throw new Error("No enquiry loaded.");
      const updated = await adminUpdateEnquiry(
        activeEnquiry,
        user?.name || "CampusCraft Admin",
        {
          status: editStatus,
          adminNotes,
          customQuote: customQuote === "" ? null : Number(customQuote),
          finalQuote: finalQuote === "" ? null : Number(finalQuote),
          quoteNotes,
          ...(adminResponse.trim() ? { adminResponse: adminResponse.trim() } : {}),
        }
      );
      const notify = await notifyStudentQuoteReady(updated.enquiryId);
      return { updated, notify };
    },
    onSuccess: ({ notify }) => {
      const channels = [
        notify.notifiedEmail ? "Email" : null,
        notify.notifiedWhatsapp ? "WhatsApp" : null,
      ].filter(Boolean);
      setFeedback(
        channels.length > 0
          ? `Quotation saved and payment link sent via ${channels.join(" & ")}.`
          : "Quotation saved and unlocked on the student's dashboard for online payment."
      );
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiries"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiry-detail", selectedId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
    onError: (err) => {
      setFeedback(getSupabaseErrorMessage(err));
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
      <div className="border-b border-[#1f1b16]/10 pb-6">
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-sm text-[#5e554a] hover:text-[#1f1b16]"
        >
          <ArrowLeft size={16} />
          <span>Admin dashboard</span>
        </Link>
        <h1 className="font-display heading-2 mt-1 text-[#1f1b16]">Enquiry management</h1>
      </div>

      {/* Filters & Search */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.key);
                    setPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    statusFilter === tab.key
                      ? "bg-[#1f1b16] text-[#f7f4ee]"
                      : "bg-[#efe9df]/70 text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <MagnifyingGlass size={16} className="absolute left-3 top-3 text-[#7b7266]" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search ID, receipt, name, phone"
                className="pl-9"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-[#1f1b16]/10 pt-3">
            <span className="mr-1 font-mono text-[11px] text-[#7b7266]">Payment:</span>
            {PAYMENT_FILTERS.map((pf) => (
              <button
                key={pf.key}
                type="button"
                onClick={() => {
                  setPaymentFilter(pf.key);
                  setPage(1);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  paymentFilter === pf.key
                    ? "bg-[#8f6214] text-[#fdfbf7]"
                    : "bg-[#efe9df]/60 text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16]"
                }`}
              >
                {pf.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1f1b16]/10 bg-[#efe9df]/50 text-xs font-medium text-[#5e554a]">
              <tr>
                <th className="px-5 py-3 font-medium">Enquiry ID</th>
                <th className="px-5 py-3 font-medium">Student &amp; college</th>
                <th className="px-5 py-3 font-medium">Project &amp; services</th>
                <th className="px-5 py-3 font-medium">Files</th>
                <th className="px-5 py-3 font-medium">Estimate / quote</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1b16]/10">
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
                  <td colSpan={7} className="px-5 py-8 text-center text-[#7b7266]">
                    No matching enquiries found.
                  </td>
                </tr>
              ) : (
                enquiries.map((enq) => (
                  <tr key={enq._id} className="hover:bg-[#efe9df]/30">
                    <td className="px-5 py-4 font-mono font-medium text-[#8f6214] tabular">
                      {enq.enquiryId}
                      <div className="text-[11px] font-sans font-normal text-[#7b7266] mt-0.5 tabular">
                        {formatDate(enq.createdAt)}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#1f1b16]">{enq.personalInfo.studentName}</p>
                      <p className="font-mono text-xs text-[#7b7266] tabular">
                        {enq.personalInfo.whatsappNumber}
                      </p>
                      <p className="text-xs text-[#7b7266]">{enq.personalInfo.collegeName}</p>
                    </td>
                    <td className="px-5 py-4 max-w-xs">
                      <p className="font-medium text-[#1f1b16] truncate">
                        {enq.projectInfo.projectTitle}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {enq.selectedServices.map((s) => (
                          <Badge key={s.slug} variant="default" className="text-[11px]">
                            {s.name}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-[#5e554a] tabular">
                      {enq.files.length} uploaded
                    </td>
                    <td className="px-5 py-4 font-mono font-medium text-[#1f1b16] tabular">
                      {formatInr(
                        enq.pricing.finalQuote ??
                          enq.pricing.customQuote ??
                          enq.pricing.estimatedTotal
                      )}
                    </td>
                    <td className="px-5 py-4 space-y-1.5">
                      <StatusBadge status={enq.status} />
                      <div>
                        <PaymentStatusBadge status={enq.paymentStatus} />
                      </div>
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
        <div className="flex items-center justify-between text-xs text-[#5e554a] tabular">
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
                  <DialogTitle className="font-mono tabular">{activeEnquiry.enquiryId}</DialogTitle>
                  <StatusBadge status={activeEnquiry.status} />
                  <PaymentStatusBadge status={activeEnquiry.paymentStatus} />
                  {activeEnquiry.receiptNumber && (
                    <Badge variant="default">Receipt {activeEnquiry.receiptNumber}</Badge>
                  )}
                  {activeEnquiry.whatsapp.confirmedAt && (
                    <Badge variant="emerald">
                      WA confirmed {formatDateTime(activeEnquiry.whatsapp.confirmedAt)}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-[#5e554a]">{activeEnquiry.projectInfo.projectTitle}</p>
              </DialogHeader>

              {feedback && <Alert variant="info">{feedback}</Alert>}

              <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-4 text-sm">
                <div className="space-y-1">
                  <p className="font-medium text-[#1f1b16]">
                    {activeEnquiry.personalInfo.studentName}
                  </p>
                  <p className="text-[#5e554a]">
                    {activeEnquiry.personalInfo.collegeName} —{" "}
                    {activeEnquiry.personalInfo.department} ({activeEnquiry.personalInfo.semester})
                  </p>
                  <p className="text-[#5e554a]">{activeEnquiry.personalInfo.university}</p>
                  <p className="text-[#5e554a]">
                    {activeEnquiry.personalInfo.email} —{" "}
                    <span className="font-mono tabular">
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
                        <WhatsappLogo size={16} />
                        <span>Contact on WhatsApp</span>
                        <ArrowSquareOut size={14} />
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
                    <PhoneCall size={16} />
                    <span>Mark contacted</span>
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Project details</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-[#5e554a]">
                    <p>{activeEnquiry.projectInfo.projectDescription}</p>
                    <p>
                      <strong className="text-[#1f1b16]">Objectives:</strong>{" "}
                      {activeEnquiry.projectInfo.projectObjectives}
                    </p>
                    <p>
                      <strong className="text-[#1f1b16]">Tech:</strong>{" "}
                      {activeEnquiry.projectInfo.technologiesUsed}
                    </p>
                    <p className="tabular">
                      <strong className="text-[#1f1b16]">Delivery date:</strong>{" "}
                      {formatDate(activeEnquiry.projectInfo.requiredDeliveryDate)}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">
                      Uploaded templates &amp; files ({activeEnquiry.files.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {activeEnquiry.files.length === 0 ? (
                      <p className="text-xs text-[#7b7266]">No files uploaded.</p>
                    ) : (
                      activeEnquiry.files.map((f) => (
                        <div
                          key={f.fileId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#1f1b16]/10 bg-[#ffffff] p-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#1f1b16]">{f.originalName}</p>
                            <p className="text-[#7b7266] tabular">
                              {f.category.replace(/_/g, " ")} — {formatBytes(f.size)}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void downloadPrivateFile(activeEnquiry, f.fileId, f.originalName)
                            }
                          >
                            <DownloadSimple size={14} />
                          </Button>
                        </div>
                      ))
                    )}

                    <div className="pt-2 border-t border-[#1f1b16]/10">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#8f6214]/40 bg-[#efe9df]/50 px-3 py-2 text-xs font-medium text-[#1f1b16] hover:bg-[#efe9df]">
                        <FileArrowUp size={16} className="text-[#8f6214]" />
                        <span>Upload deliverable for student</span>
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

              <form
                onSubmit={handleSaveChanges}
                className="space-y-4 border-t border-[#1f1b16]/10 pt-4"
              >
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Enquiry status</Label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as EnquiryStatus)}
                      className="flex h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-[#ffffff] px-3 text-sm"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Custom quote (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={customQuote}
                      onChange={(e) => setCustomQuote(e.target.value)}
                      placeholder={String(activeEnquiry.pricing.estimatedTotal)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Final agreed quote (₹)</Label>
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
                    <Label>Internal admin notes (private)</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Call notes, template complexity, internal deadline"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Send response to student dashboard</Label>
                    <Textarea
                      value={adminResponse}
                      onChange={(e) => setAdminResponse(e.target.value)}
                      placeholder="Message visible to the student in their dashboard"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Quotation notes</Label>
                  <Input
                    value={quoteNotes}
                    onChange={(e) => setQuoteNotes(e.target.value)}
                    placeholder="Includes 25 slides and 4 UML diagrams"
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button type="button" variant="outline" onClick={closeDialog}>
                    Close
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={notifyQuoteMutation.isPending || updateMutation.isPending}
                    onClick={() => notifyQuoteMutation.mutate()}
                  >
                    {notifyQuoteMutation.isPending
                      ? "Sending quote..."
                      : "Save & notify student to pay quote"}
                  </Button>
                  <Button type="submit" variant="navy" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? "Saving" : "Save changes"}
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
            <DialogTitle>Confirm enquiry cancellation</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[#5e554a]">
            Are you sure you want to mark{" "}
            <strong className="font-mono text-[#1f1b16]">{activeEnquiry?.enquiryId}</strong> as
            Cancelled? This updates the student dashboard status.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmCancelOpen(false)}>
              Keep active
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmCancelOpen(false);
                commitSaveChanges();
              }}
            >
              Mark cancelled
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
