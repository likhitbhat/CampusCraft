import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  Download,
  FilePlus2,
  MessageCircle,
  Search,
} from "lucide-react";
import { Link } from "react-router-dom";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import { api, downloadPrivateFile } from "@/lib/api";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatDate, formatInr } from "@/lib/utils";
import { Enquiry } from "@/types";

export function StudentDashboardPage() {
  usePageMeta({
    title: "Student Dashboard | CampusCraft",
    description: "Track your submitted enquiries and WhatsApp confirmation status.",
    path: "/dashboard",
    noIndex: true,
  });

  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["my-enquiries"],
    queryFn: async () => {
      const res = await api.get<{ enquiries: Enquiry[] }>("/enquiries/my");
      return res.data.enquiries;
    },
  });

  const enquiries = Array.isArray(data) ? data : [];
  const confirmedCount = enquiries.filter((e) => Boolean(e.whatsapp.confirmedAt)).length;
  const pendingWaCount = enquiries.filter(
    (e) => e.status === "Awaiting WhatsApp Confirmation"
  ).length;
  const completedCount = enquiries.filter((e) => e.status === "Completed").length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge variant="cyan">Student Dashboard</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-950">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm text-slate-600">
            {user?.collegeName} • {user?.department}
          </p>
        </div>
        <Button asChild variant="navy" size="lg">
          <Link to="/submit">
            <FilePlus2 className="h-4 w-4" />
            Submit Another Enquiry
          </Link>
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Enquiries", value: enquiries.length, icon: Search },
          { label: "Awaiting WhatsApp", value: pendingWaCount, icon: Clock },
          { label: "Confirmed Enquiries", value: confirmedCount, icon: CheckCircle2 },
          { label: "Completed Projects", value: completedCount, icon: Download },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {stat.label}
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-950">{stat.value}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-blue-950">
                <stat.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Enquiries List */}
      <Card>
        <CardHeader className="border-b border-slate-100">
          <CardTitle>Your Submitted Enquiries</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : enquiries.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-slate-600">You have not submitted any project enquiries yet.</p>
              <Button asChild variant="accent">
                <Link to="/submit">Submit Your First Project</Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {enquiries.map((enq) => (
                <div
                  key={enq._id}
                  className="flex flex-col gap-4 p-6 transition hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-blue-950">
                        {enq.enquiryId}
                      </span>
                      <StatusBadge status={enq.status} />
                      <span className="text-xs text-slate-500">
                        Submitted {formatDate(enq.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {enq.projectInfo.projectTitle}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {enq.selectedServices.map((s) => (
                        <Badge key={s.slug} variant="default">
                          {s.name}
                        </Badge>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                      <span className="flex items-center gap-1">
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                        WhatsApp:{" "}
                        {enq.whatsapp.confirmedAt
                          ? "Verified Confirmed"
                          : "Awaiting Verified Confirmation"}
                      </span>
                      {enq.adminResponses.length > 0 && (
                        <span className="font-medium text-cyan-700">
                          {enq.adminResponses.length} admin response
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
                            onClick={() =>
                              void downloadPrivateFile(
                                enq.enquiryId,
                                df.fileId,
                                df.originalName
                              )
                            }
                          >
                            <Download className="h-3.5 w-3.5" />
                            {df.originalName}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-row items-center justify-between gap-4 lg:flex-col lg:items-end">
                    <div className="text-right">
                      <p className="text-xs text-slate-500">
                        {enq.pricing.finalQuote ?? enq.pricing.customQuote
                          ? "Quoted Price"
                          : "Estimated Price"}
                      </p>
                      <p className="text-xl font-extrabold text-blue-950">
                        {formatInr(
                          enq.pricing.finalQuote ??
                            enq.pricing.customQuote ??
                            enq.pricing.estimatedTotal
                        )}
                      </p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/enquiries/${enq.enquiryId}`}>View Details</Link>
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
