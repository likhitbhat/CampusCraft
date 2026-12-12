import { Badge } from "@/components/ui/badge";
import { EnquiryStatus } from "@/types";

const statusVariantMap: Record<
  EnquiryStatus,
  "default" | "navy" | "cyan" | "amber" | "emerald" | "indigo" | "red"
> = {
  Draft: "default",
  Submitted: "cyan",
  "Awaiting WhatsApp Confirmation": "amber",
  Confirmed: "emerald",
  "Under Review": "indigo",
  Contacted: "navy",
  "Work in Progress": "cyan",
  Completed: "emerald",
  Cancelled: "red",
};

export function StatusBadge({ status }: { status: EnquiryStatus }) {
  return <Badge variant={statusVariantMap[status] ?? "default"}>{status}</Badge>;
}
