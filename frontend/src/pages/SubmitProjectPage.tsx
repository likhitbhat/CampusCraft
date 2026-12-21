import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, CreditCard, Info, PaperPlaneTilt } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FileUploader, PendingUploadFile } from "@/components/enquiry/FileUploader";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/context/AuthContext";
import {
  createPaymentOrder,
  createStudentEnquiry,
  fetchPublicServices,
  verifyRazorpayPayment,
} from "@/lib/dataService";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { getSupabaseErrorMessage } from "@/lib/supabase";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatEstimateWithCustom, formatInr, formatServicePrice } from "@/lib/utils";

const STEP_TITLES = [
  "Personal details",
  "Project details",
  "Services & estimate",
  "Upload files",
  "Review & submit",
];

export function SubmitProjectPage() {
  usePageMeta({
    title: "Submit Your Project | CampusCraft",
    description: "Submit your project details, college templates, and service requirements.",
    path: "/submit",
    noIndex: true,
  });

  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const draftStorageKey = `campuscraft_submit_draft_${user?.id || "anon"}`;

  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);

  const [personalInfo, setPersonalInfo] = useState({
    studentName: user?.name || "",
    whatsappNumber: user?.whatsappNumber || "+91",
    email: user?.email || "",
    collegeName: user?.collegeName || "",
    department: user?.department || "",
    semester: user?.semester || "",
    university: user?.university || "",
  });

  const [projectInfo, setProjectInfo] = useState({
    projectTitle: "",
    projectDescription: "",
    projectObjectives: "",
    technologiesUsed: "",
    teamMemberNames: "",
    specialInstructions: "",
    requiredDeliveryDate: "",
  });

  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [files, setFiles] = useState<PendingUploadFile[]>([]);
  const [consentAccepted, setConsentAccepted] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        step?: number;
        personalInfo?: typeof personalInfo;
        projectInfo?: typeof projectInfo;
        selectedServiceIds?: string[];
      };
      if (saved.personalInfo) setPersonalInfo((prev) => ({ ...prev, ...saved.personalInfo }));
      if (saved.projectInfo) setProjectInfo((prev) => ({ ...prev, ...saved.projectInfo }));
      if (Array.isArray(saved.selectedServiceIds)) setSelectedServiceIds(saved.selectedServiceIds);
      if (typeof saved.step === "number") setStep(Math.min(Math.max(0, saved.step), 4));
      setRestoredDraft(true);
    } catch {
      // Ignore malformed draft
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStorageKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        draftStorageKey,
        JSON.stringify({ step, personalInfo, projectInfo, selectedServiceIds })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [draftStorageKey, step, personalInfo, projectInfo, selectedServiceIds]);

  const discardAutosave = () => {
    sessionStorage.removeItem(draftStorageKey);
    setRestoredDraft(false);
    setStep(0);
    setProjectInfo({
      projectTitle: "",
      projectDescription: "",
      projectObjectives: "",
      technologiesUsed: "",
      teamMemberNames: "",
      specialInstructions: "",
      requiredDeliveryDate: "",
    });
    setSelectedServiceIds([]);
  };

  const { data: servicesData, isLoading: loadingServices } = useQuery({
    queryKey: ["public-services"],
    queryFn: fetchPublicServices,
  });

  const services = servicesData?.services ?? [];

  useEffect(() => {
    if (services.length === 0 || selectedServiceIds.length > 0) return;
    const single = searchParams.get("service");
    const multi = searchParams.get("services")?.split(",").filter(Boolean) ?? [];
    const slugs = new Set([...(single ? [single] : []), ...multi]);
    if (slugs.size > 0) {
      const matched = services.filter((s) => slugs.has(s.slug)).map((s) => s._id);
      if (matched.length > 0) setSelectedServiceIds(matched);
    }
  }, [services, searchParams, selectedServiceIds.length]);

  const selectedServices = useMemo(
    () => services.filter((s) => selectedServiceIds.includes(s._id)),
    [services, selectedServiceIds]
  );

  const estimatedTotal = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.startingPrice, 0),
    [selectedServices]
  );

  const hasCustomService = useMemo(
    () => selectedServices.some((s) => Boolean(s.isCustomPrice)),
    [selectedServices]
  );
  const canPayImmediately = !hasCustomService && estimatedTotal > 0;

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const validateCurrentStep = (): boolean => {
    setError(null);
    if (step === 0) {
      if (
        !personalInfo.studentName.trim() ||
        !/^\+\d{8,15}$/.test(personalInfo.whatsappNumber.trim()) ||
        !personalInfo.email.trim() ||
        !personalInfo.collegeName.trim() ||
        !personalInfo.department.trim() ||
        !personalInfo.semester.trim() ||
        !personalInfo.university.trim()
      ) {
        setError(
          "Please complete all personal fields and ensure your WhatsApp number includes country code (e.g. +919876543210)."
        );
        return false;
      }
    } else if (step === 1) {
      if (
        projectInfo.projectTitle.trim().length < 3 ||
        projectInfo.projectDescription.trim().length < 10 ||
        projectInfo.projectObjectives.trim().length < 5 ||
        projectInfo.technologiesUsed.trim().length < 2 ||
        !projectInfo.requiredDeliveryDate
      ) {
        setError(
          "Please fill project title, description (minimum 10 characters), objectives, technologies, and target delivery date."
        );
        return false;
      }
    } else if (step === 2) {
      if (selectedServiceIds.length === 0) {
        setError("Please select at least one documentation service.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) {
      setStep((s) => Math.min(s + 1, STEP_TITLES.length - 1));
    }
  };

  const handleBack = () => {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  };

  const handleSubmit = async (mode: "draft" | "enquiry" | "pay_now") => {
    const saveAsDraft = mode === "draft";
    if (!consentAccepted) {
      setError("Please accept the privacy and consent notice before submitting.");
      return;
    }

    if (!user) {
      setError("Please sign in before submitting your project enquiry.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setUploadProgress(5);

    try {
      const enquiry = await createStudentEnquiry({
        userId: user.id,
        personalInfo,
        projectInfo,
        serviceIds: selectedServiceIds,
        files: files.map((item) => ({ file: item.file, category: item.category })),
        saveAsDraft,
        consentAccepted: true,
        onProgress: (pct) => setUploadProgress(pct),
      });

      sessionStorage.removeItem(draftStorageKey);

      if (mode === "pay_now") {
        try {
          const order = await createPaymentOrder(enquiry.enquiryId);
          const paymentRes = await openRazorpayCheckout({
            keyId: order.keyId,
            orderId: order.orderId,
            amountPaise: order.amountPaise,
            currency: order.currency,
            enquiryId: order.enquiryId,
            projectTitle: enquiry.projectInfo.projectTitle,
            prefill: order.prefill,
          });
          const verified = await verifyRazorpayPayment({
            enquiryId: order.enquiryId,
            ...paymentRes,
          });
          navigate(`/enquiries/${enquiry.enquiryId}`, {
            state: {
              justSubmitted: true,
              paymentSuccess: `Payment verified (${formatInr(
                Math.round(order.amountPaise / 100)
              )}, Receipt ${verified.receiptNumber}). Our coordinator has been notified.`,
            },
          });
          return;
        } catch (payErr) {
          navigate(`/enquiries/${enquiry.enquiryId}`, {
            state: {
              justSubmitted: true,
              paymentNotice: `${getSupabaseErrorMessage(payErr)} Your enquiry and uploaded files are saved safely — retry payment below whenever ready.`,
            },
          });
          return;
        }
      }

      navigate(`/enquiries/${enquiry.enquiryId}`, {
        state: { justSubmitted: !saveAsDraft },
      });
    } catch (err) {
      setError(getSupabaseErrorMessage(err));
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2 border-b border-[#1f1b16]/10 pb-6">
        <p className="font-mono text-xs text-[#8f6214] tabular">Project submission desk</p>
        <h1 className="font-display heading-2 text-[#1f1b16]">Submit your project</h1>
        <p className="body-6 text-[#5e554a]">
          Fill in your project requirements, attach college templates, review your starting
          estimate, and confirm on WhatsApp.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STEP_TITLES.map((title, idx) => {
          const active = idx === step;
          const completed = idx < step;
          return (
            <button
              key={title}
              type="button"
              onClick={() => idx < step && setStep(idx)}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors duration-150 ${
                active
                  ? "border-[#8f6214] bg-[#fdfbf7] text-[#1f1b16]"
                  : completed
                    ? "border-[#15803d]/25 bg-[#efe9df]/60 text-[#1f1b16] cursor-pointer"
                    : "border-[#1f1b16]/10 bg-[#fdfbf7]/60 text-[#7b7266]"
              }`}
            >
              <div className="font-mono text-xs text-[#8f6214] tabular">
                0{idx + 1}
              </div>
              <div className="truncate text-xs font-medium mt-0.5">{title}</div>
            </button>
          );
        })}
      </div>

      {restoredDraft && (
        <Alert variant="info" className="flex flex-wrap items-center justify-between gap-2">
          <span>Your unsaved project draft was restored automatically.</span>
          <Button type="button" size="sm" variant="outline" onClick={discardAutosave}>
            Discard draft
          </Button>
        </Alert>
      )}

      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardHeader className="border-b border-[#1f1b16]/10">
          <CardTitle>{STEP_TITLES[step]}</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {step === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Student name</Label>
                <Input
                  value={personalInfo.studentName}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, studentName: e.target.value })
                  }
                  placeholder="Rahul Sharma"
                />
              </div>
              <div className="space-y-1.5">
                <Label>WhatsApp number (with country code)</Label>
                <Input
                  value={personalInfo.whatsappNumber}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, whatsappNumber: e.target.value })
                  }
                  placeholder="+919876543210"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email address</Label>
                <Input
                  type="email"
                  value={personalInfo.email}
                  onChange={(e) => setPersonalInfo({ ...personalInfo, email: e.target.value })}
                  placeholder="rahul@college.edu"
                />
              </div>
              <div className="space-y-1.5">
                <Label>College name</Label>
                <Input
                  value={personalInfo.collegeName}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, collegeName: e.target.value })
                  }
                  placeholder="ABC Engineering College"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Department</Label>
                <Input
                  value={personalInfo.department}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, department: e.target.value })
                  }
                  placeholder="Information Science"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Semester</Label>
                <Input
                  value={personalInfo.semester}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, semester: e.target.value })
                  }
                  placeholder="8th Semester"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>University</Label>
                <Input
                  value={personalInfo.university}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, university: e.target.value })
                  }
                  placeholder="Visvesvaraya Technological University (VTU)"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Project title</Label>
                <Input
                  value={projectInfo.projectTitle}
                  onChange={(e) =>
                    setProjectInfo({ ...projectInfo, projectTitle: e.target.value })
                  }
                  placeholder="Smart Attendance System using Computer Vision"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Project description</Label>
                <Textarea
                  value={projectInfo.projectDescription}
                  onChange={(e) =>
                    setProjectInfo({ ...projectInfo, projectDescription: e.target.value })
                  }
                  placeholder="Explain the problem statement, modules, and workflow."
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Project objectives</Label>
                <Textarea
                  value={projectInfo.projectObjectives}
                  onChange={(e) =>
                    setProjectInfo({ ...projectInfo, projectObjectives: e.target.value })
                  }
                  placeholder="List core goals and deliverables."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Technologies used</Label>
                <Input
                  value={projectInfo.technologiesUsed}
                  onChange={(e) =>
                    setProjectInfo({ ...projectInfo, technologiesUsed: e.target.value })
                  }
                  placeholder="React, Node.js, MongoDB, Python, OpenCV"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Required delivery date</Label>
                <Input
                  type="date"
                  value={projectInfo.requiredDeliveryDate}
                  onChange={(e) =>
                    setProjectInfo({ ...projectInfo, requiredDeliveryDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Team member names (optional)</Label>
                <Input
                  value={projectInfo.teamMemberNames}
                  onChange={(e) =>
                    setProjectInfo({ ...projectInfo, teamMemberNames: e.target.value })
                  }
                  placeholder="Rahul Sharma, Sneha K, Arjun Rao"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Special instructions (optional)</Label>
                <Textarea
                  value={projectInfo.specialInstructions}
                  onChange={(e) =>
                    setProjectInfo({ ...projectInfo, specialInstructions: e.target.value })
                  }
                  placeholder="Slide count limits, IEEE citation formatting, or viva emphasis."
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {loadingServices ? (
                <p className="text-sm text-[#7b7266]">Loading services</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {services.map((svc) => {
                    const checked = selectedServiceIds.includes(svc._id);
                    return (
                      <label
                        key={svc._id}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition-colors duration-150 ${
                          checked
                            ? "border-[#8f6214] bg-[#efe9df]/70"
                            : "border-[#1f1b16]/12 bg-[#ffffff] hover:bg-[#f7f4ee]"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleService(svc._id)}
                            className="mt-1 h-4 w-4 rounded border-[#1f1b16]/25 accent-[#8f6214]"
                          />
                          <div>
                            <p className="text-sm font-medium text-[#1f1b16]">{svc.name}</p>
                            <p className="mt-0.5 text-xs text-[#7b7266] tabular">
                              {svc.deliveryDays}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-medium text-[#1f1b16] shrink-0 text-right tabular">
                          {formatServicePrice(svc)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="rounded-xl border border-[#1f1b16]/12 bg-[#efe9df]/65 p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-xs text-[#5e554a]">Estimated starting total</p>
                  <p className="text-xs text-[#7b7266] mt-0.5">
                    Estimate only. Final pricing is confirmed personally after reviewing requirements.
                  </p>
                </div>
                <div className="font-mono text-xl font-medium text-[#1f1b16] tabular">
                  {formatEstimateWithCustom(selectedServices, estimatedTotal)}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <Alert variant="info" className="flex items-start gap-2.5">
                <Info size={16} className="shrink-0 mt-0.5 text-[#8f6214]" />
                <span>
                  Attach your college PPT, Word, or LaTeX template, existing drafts, source code
                  ZIP, screenshots, or diagrams. Label each file using its category menu.
                </span>
              </Alert>
              <FileUploader files={files} onChange={setFiles} onError={setError} />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 text-sm">
                <div className="rounded-xl border border-[#1f1b16]/10 bg-[#ffffff] p-4 space-y-1.5">
                  <h3 className="font-medium text-[#1f1b16]">Student information</h3>
                  <p>{personalInfo.studentName}</p>
                  <p className="font-mono text-xs text-[#5e554a] tabular">
                    {personalInfo.whatsappNumber}
                  </p>
                  <p className="text-[#5e554a]">{personalInfo.email}</p>
                  <p className="text-[#5e554a]">
                    {personalInfo.collegeName} — {personalInfo.department} ({personalInfo.semester})
                  </p>
                  <p className="text-xs text-[#7b7266]">{personalInfo.university}</p>
                </div>

                <div className="rounded-xl border border-[#1f1b16]/10 bg-[#ffffff] p-4 space-y-1.5">
                  <h3 className="font-medium text-[#1f1b16]">Project summary</h3>
                  <p className="font-medium text-[#8f6214]">{projectInfo.projectTitle}</p>
                  <p className="text-xs text-[#5e554a] line-clamp-3">
                    {projectInfo.projectDescription}
                  </p>
                  <p className="text-xs text-[#7b7266]">Tech: {projectInfo.technologiesUsed}</p>
                  <p className="font-mono text-xs text-[#7b7266] tabular">
                    Target date: {projectInfo.requiredDeliveryDate}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#1f1b16]/10 bg-[#ffffff] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-[#1f1b16] text-sm">
                    Selected services ({selectedServices.length})
                  </h3>
                  <span className="font-mono text-lg font-medium text-[#1f1b16] tabular">
                    Est. {formatEstimateWithCustom(selectedServices, estimatedTotal)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedServices.map((s) => (
                    <Badge key={s._id} variant="default">
                      {s.name} ({formatServicePrice(s)})
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-[#7b7266] pt-1 tabular">
                  Attached files: {files.length} file{files.length === 1 ? "" : "s"}.{" "}
                  {canPayImmediately
                    ? "Ready for secure online payment (UPI / Cards / Netbanking) or WhatsApp confirmation."
                    : "Custom-priced items unlock online payment after coordinator quotation review."}
                </p>
              </div>

              <Alert variant={canPayImmediately ? "info" : "warning"}>
                {canPayImmediately ? (
                  <>
                    You can submit and pay{" "}
                    <strong className="font-mono">{formatInr(estimatedTotal)}</strong> immediately
                    via Razorpay (UPI, GPay, Cards, Netbanking) for instant priority confirmation, or
                    submit as an enquiry to confirm on WhatsApp first.
                  </>
                ) : (
                  <>
                    Your selection includes a custom-priced build (
                    {formatEstimateWithCustom(selectedServices, estimatedTotal)}). Submit your
                    files for review and pay online once our coordinator sets your quotation.
                  </>
                )}
              </Alert>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-4 text-xs text-[#5e554a] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#1f1b16]/25 accent-[#8f6214]"
                />
                <span>
                  I confirm that the uploaded templates and project details are accurate, and I
                  consent to CampusCraft contacting me on WhatsApp (
                  <strong className="font-mono text-[#1f1b16]">{personalInfo.whatsappNumber}</strong>)
                  to confirm and process this enquiry.
                </span>
              </label>

              {submitting && uploadProgress > 0 && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#5e554a] tabular">
                    <span>Uploading files and creating enquiry</span>
                    <span className="font-mono">{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} />
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1f1b16]/10 pt-5">
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={step === 0 || submitting}
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </Button>

            {step < STEP_TITLES.length - 1 ? (
              <Button type="button" variant="navy" onClick={handleNext}>
                <span>Continue</span>
                <ArrowRight size={16} />
              </Button>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => handleSubmit("draft")}
                >
                  Save as draft
                </Button>
                <Button
                  type="button"
                  variant={canPayImmediately ? "outline" : "navy"}
                  disabled={submitting}
                  onClick={() => handleSubmit("enquiry")}
                >
                  <PaperPlaneTilt size={16} />
                  <span>{submitting ? "Submitting" : "Submit enquiry only"}</span>
                </Button>
                {canPayImmediately && (
                  <Button
                    type="button"
                    variant="navy"
                    disabled={submitting}
                    onClick={() => handleSubmit("pay_now")}
                  >
                    <CreditCard size={16} />
                    <span>
                      {submitting
                        ? "Processing..."
                        : `Submit & pay ${formatInr(estimatedTotal)}`}
                    </span>
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-xs text-[#7b7266]">
        <CheckCircle size={16} className="text-[#8f6214]" />
        <span>Files are encrypted in transit and stored privately per student account.</span>
      </div>
    </div>
  );
}
