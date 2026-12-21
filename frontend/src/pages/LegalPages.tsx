import { ArrowLeft } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { usePageMeta } from "@/lib/usePageMeta";

export function PrivacyPolicyPage() {
  usePageMeta({
    title: "Privacy Policy | CampusCraft",
    description:
      "How CampusCraft collects, protects, and stores your student profile and uploaded project files.",
    path: "/privacy",
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-2 title-4 text-[#5e554a] hover:text-[#1f1b16]"
      >
        <ArrowLeft size={16} />
        <span>Back to home</span>
      </Link>
      <h1 className="font-display heading-2 text-[#1f1b16]">Privacy policy</h1>
      <Card>
        <CardContent className="p-6 space-y-4 body-6 text-[#5e554a]">
          <p>
            CampusCraft collects your name, WhatsApp number, academic details, project
            descriptions, and uploaded templates solely to prepare your requested academic
            documentation and coordinate delivery with you.
          </p>
          <p>
            All uploaded templates, reports, screenshots, and source code archives are stored in
            private access controlled storage. Only your authenticated student account and the
            assigned CampusCraft administrator can view or download your files.
          </p>
          <p>
            Online payments are processed securely through Razorpay (UPI, cards, and netbanking).
            CampusCraft never stores raw card numbers, CVVs, or UPI PINs; only verified gateway
            order/payment IDs and digital receipt numbers are retained. You can contact{" "}
            <a
              href="mailto:bhatlikhit297@gmail.com"
              className="font-medium text-[#8f6214] underline underline-offset-2 hover:text-[#1f1b16]"
            >
              bhatlikhit297@gmail.com
            </a>{" "}
            to request deletion of your stored enquiry files at any time.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function TermsPage() {
  usePageMeta({
    title: "Terms of Service | CampusCraft",
    description:
      "CampusCraft service guidelines, online payment receipts, custom quotations, and refund policy.",
    path: "/terms",
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-2 title-4 text-[#5e554a] hover:text-[#1f1b16]"
      >
        <ArrowLeft size={16} />
        <span>Back to home</span>
      </Link>
      <h1 className="font-display heading-2 text-[#1f1b16]">Terms of service</h1>
      <Card>
        <CardContent className="p-6 space-y-4 body-6 text-[#5e554a]">
          <p>
            Prices displayed on CampusCraft are starting estimates only. Final scope, delivery
            timeline, and pricing are confirmed personally by our coordinator after reviewing your
            college template and project requirements.
          </p>
          <p>
            Fixed-price documentation services can be paid directly online via Razorpay (UPI, cards,
            and netbanking). Custom Project Building requests require coordinator scope review before
            unlocking online checkout on your student dashboard.
          </p>
          <p>
            Refund &amp; cancellation policy: Orders may be cancelled for a full refund before work
            begins on your presentation, report, or build. Once drafting or implementation has
            started, partial refunds or scope adjustments are handled directly by our coordinator via{" "}
            <a
              href="mailto:bhatlikhit297@gmail.com"
              className="font-medium text-[#8f6214] underline underline-offset-2 hover:text-[#1f1b16]"
            >
              bhatlikhit297@gmail.com
            </a>
            . Approved refunds are processed back to the original Razorpay payment source within 5-7
            business days.
          </p>
          <p>
            Students remain responsible for reviewing prepared presentations and reports against
            their university guidelines prior to final submission.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
