import { ArrowSquareOut, CheckCircle, Clock, ShieldWarning, WhatsappLogo } from "@phosphor-icons/react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock size={18} className="text-[#7b7266]" />
            <span>Enquiry saved as draft</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[#5e554a]">
          Submit this draft when you are ready to receive your WhatsApp confirmation request.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className={
        isConfirmed
          ? "border-[#15803d]/25 bg-[#fdfbf7]"
          : "border-[#a16207]/25 bg-[#fdfbf7]"
      }
    >
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center justify-between gap-3 text-base">
          <span className="flex items-center gap-2">
            {isConfirmed ? (
              <CheckCircle size={18} className="text-[#15803d]" />
            ) : (
              <WhatsappLogo size={18} className="text-[#a16207]" />
            )}
            <span>WhatsApp confirmation status</span>
          </span>
          <Badge variant={isConfirmed ? "emerald" : "amber"}>
            {isConfirmed ? "Verified confirmed" : "Awaiting verified reply"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {isConfirmed ? (
          <div className="space-y-2 text-[#1f1b16]">
            <p className="font-medium text-[#166534]">
              Your enquiry <span className="font-mono">{enquiry.enquiryId}</span> has been confirmed
              via WhatsApp.
            </p>
            <p className="text-xs text-[#5e554a]">
              Confirmed at {formatDateTime(enquiry.whatsapp.confirmedAt)} from{" "}
              <span className="font-mono">{enquiry.whatsapp.confirmedByPhone}</span>. Our
              coordinator has been notified and will contact you on WhatsApp to review requirements
              and finalize pricing.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {enquiry.whatsapp.deliveryMode === "cloud_api" &&
            enquiry.whatsapp.confirmationSent ? (
              <Alert variant="info">
                We sent an automated confirmation request to{" "}
                <strong>{enquiry.personalInfo.whatsappNumber}</strong> via WhatsApp Business Cloud
                API. Tap <strong>Confirm Enquiry</strong> in WhatsApp (or reply{" "}
                <code>CONFIRM {enquiry.enquiryId}</code>) to confirm.
              </Alert>
            ) : (
              <Alert variant="warning">
                <p className="font-medium">Action required: confirm via WhatsApp</p>
                <p className="mt-1">
                  Automated Cloud API messaging is in fallback mode. Open WhatsApp with your
                  prefilled confirmation message and send it.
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
                    <WhatsappLogo size={16} />
                    <span>Open WhatsApp to confirm ({enquiry.enquiryId})</span>
                    <ArrowSquareOut size={16} />
                  </a>
                </Button>

                {enquiry.whatsapp.linkOpenedCount > 0 && (
                  <span className="text-xs text-[#5e554a] tabular">
                    WhatsApp link opened {enquiry.whatsapp.linkOpenedCount} time
                    {enquiry.whatsapp.linkOpenedCount > 1 ? "s" : ""} (last:{" "}
                    {formatDateTime(enquiry.whatsapp.linkOpenedAt)})
                  </span>
                )}
              </div>
            )}

            <div className="flex items-start gap-2 rounded-lg border border-[#1f1b16]/10 bg-[#f7f4ee] p-3 text-xs text-[#5e554a]">
              <ShieldWarning size={16} className="shrink-0 text-[#7b7266] mt-0.5" />
              <span>
                Simply opening the WhatsApp link does not confirm your enquiry. Status transitions
                to Confirmed only after our webhook receives and verifies your WhatsApp confirmation
                reply.
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
