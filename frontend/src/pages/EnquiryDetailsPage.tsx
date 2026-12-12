import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, FileText, MessageSquare, Send } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
import { WhatsAppConfirmationCard } from "@/components/enquiry/WhatsAppConfirmationCard";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageSkeleton } from "@/components/ui/skeleton";
import { api, downloadPrivateFile, getApiErrorMessage } from "@/lib/api";
import { usePageMeta } from "@/lib/usePageMeta";
import {
  formatBytes,
  formatDate,
  formatDateTime,
  formatEstimateWithCustom,
  formatInr,
  formatServicePrice,
} from "@/lib/utils";
import { Enquiry } from "@/types";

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
  const justSubmitted = Boolean(
    (location.state as { justSubmitted?: boolean } | null)?.justSubmitted
  );

  const { data: enquiry, isLoading, error } = useQuery({
    queryKey: ["enquiry", id],
    queryFn: async () => {
      const res = await api.get<{ enquiry: Enquiry }>(`/enquiries/${id}`);
      return res.data.enquiry;
    },
    enabled: Boolean(id),
    refetchInterval: 15000, // Refresh periodically so webhook confirmation reflects live
  });

  const trackOpenedMutation = useMutation({
    mutationFn: async () => {
      if (!id) return;
      await api.post(`/enquiries/${id}/whatsapp-opened`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["enquiry", id] });
    },
  });

  const submitDraftMutation = useMutation({
    mutationFn: async () => {
      if (!id) return;
      await api.post(`/enquiries/${id}/submit-draft`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["enquiry", id] });
      void queryClient.invalidateQueries({ queryKey: ["my-enquiries"] });
    },
  });

  if (isLoading) {
    return <PageSkeleton />;
  }

  if (error || !enquiry) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14">
        <Alert variant="error">{getApiErrorMessage(error, "Enquiry not found.")}</Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950">
              {enquiry.enquiryId}
            </h1>
            <StatusBadge status={enquiry.status} />
          </div>
          <p className="mt-1 text-sm text-slate-600">{enquiry.projectInfo.projectTitle}</p>
        </div>

        {enquiry.status === "Draft" && (
          <Button
            variant="navy"
            onClick={() => submitDraftMutation.mutate()}
            disabled={submitDraftMutation.isPending}
          >
            <Send className="h-4 w-4" />
            {submitDraftMutation.isPending ? "Submitting..." : "Submit Draft Now"}
          </Button>
        )}
      </div>

      {justSubmitted && (
        <Alert variant="success">
          Enquiry <strong>{enquiry.enquiryId}</strong> has been saved! Please complete your
          WhatsApp confirmation below so our administrator is notified.
        </Alert>
      )}

      <WhatsAppConfirmationCard
        enquiry={enquiry}
        onLinkOpened={() => trackOpenedMutation.mutate()}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Project Specifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="font-semibold text-slate-700">Description</p>
              <p className="mt-1 text-slate-600 whitespace-pre-line">
                {enquiry.projectInfo.projectDescription}
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-700">Objectives</p>
              <p className="mt-1 text-slate-600 whitespace-pre-line">
                {enquiry.projectInfo.projectObjectives}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              <div>
                <p className="font-semibold text-slate-700">Technologies</p>
                <p className="mt-0.5 text-slate-600">{enquiry.projectInfo.technologiesUsed}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-700">Target Delivery Date</p>
                <p className="mt-0.5 text-slate-600">
                  {formatDate(enquiry.projectInfo.requiredDeliveryDate)}
                </p>
              </div>
              {enquiry.projectInfo.teamMemberNames && (
                <div>
                  <p className="font-semibold text-slate-700">Team Members</p>
                  <p className="mt-0.5 text-slate-600">
                    {enquiry.projectInfo.teamMemberNames}
                  </p>
                </div>
              )}
              {enquiry.projectInfo.specialInstructions && (
                <div>
                  <p className="font-semibold text-slate-700">Special Instructions</p>
                  <p className="mt-0.5 text-slate-600">
                    {enquiry.projectInfo.specialInstructions}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Services & Pricing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <ul className="space-y-2">
              {enquiry.selectedServices.map((s) => (
                <li key={s.slug} className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">{s.name}</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {formatServicePrice(s)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="border-t border-slate-200 pt-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Estimated Total</span>
                <span className="font-bold text-blue-950 text-right">
                  {formatEstimateWithCustom(
                    enquiry.selectedServices,
                    enquiry.pricing.estimatedTotal
                  )}
                </span>
              </div>
              {enquiry.pricing.customQuote !== undefined && (
                <div className="flex items-center justify-between text-cyan-800">
                  <span>Custom Quotation</span>
                  <span className="font-bold">{formatInr(enquiry.pricing.customQuote)}</span>
                </div>
              )}
              {enquiry.pricing.finalQuote !== undefined && (
                <div className="flex items-center justify-between text-emerald-800">
                  <span>Final Agreed Price</span>
                  <span className="font-bold">{formatInr(enquiry.pricing.finalQuote)}</span>
                </div>
              )}
            </div>
            {enquiry.pricing.quoteNotes && (
              <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                {enquiry.pricing.quoteNotes}
              </p>
            )}
            <p className="text-xs text-slate-400">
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
              Uploaded Templates & Files ({enquiry.files.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {enquiry.files.length === 0 ? (
              <p className="text-sm text-slate-500">No files uploaded.</p>
            ) : (
              enquiry.files.map((file) => (
                <div
                  key={file.fileId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-cyan-600" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {file.originalName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {file.category.replace(/_/g, " ")} • {formatBytes(file.size)}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void downloadPrivateFile(
                        enquiry.enquiryId,
                        file.fileId,
                        file.originalName
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Delivered Files ({enquiry.deliveredFiles.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {enquiry.deliveredFiles.length === 0 ? (
              <p className="text-sm text-slate-500">
                Completed PPTs and reports uploaded by our team will appear here for download.
              </p>
            ) : (
              enquiry.deliveredFiles.map((file) => (
                <div
                  key={file.fileId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{file.originalName}</p>
                    <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() =>
                      void downloadPrivateFile(
                        enquiry.enquiryId,
                        file.fileId,
                        file.originalName
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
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
              <MessageSquare className="h-4 w-4 text-cyan-600" />
              Administrator Responses
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {enquiry.adminResponses.length === 0 ? (
              <p className="text-sm text-slate-500">
                No administrator messages yet. Once confirmed on WhatsApp, updates will appear
                here.
              </p>
            ) : (
              enquiry.adminResponses.map((resp, idx) => (
                <div key={idx} className="rounded-xl bg-slate-50 p-3.5 text-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">{resp.createdByName}</span>
                    <span>{formatDateTime(resp.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-slate-700">{resp.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {enquiry.statusHistory.map((item, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3 text-sm">
                <div>
                  <Badge variant="default">{item.status}</Badge>
                  {item.note && <p className="mt-1 text-xs text-slate-600">{item.note}</p>}
                </div>
                <span className="text-xs text-slate-400 shrink-0">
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
