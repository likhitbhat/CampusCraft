import { SlidersHorizontal } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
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
    { label: "Total enquiries", value: analytics?.totalEnquiries ?? 0, sub: "All submissions" },
    { label: "New enquiries", value: analytics?.newEnquiries ?? 0, sub: "Submitted status" },
    {
      label: "Confirmed enquiries",
      value: analytics?.confirmedEnquiries ?? 0,
      sub: "Webhook verified",
    },
    {
      label: "Pending confirmations",
      value: analytics?.pendingConfirmations ?? 0,
      sub: "Awaiting WhatsApp reply",
    },
    {
      label: "Contacted students",
      value: analytics?.contactedStudents ?? 0,
      sub: "Reached by coordinator",
    },
    { label: "Active projects", value: analytics?.activeProjects ?? 0, sub: "Review or in work" },
    { label: "Completed projects", value: analytics?.completedProjects ?? 0, sub: "Delivered" },
    {
      label: "Estimated value",
      value: formatInr(analytics?.estimatedBusinessValue ?? 0),
      sub: "Projected scope total",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#1f1b16]/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs text-[#8f6214]">Administrator console</p>
          <h1 className="font-display heading-2 mt-1 text-[#1f1b16]">Operations overview</h1>
          <p className="text-sm text-[#5e554a]">
            Monitor WhatsApp confirmations, manage student enquiries, and configure pricing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline">
            <Link to="/admin/pricing">
              <SlidersHorizontal size={16} />
              <span>Pricing management</span>
            </Link>
          </Button>
          <Button asChild variant="navy">
            <Link to="/admin/enquiries">Manage all enquiries</Link>
          </Button>
        </div>
      </div>

      {/* 8 Numbers-Only Metric Tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((card) => (
          <Card key={card.label} className={loadingStats ? "opacity-60" : ""}>
            <CardContent className="p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#5e554a]">{card.label}</p>
              <p className="font-mono text-2xl font-medium text-[#1f1b16] tabular">{card.value}</p>
              <p className="text-xs text-[#7b7266]">{card.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Enquiries Ledger */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-[#1f1b16]/10">
          <CardTitle>Recent enquiries</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/enquiries">View all</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1f1b16]/10 bg-[#efe9df]/50 text-xs font-medium text-[#5e554a]">
              <tr>
                <th className="px-5 py-3 font-medium">Enquiry ID</th>
                <th className="px-5 py-3 font-medium">Student</th>
                <th className="px-5 py-3 font-medium">Project</th>
                <th className="px-5 py-3 font-medium">Estimate</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1b16]/10">
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[#7b7266]">
                    No enquiries submitted yet.
                  </td>
                </tr>
              ) : (
                recent.map((item) => (
                  <tr key={item._id} className="hover:bg-[#efe9df]/30">
                    <td className="px-5 py-3.5 font-mono font-medium text-[#8f6214] tabular">
                      <Link
                        to={`/admin/enquiries?open=${item.enquiryId}`}
                        className="hover:underline"
                      >
                        {item.enquiryId}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#1f1b16]">{item.personalInfo.studentName}</p>
                      <p className="font-mono text-xs text-[#7b7266] tabular">
                        {item.personalInfo.whatsappNumber}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 max-w-xs truncate text-[#5e554a]">
                      {item.projectInfo.projectTitle}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium text-[#1f1b16] tabular">
                      {formatInr(
                        item.pricing.finalQuote ??
                          item.pricing.customQuote ??
                          item.pricing.estimatedTotal
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#7b7266] tabular">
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
