import { CheckCircle2, Clock, ExternalLink, MessageCircle, ShieldAlert } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
import { Enquiry } from "@/types";

interface WhatsAppConfirmationCardProps {
  enquiry: Enquiry;
  onLinkOpened?: () => void;
}

export function WhatsAppConfirmationCard({
  enquiry,
  onLinkOpened,
}: WhatsAppConfirmationCardProps) {
  const isConfirmed = Boolean(enquiry.whatsapp.confirmedAt);
  const isDraft = enquiry.status === "Draft";

  if (isDraft) {
    return (
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-5 w-5 text-slate-500" />
            Enquiry Saved as Draft
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">
          Submit this draft when you are ready to receive your WhatsApp confirmation request.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className={
        isConfirmed
          ? "border-emerald-200 bg-emerald-50/30"
          : "border-amber-200 bg-amber-50/30"
      }
    >
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between gap-3 text-base">
          <span className="flex items-center gap-2">
            {isConfirmed ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            ) : (
              <MessageCircle className="h-5 w-5 text-amber-600" />
            )}
            WhatsApp Confirmation Status
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isConfirmed
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {isConfirmed ? "Verified Confirmed" : "Awaiting Verified Reply"}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {isConfirmed ? (
          <div className="space-y-2 text-slate-700">
            <p className="font-medium text-emerald-900">
              Your enquiry <strong>{enquiry.enquiryId}</strong> has been confirmed via WhatsApp!
            </p>
            <p className="text-xs text-slate-600">
              Confirmed at {formatDateTime(enquiry.whatsapp.confirmedAt)} from{" "}
              <span className="font-mono">{enquiry.whatsapp.confirmedByPhone}</span>. Our
              administrator has been notified and will personally contact you on WhatsApp to
              review requirements and finalize pricing.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {enquiry.whatsapp.deliveryMode === "cloud_api" &&
            enquiry.whatsapp.confirmationSent ? (
              <Alert variant="info">
                We sent an automated confirmation request to{" "}
                <strong>{enquiry.personalInfo.whatsappNumber}</strong> via WhatsApp Business
                Cloud API. Tap <strong>Confirm Enquiry</strong> in WhatsApp (or reply{" "}
                <code>CONFIRM {enquiry.enquiryId}</code>) to confirm.
              </Alert>
            ) : (
              <Alert variant="warning">
                <p className="font-semibold">Action Required: Confirm via WhatsApp</p>
                <p className="mt-1">
                  Automated Cloud API messaging is in fallback mode. Click the button below to
                  open WhatsApp with your prefilled confirmation message and{" "}
                  <strong>send it</strong>.
                </p>
              </Alert>
            )}

            {enquiry.whatsapp.fallbackLink && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  asChild
                  variant="whatsapp"
                  onClick={() => {
                    onLinkOpened?.();
                  }}
                >
                  <a
                    href={enquiry.whatsapp.fallbackLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Open WhatsApp to Confirm ({enquiry.enquiryId})
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>

                {enquiry.whatsapp.linkOpenedCount > 0 && (
                  <span className="text-xs text-slate-600">
                    WhatsApp link opened {enquiry.whatsapp.linkOpenedCount} time
                    {enquiry.whatsapp.linkOpenedCount > 1 ? "s" : ""} (last:{" "}
                    {formatDateTime(enquiry.whatsapp.linkOpenedAt)})
                  </span>
                )}
              </div>
            )}

            <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
              <ShieldAlert className="h-4 w-4 shrink-0 text-slate-500 mt-0.5" />
              <span>
                <strong>Important:</strong> Simply opening the WhatsApp link does{" "}
                <em>not</em> confirm your enquiry. Your status changes to{" "}
                <strong>Confirmed</strong> only after our webhook receives and verifies your
                actual WhatsApp confirmation message.
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
