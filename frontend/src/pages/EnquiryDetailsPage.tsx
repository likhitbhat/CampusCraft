import { useState } from "react";
import { ArrowLeft, ChatText, DownloadSimple, FileText, PaperPlaneTilt } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { PaymentCheckoutCard } from "@/components/enquiry/PaymentCheckoutCard";
import { PaymentStatusBadge } from "@/components/enquiry/PaymentStatusBadge";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
import { WhatsAppConfirmationCard } from "@/components/enquiry/WhatsAppConfirmationCard";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  downloadPrivateFile,
  getStudentEnquiryById,
  recordWhatsappOpened,
  submitDraftEnquiry,
} from "@/lib/dataService";
import { getSupabaseErrorMessage } from "@/lib/supabase";
import { usePageMeta } from "@/lib/usePageMeta";
import {
  formatBytes,
  formatDate,
  formatDateTime,
  formatEstimateWithCustom,
  formatInr,
  formatServicePrice,
} from "@/lib/utils";

export function EnquiryDetailsPage() {
  const { id } = useParams<{ id: string }>();
  usePageMeta({
    title: `${id || "Enquiry"} Details | CampusCraft`,
    description: "Inspect project specifications, WhatsApp confirmation status, and files.",
    path: `/enquiries/${id || ""}`,
    noIndex: true,
  });
  const location = useLocation();
  const queryClient = useQueryClient();
  const [actionNotice, setActionNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const locationState = location.state as {
    justSubmitted?: boolean;
    paymentSuccess?: string;
    paymentNotice?: string;
  } | null;
  const justSubmitted = Boolean(locationState?.justSubmitted);
  const paymentSuccessBanner = locationState?.paymentSuccess;
  const paymentNoticeBanner = locationState?.paymentNotice;

  const { data: enquiry, isLoading, error } = useQuery({
    queryKey: ["enquiry", id],
    queryFn: () => getStudentEnquiryById(id || ""),
    enabled: Boolean(id),
    refetchInterval: 15000,
  });

  const trackOpenedMutation = useMutation({
    mutationFn: async () => {
      if (!id) return;
      await recordWhatsappOpened(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["enquiry", id] });
    },
  });

  const submitDraftMutation = useMutation({
    mutationFn: async () => {
      if (!id) return;
      return submitDraftEnquiry(id);
    },
    onSuccess: () => {
      setActionNotice({
        type: "success",
        text: "Draft submitted. Please confirm via WhatsApp below so our coordinator receives your enquiry.",
      });
      void queryClient.invalidateQueries({ queryKey: ["enquiry", id] });
      void queryClient.invalidateQueries({ queryKey: ["my-enquiries"] });
    },
    onError: (err) => {
      setActionNotice({ type: "error", text: getSupabaseErrorMessage(err) });
    },
  });

  const handleDownload = async (fileId: string, originalName: string) => {
    if (!enquiry) return;
    setActionNotice(null);
    try {
      await downloadPrivateFile(enquiry, fileId, originalName);
    } catch (err) {
      setActionNotice({ type: "error", text: getSupabaseErrorMessage(err) });
    }
  };

  if (isLoading) {
    return <PageSkeleton />;
  }

  if (error || !enquiry) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14">
        <Alert variant="error">{getSupabaseErrorMessage(error, "Enquiry not found.")}</Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1f1b16]/10 pb-6">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm text-[#5e554a] hover:text-[#1f1b16]"
          >
            <ArrowLeft size={16} />
            <span>Back to dashboard</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl sm:text-3xl font-medium text-[#1f1b16] tabular">
              {enquiry.enquiryId}
            </h1>
            <StatusBadge status={enquiry.status} />
            <PaymentStatusBadge status={enquiry.paymentStatus} />
          </div>
          <p className="mt-1 text-sm text-[#5e554a]">{enquiry.projectInfo.projectTitle}</p>
        </div>

        {enquiry.status === "Draft" && (
          <Button
            variant="navy"
            onClick={() => submitDraftMutation.mutate()}
            disabled={submitDraftMutation.isPending}
          >
            <PaperPlaneTilt size={16} />
            <span>{submitDraftMutation.isPending ? "Submitting" : "Submit draft now"}</span>
          </Button>
        )}
      </div>

      {paymentSuccessBanner && <Alert variant="success">{paymentSuccessBanner}</Alert>}

      {paymentNoticeBanner && <Alert variant="warning">{paymentNoticeBanner}</Alert>}

      {justSubmitted && !paymentSuccessBanner && (
        <Alert variant="success">
          Enquiry <span className="font-mono font-medium">{enquiry.enquiryId}</span> has been saved.
          Complete online payment below or confirm via WhatsApp so our coordinator begins your work.
        </Alert>
      )}

      {actionNotice && <Alert variant={actionNotice.type}>{actionNotice.text}</Alert>}

      <PaymentCheckoutCard
        enquiry={enquiry}
        onPaymentSuccess={(msg) => setActionNotice({ type: "success", text: msg })}
      />

      <WhatsAppConfirmationCard
        enquiry={enquiry}
        onLinkOpened={() => trackOpenedMutation.mutate()}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Project specifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="font-medium text-[#1f1b16]">Description</p>
              <p className="mt-1 text-[#5e554a] whitespace-pre-line">
                {enquiry.projectInfo.projectDescription}
              </p>
            </div>
            <div>
              <p className="font-medium text-[#1f1b16]">Objectives</p>
              <p className="mt-1 text-[#5e554a] whitespace-pre-line">
                {enquiry.projectInfo.projectObjectives}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              <div>
                <p className="font-medium text-[#1f1b16]">Technologies</p>
                <p className="mt-0.5 text-[#5e554a]">{enquiry.projectInfo.technologiesUsed}</p>
              </div>
              <div>
                <p className="font-medium text-[#1f1b16]">Target delivery date</p>
                <p className="mt-0.5 font-mono text-xs text-[#5e554a] tabular">
                  {formatDate(enquiry.projectInfo.requiredDeliveryDate)}
                </p>
              </div>
              {enquiry.projectInfo.teamMemberNames && (
                <div>
                  <p className="font-medium text-[#1f1b16]">Team members</p>
                  <p className="mt-0.5 text-[#5e554a]">
                    {enquiry.projectInfo.teamMemberNames}
                  </p>
                </div>
              )}
              {enquiry.projectInfo.specialInstructions && (
                <div>
                  <p className="font-medium text-[#1f1b16]">Special instructions</p>
                  <p className="mt-0.5 text-[#5e554a]">
                    {enquiry.projectInfo.specialInstructions}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Services &amp; pricing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <ul className="space-y-2">
              {enquiry.selectedServices.map((s) => (
                <li key={s.slug} className="flex items-center justify-between gap-2">
                  <span className="text-[#5e554a]">{s.name}</span>
                  <span className="font-mono font-medium text-[#1f1b16] text-right tabular">
                    {formatServicePrice(s)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="border-t border-[#1f1b16]/10 pt-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5e554a]">Estimated total</span>
                <span className="font-mono font-medium text-[#1f1b16] text-right tabular">
                  {formatEstimateWithCustom(
                    enquiry.selectedServices,
                    enquiry.pricing.estimatedTotal
                  )}
                </span>
              </div>
              {enquiry.pricing.customQuote !== undefined && (
                <div className="flex items-center justify-between text-[#8f6214]">
                  <span>Custom quotation</span>
                  <span className="font-mono font-medium tabular">
                    {formatInr(enquiry.pricing.customQuote)}
                  </span>
                </div>
              )}
              {enquiry.pricing.finalQuote !== undefined && (
                <div className="flex items-center justify-between text-[#15803d]">
                  <span>Final agreed price</span>
                  <span className="font-mono font-medium tabular">
                    {formatInr(enquiry.pricing.finalQuote)}
                  </span>
                </div>
              )}
            </div>
            {enquiry.pricing.quoteNotes && (
              <p className="rounded-lg bg-[#f7f4ee] p-2.5 text-xs text-[#5e554a]">
                {enquiry.pricing.quoteNotes}
              </p>
            )}
            <p className="text-xs text-[#7b7266]">
              Estimate only. Final price is confirmed personally by our coordinator.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Uploaded & Delivered Files */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Uploaded templates &amp; files ({enquiry.files.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {enquiry.files.length === 0 ? (
              <p className="text-sm text-[#7b7266]">No files uploaded.</p>
            ) : (
              enquiry.files.map((file) => (
                <div
                  key={file.fileId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#1f1b16]/10 bg-[#ffffff] p-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText size={16} className="shrink-0 text-[#8f6214]" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#1f1b16]">{file.originalName}</p>
                      <p className="text-xs text-[#7b7266] tabular">
                        {file.category.replace(/_/g, " ")} — {formatBytes(file.size)}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleDownload(file.fileId, file.originalName)}
                  >
                    <DownloadSimple size={14} />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Delivered files ({enquiry.deliveredFiles.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {enquiry.deliveredFiles.length === 0 ? (
              <p className="text-sm text-[#7b7266]">
                Completed PPTs and reports uploaded by our team will appear here for download.
              </p>
            ) : (
              enquiry.deliveredFiles.map((file) => (
                <div
                  key={file.fileId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#15803d]/25 bg-[#dcfce7]/30 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#1f1b16]">{file.originalName}</p>
                    <p className="text-xs text-[#5e554a] tabular">{formatBytes(file.size)}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() => void handleDownload(file.fileId, file.originalName)}
                  >
                    <DownloadSimple size={14} />
                    <span>Download</span>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Admin Responses & Timeline */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ChatText size={16} className="text-[#8f6214]" />
              <span>Coordinator responses</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {enquiry.adminResponses.length === 0 ? (
              <p className="text-sm text-[#7b7266]">
                No coordinator messages yet. Once confirmed on WhatsApp, updates appear here.
              </p>
            ) : (
              enquiry.adminResponses.map((resp, idx) => (
                <div key={idx} className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3.5 text-sm">
                  <div className="flex items-center justify-between text-xs text-[#7b7266]">
                    <span className="font-medium text-[#1f1b16]">{resp.createdByName}</span>
                    <span className="tabular">{formatDateTime(resp.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-[#5e554a]">{resp.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {enquiry.statusHistory.map((item, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3 text-sm">
                <div>
                  <Badge variant="default">{item.status}</Badge>
                  {item.note && <p className="mt-1 text-xs text-[#5e554a]">{item.note}</p>}
                </div>
                <span className="text-xs text-[#7b7266] shrink-0 tabular">
                  {formatDateTime(item.updatedAt)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
