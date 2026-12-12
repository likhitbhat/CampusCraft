import { Badge } from "@/components/ui/badge";
import { EnquiryStatus } from "@/types";

const statusVariantMap: Record<
  EnquiryStatus,
  { variant: "default" | "navy" | "brass" | "amber" | "emerald" | "red"; dot: string }
> = {
  Draft: { variant: "default", dot: "bg-[#7b7266]" },
  Submitted: { variant: "default", dot: "bg-[#5e554a]" },
  "Awaiting WhatsApp Confirmation": { variant: "amber", dot: "bg-[#a16207]" },
  Confirmed: { variant: "emerald", dot: "bg-[#15803d]" },
  "Under Review": { variant: "brass", dot: "bg-[#8f6214]" },
  Contacted: { variant: "navy", dot: "bg-[#d9aa5b]" },
  "Work in Progress": { variant: "brass", dot: "bg-[#8f6214]" },
  Completed: { variant: "emerald", dot: "bg-[#15803d]" },
  Cancelled: { variant: "red", dot: "bg-[#b91c1c]" },
};

export function StatusBadge({ status }: { status: EnquiryStatus }) {
  const cfg = statusVariantMap[status] ?? { variant: "default", dot: "bg-[#7b7266]" };
  return (
    <Badge variant={cfg.variant}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </Badge>
  );
}
