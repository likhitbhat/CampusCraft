import { Badge } from "@/components/ui/badge";
import { PaymentStatus } from "@/types";

const paymentBadgeMap: Record<
  PaymentStatus,
  { label: string; variant: "default" | "navy" | "brass" | "amber" | "emerald" | "red"; dot: string }
> = {
  unpaid: { label: "Unpaid", variant: "amber", dot: "bg-[#a16207]" },
  pending: { label: "Payment pending", variant: "brass", dot: "bg-[#8f6214]" },
  paid: { label: "Paid", variant: "emerald", dot: "bg-[#15803d]" },
  partially_paid: { label: "Partial paid", variant: "brass", dot: "bg-[#8f6214]" },
  failed: { label: "Payment failed", variant: "red", dot: "bg-[#b91c1c]" },
  refunded: { label: "Refunded", variant: "default", dot: "bg-[#7b7266]" },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const cfg = paymentBadgeMap[status] ?? paymentBadgeMap.unpaid;
  return (
    <Badge variant={cfg.variant}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <span>{cfg.label}</span>
    </Badge>
  );
}
