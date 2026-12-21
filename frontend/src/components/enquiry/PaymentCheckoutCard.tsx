import { useState } from "react";
import { CheckCircle, Clock, CreditCard, Receipt, ShieldCheck } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PaymentStatusBadge } from "@/components/enquiry/PaymentStatusBadge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createPaymentOrder,
  listEnquiryPaymentTransactions,
  verifyRazorpayPayment,
} from "@/lib/dataService";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { getSupabaseErrorMessage } from "@/lib/supabase";
import { formatDateTime, formatInr } from "@/lib/utils";
import { Enquiry } from "@/types";

interface PaymentCheckoutCardProps {
  enquiry: Enquiry;
  onPaymentSuccess?: (message: string) => void;
}

export function PaymentCheckoutCard({ enquiry, onPaymentSuccess }: PaymentCheckoutCardProps) {
  const queryClient = useQueryClient();
  const [payError, setPayError] = useState<string | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);

  const { data: transactions = [] } = useQuery({
    queryKey: ["enquiry-payments", enquiry.enquiryId],
    queryFn: () => listEnquiryPaymentTransactions(enquiry.enquiryId),
    enabled: Boolean(enquiry.enquiryId),
  });

  const explicitQuote = enquiry.pricing.finalQuote ?? enquiry.pricing.customQuote;
  const hasCustomService = enquiry.selectedServices.some((s) => s.isCustomPrice);
  const awaitsCustomQuote =
    hasCustomService && !(typeof explicitQuote === "number" && explicitQuote > 0);
  const payableInr =
    typeof explicitQuote === "number" && explicitQuote > 0
      ? explicitQuote
      : enquiry.pricing.estimatedTotal;

  const isPaid = enquiry.paymentStatus === "paid";
  const isDraft = enquiry.status === "Draft";
  const isCancelled = enquiry.status === "Cancelled";
  const canPayOnline = !isPaid && !isDraft && !isCancelled && !awaitsCustomQuote && payableInr > 0;

  const payMutation = useMutation({
    mutationFn: async () => {
      setPayError(null);
      setPaySuccess(null);

      const order = await createPaymentOrder(enquiry.enquiryId);
      const paymentResponse = await openRazorpayCheckout({
        keyId: order.keyId,
        orderId: order.orderId,
        amountPaise: order.amountPaise,
        currency: order.currency,
        enquiryId: order.enquiryId,
        projectTitle: enquiry.projectInfo.projectTitle,
        prefill: order.prefill,
      });

      return verifyRazorpayPayment({
        enquiryId: order.enquiryId,
        ...paymentResponse,
      });
    },
    onSuccess: (res) => {
      const msg = `Payment verified (${formatInr(
        Math.round(enquiry.payableAmountPaise / 100) || payableInr
      )}, Receipt ${res.receiptNumber}). Our administrator has been notified.`;
      setPaySuccess(msg);
      onPaymentSuccess?.(msg);
      void queryClient.invalidateQueries({ queryKey: ["enquiry", enquiry.enquiryId] });
      void queryClient.invalidateQueries({ queryKey: ["enquiry-payments", enquiry.enquiryId] });
      void queryClient.invalidateQueries({ queryKey: ["my-enquiries"] });
    },
    onError: (err) => {
      setPayError(getSupabaseErrorMessage(err));
      void queryClient.invalidateQueries({ queryKey: ["enquiry-payments", enquiry.enquiryId] });
    },
  });

  if (isDraft) {
    return null;
  }

  return (
    <Card
      className={
        isPaid ? "border-[#15803d]/25 bg-[#fdfbf7]" : "border-[#8f6214]/25 bg-[#fdfbf7]"
      }
    >
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center justify-between gap-3 text-base">
          <span className="flex items-center gap-2">
            {isPaid ? (
              <Receipt size={18} className="text-[#15803d]" />
            ) : (
              <CreditCard size={18} className="text-[#8f6214]" />
            )}
            <span>Online payment &amp; receipt</span>
          </span>
          <PaymentStatusBadge status={enquiry.paymentStatus} />
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4 text-sm">
        {paySuccess && <Alert variant="success">{paySuccess}</Alert>}
        {payError && <Alert variant="error">{payError}</Alert>}

        {isPaid ? (
          <div className="rounded-xl border border-[#15803d]/20 bg-[#dcfce7]/25 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-[#166534] flex items-center gap-1.5">
                <CheckCircle size={16} />
                <span>Verified online payment received</span>
              </p>
              {enquiry.receiptNumber && (
                <span className="font-mono text-xs font-medium text-[#1f1b16] tabular">
                  Receipt {enquiry.receiptNumber}
                </span>
              )}
            </div>
            <div className="grid gap-2 text-xs text-[#5e554a] sm:grid-cols-3 pt-1">
              <div>
                <span className="block text-[#7b7266]">Amount paid</span>
                <span className="font-mono font-medium text-[#1f1b16] tabular">
                  {formatInr(Math.round(enquiry.paidAmountPaise / 100))} INR
                </span>
              </div>
              <div>
                <span className="block text-[#7b7266]">Verified at</span>
                <span className="font-mono text-[#1f1b16] tabular">
                  {formatDateTime(enquiry.paymentVerifiedAt)}
                </span>
              </div>
              <div>
                <span className="block text-[#7b7266]">Gateway status</span>
                <span className="font-medium text-[#15803d]">Captured &amp; Admin Notified</span>
              </div>
            </div>
          </div>
        ) : awaitsCustomQuote ? (
          <Alert variant="info" className="flex items-start gap-2.5">
            <Clock size={16} className="shrink-0 mt-0.5 text-[#8f6214]" />
            <span>
              Your selection includes a custom-priced build (such as Project Building). Online
              payment unlocks automatically once our coordinator reviews your uploaded requirements
              and sets your quotation.
            </span>
          </Alert>
        ) : isCancelled ? (
          <p className="text-xs text-[#7b7266]">This enquiry is cancelled and cannot accept payment.</p>
        ) : (
          <div className="flex flex-col gap-4 rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#8f6214] uppercase tracking-wide">
                {typeof explicitQuote === "number" && explicitQuote > 0
                  ? "Quoted payable amount"
                  : "Payable service total"}
              </p>
              <p className="font-mono text-2xl font-medium text-[#1f1b16] tabular">
                {formatInr(payableInr)}
              </p>
              <p className="text-xs text-[#5e554a] flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-[#15803d] shrink-0" />
                <span>UPI, GPay, PhonePe, Cards &amp; Netbanking via verified Razorpay Checkout</span>
              </p>
            </div>

            {canPayOnline && (
              <Button
                type="button"
                variant="navy"
                size="lg"
                disabled={payMutation.isPending}
                onClick={() => payMutation.mutate()}
              >
                <CreditCard size={16} />
                <span>
                  {payMutation.isPending
                    ? "Processing payment..."
                    : `Pay ${formatInr(payableInr)} Now`}
                </span>
              </Button>
            )}
          </div>
        )}

        {transactions.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-[#5e554a]">Payment attempt history</p>
            <div className="divide-y divide-[#1f1b16]/10 rounded-xl border border-[#1f1b16]/10 bg-[#ffffff]">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-mono text-[#1f1b16] tabular">
                      {tx.razorpayPaymentId || tx.razorpayOrderId}
                    </p>
                    <p className="text-[#7b7266] tabular">
                      {formatDateTime(tx.createdAt)}
                      {tx.method ? ` · ${tx.method.toUpperCase()}` : ""}
                      {tx.errorReason ? ` · ${tx.errorReason}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-[#1f1b16] tabular">
                      {formatInr(Math.round(tx.amountPaise / 100))}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                        tx.status === "captured"
                          ? "bg-[#dcfce7] text-[#166534]"
                          : tx.status === "failed"
                            ? "bg-[#fee2e2] text-[#991b1b]"
                            : "bg-[#efe9df] text-[#5e554a]"
                      }`}
                    >
                      {tx.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
