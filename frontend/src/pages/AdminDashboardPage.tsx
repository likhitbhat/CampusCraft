import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  DollarSign,
  FolderKanban,
  Inbox,
  PhoneCall,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatDate, formatInr } from "@/lib/utils";
import { AdminAnalytics, Enquiry } from "@/types";

export function AdminDashboardPage() {
  usePageMeta({
    title: "Admin Dashboard | CampusCraft",
    description: "CampusCraft administrator overview and enquiry analytics.",
    path: "/admin",
    noIndex: true,
  });

  const { data: analyticsData, isLoading: loadingStats } = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: async () => {
      const res = await api.get<{ analytics: AdminAnalytics }>("/admin/analytics");
      return res.data.analytics;
    },
  });

  const { data: enquiriesData } = useQuery({
    queryKey: ["admin-enquiries", "all", ""],
    queryFn: async () => {
      const res = await api.get<{ enquiries: Enquiry[] }>("/admin/enquiries");
      return res.data.enquiries;
    },
  });

  const analytics = analyticsData;
  const recent = (Array.isArray(enquiriesData) ? enquiriesData : []).slice(0, 6);

  const metricCards = [
    { label: "Total Enquiries", value: analytics?.totalEnquiries ?? 0, icon: Inbox },
    { label: "New Enquiries", value: analytics?.newEnquiries ?? 0, icon: Sparkles },
    {
      label: "Confirmed Enquiries",
      value: analytics?.confirmedEnquiries ?? 0,
      icon: CheckCircle2,
    },
    { label: "Pending Confirmations", value: analytics?.pendingConfirmations ?? 0, icon: Clock },
    { label: "Contacted Students", value: analytics?.contactedStudents ?? 0, icon: PhoneCall },
    { label: "Active Projects", value: analytics?.activeProjects ?? 0, icon: FolderKanban },
    {
      label: "Completed Projects",
      value: analytics?.completedProjects ?? 0,
      icon: CheckCircle2,
    },
    {
      label: "Est. Business Value",
      value: formatInr(analytics?.estimatedBusinessValue ?? 0),
      icon: DollarSign,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge variant="navy">Administrator Console</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-950">Admin Dashboard</h1>
          <p className="text-sm text-slate-600">
            Monitor WhatsApp confirmations, manage student enquiries, and configure service
            pricing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline">
            <Link to="/admin/pricing">
              <SlidersHorizontal className="h-4 w-4" />
              Pricing Management
            </Link>
          </Button>
          <Button asChild variant="navy">
            <Link to="/admin/enquiries">Manage All Enquiries</Link>
          </Button>
        </div>
      </div>

      {/* 8 Analytics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((card) => (
          <Card key={card.label} className={loadingStats ? "animate-pulse" : ""}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-950">{card.value}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/5 text-blue-950">
                <card.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Enquiries */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100">
          <CardTitle>Recent Enquiries</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/enquiries">View all →</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Enquiry ID</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Estimate</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No enquiries submitted yet.
                  </td>
                </tr>
              ) : (
                recent.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-bold text-blue-950">
                      <Link
                        to={`/admin/enquiries?open=${item.enquiryId}`}
                        className="hover:underline"
                      >
                        {item.enquiryId}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {item.personalInfo.studentName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.personalInfo.whatsappNumber}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 max-w-xs truncate text-slate-700">
                      {item.projectInfo.projectTitle}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-slate-900">
                      {formatInr(
                        item.pricing.finalQuote ??
                          item.pricing.customQuote ??
                          item.pricing.estimatedTotal
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {formatDate(item.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
