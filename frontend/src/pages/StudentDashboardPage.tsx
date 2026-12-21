import { useState } from "react";
import { Download, FilePlus, Receipt } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { PaymentStatusBadge } from "@/components/enquiry/PaymentStatusBadge";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import { downloadPrivateFile, listMyEnquiries } from "@/lib/dataService";
import { getSupabaseErrorMessage } from "@/lib/supabase";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatDate, formatInr } from "@/lib/utils";

export function StudentDashboardPage() {
  usePageMeta({
    title: "Student Dashboard | CampusCraft",
    description: "Track your submitted enquiries, online payments, receipts, and deliverables.",
    path: "/dashboard",
    noIndex: true,
  });

  const { user } = useAuth();
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["my-enquiries"],
    queryFn: listMyEnquiries,
  });

  const enquiries = Array.isArray(data) ? data : [];
  const confirmedCount = enquiries.filter(
    (e) => e.paymentStatus === "paid" || e.status === "Confirmed"
  ).length;
  const pendingPayCount = enquiries.filter(
    (e) => e.status !== "Draft" && e.status !== "Cancelled" && e.paymentStatus !== "paid"
  ).length;
  const completedCount = enquiries.filter((e) => e.status === "Completed").length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#1f1b16]/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs text-[#8f6214]">Student workspace</p>
          <h1 className="font-display heading-2 mt-1 text-[#1f1b16]">Student enquiries</h1>
          <p className="text-sm text-[#5e554a]">
            {user?.name} — {user?.collegeName}, {user?.department}
          </p>
        </div>
        <Button asChild variant="navy" size="lg">
          <Link to="/submit">
            <FilePlus size={16} />
            <span>Submit another enquiry</span>
          </Link>
        </Button>
      </div>

      {/* Summary Stats — compact numbers-only cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total enquiries", value: enquiries.length, sub: "All submissions" },
          { label: "Awaiting payment", value: pendingPayCount, sub: "Unpaid or quote review" },
          { label: "Paid / confirmed", value: confirmedCount, sub: "Active orders" },
          { label: "Completed projects", value: completedCount, sub: "Delivered files ready" },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#5e554a]">{stat.label}</p>
              <p className="font-mono text-3xl font-medium text-[#1f1b16] tabular">
                {stat.value}
              </p>
              <p className="text-xs text-[#7b7266]">{stat.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Enquiries List */}
      {downloadError && <Alert variant="error">{downloadError}</Alert>}
      <Card>
        <CardHeader className="border-b border-[#1f1b16]/10">
          <CardTitle>Submitted enquiries</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : enquiries.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-[#5e554a]">
                You have not submitted any project enquiries yet.
              </p>
              <Button asChild variant="navy">
                <Link to="/submit">Submit your first project</Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[#1f1b16]/10">
              {enquiries.map((enq) => (
                <div
                  key={enq._id}
                  className="flex flex-col gap-4 p-6 transition-colors duration-150 hover:bg-[#efe9df]/30 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-medium text-[#1f1b16] tabular">
                        {enq.enquiryId}
                      </span>
                      <StatusBadge status={enq.status} />
                      <PaymentStatusBadge status={enq.paymentStatus} />
                      <span className="text-xs text-[#7b7266] tabular">
                        Submitted {formatDate(enq.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-lg font-medium text-[#1f1b16]">
                      {enq.projectInfo.projectTitle}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {enq.selectedServices.map((s) => (
                        <Badge key={s.slug} variant="default">
                          {s.name}
                        </Badge>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#5e554a] pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <Receipt size={14} className="text-[#8f6214]" />
                        <span>
                          {enq.receiptNumber
                            ? `Receipt ${enq.receiptNumber}`
                            : "Online checkout available on details"}
                        </span>
                      </span>
                      {enq.adminResponses.length > 0 && (
                        <span className="font-medium text-[#8f6214] tabular">
                          {enq.adminResponses.length} coordinator response
                          {enq.adminResponses.length > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>

                    {enq.deliveredFiles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {enq.deliveredFiles.map((df) => (
                          <Button
                            key={df.fileId}
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setDownloadError(null);
                              void downloadPrivateFile(enq, df.fileId, df.originalName).catch(
                                (err) => setDownloadError(getSupabaseErrorMessage(err))
                              );
                            }}
                          >
                            <Download size={14} />
                            <span>{df.originalName}</span>
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-row items-center justify-between gap-4 lg:flex-col lg:items-end">
                    <div className="text-right">
                      <p className="text-xs text-[#7b7266]">
                        {enq.pricing.finalQuote ?? enq.pricing.customQuote
                          ? "Quoted price"
                          : "Estimated price"}
                      </p>
                      <p className="font-mono text-xl font-medium text-[#1f1b16] tabular">
                        {formatInr(
                          enq.pricing.finalQuote ??
                            enq.pricing.customQuote ??
                            enq.pricing.estimatedTotal
                        )}
                      </p>
                    </div>
                    <Button asChild variant={enq.paymentStatus !== "paid" ? "navy" : "outline"} size="sm">
                      <Link to={`/enquiries/${enq.enquiryId}`}>
                        {enq.paymentStatus === "paid"
                          ? "View details & receipt"
                          : "View details / Pay online"}
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
