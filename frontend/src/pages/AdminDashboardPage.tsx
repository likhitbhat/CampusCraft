import { Bell, SlidersHorizontal } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { PaymentStatusBadge } from "@/components/enquiry/PaymentStatusBadge";
import { StatusBadge } from "@/components/enquiry/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  fetchAdminAnalytics,
  listAdminEnquiries,
  listAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
} from "@/lib/dataService";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatDate, formatDateTime, formatInr } from "@/lib/utils";

export function AdminDashboardPage() {
  usePageMeta({
    title: "Admin Dashboard | CampusCraft",
    description: "CampusCraft administrator overview, online revenue, and real-time notifications.",
    path: "/admin",
    noIndex: true,
  });

  const queryClient = useQueryClient();

  const { data: analyticsData, isLoading: loadingStats } = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: fetchAdminAnalytics,
  });

  const { data: enquiriesResult } = useQuery({
    queryKey: ["admin-enquiries", "all", "all", "", 1],
    queryFn: () =>
      listAdminEnquiries({ status: "all", paymentStatus: "all", search: "", page: 1, limit: 6 }),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: () => listAdminNotifications(10),
  });

  const markReadMutation = useMutation({
    mutationFn: markAdminNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllAdminNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
  });

  const analytics = analyticsData;
  const recent = enquiriesResult?.enquiries ?? [];

  const metricCards = [
    {
      label: "Verified collected revenue",
      value: formatInr(analytics?.verifiedRevenueInr ?? 0),
      sub: `${analytics?.paidOrdersCount ?? 0} paid orders via Razorpay`,
    },
    {
      label: "Pending payments",
      value: formatInr(analytics?.pendingPaymentsInr ?? 0),
      sub: "Awaiting online checkout or quote",
    },
    {
      label: "Unread admin alerts",
      value: analytics?.unreadAdminNotifications ?? 0,
      sub: "Payments, enquiries & contact",
    },
    {
      label: "Failed / refunded",
      value: analytics?.failedOrRefundedCount ?? 0,
      sub: "Needs follow-up",
    },
    { label: "Total enquiries", value: analytics?.totalEnquiries ?? 0, sub: "All submissions" },
    { label: "New enquiries", value: analytics?.newEnquiries ?? 0, sub: "Submitted / awaiting" },
    {
      label: "Confirmed enquiries",
      value: analytics?.confirmedEnquiries ?? 0,
      sub: "Paid or WA verified",
    },
    {
      label: "Estimated pipeline value",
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
            Monitor verified online payments, live admin notifications, student enquiries, and
            pricing.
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

      {/* Real-time Admin Notification Feed */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-[#1f1b16]/10">
          <CardTitle className="flex items-center gap-2">
            <Bell size={18} className="text-[#8f6214]" />
            <span>Recent admin alerts</span>
          </CardTitle>
          {notifications.some((n) => !n.isRead) && (
            <Button
              variant="ghost"
              size="sm"
              disabled={markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              Mark all read
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0 divide-y divide-[#1f1b16]/10">
          {notifications.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[#7b7266]">
              No notifications recorded yet. New enquiries, captured payments, failed payments, and
              contact messages appear here live.
            </div>
          ) : (
            notifications.slice(0, 6).map((n) => (
              <div
                key={n.id}
                className={`flex flex-col gap-2 px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between ${
                  n.isRead ? "" : "bg-[#efe9df]/50"
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#1f1b16]">{n.title}</span>
                    {!n.isRead && (
                      <span className="rounded bg-[#8f6214]/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#8f6214]">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5e554a]">{n.message}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <span className="font-mono text-[#7b7266] tabular">
                    {formatDateTime(n.createdAt)}
                  </span>
                  {n.enquiryId && (
                    <Button asChild size="sm" variant="outline">
                      <Link
                        to={`/admin/enquiries?open=${n.enquiryId}`}
                        onClick={() => !n.isRead && markReadMutation.mutate(n.id)}
                      >
                        Inspect
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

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
                <th className="px-5 py-3 font-medium">Amount</th>
                <th className="px-5 py-3 font-medium">Payment</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1b16]/10">
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-[#7b7266]">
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
                      <PaymentStatusBadge status={item.paymentStatus} />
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
