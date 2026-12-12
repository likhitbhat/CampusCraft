import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, Info, Send } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FileUploader, PendingUploadFile } from "@/components/enquiry/FileUploader";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/context/AuthContext";
import { api, getApiErrorMessage } from "@/lib/api";
import { usePageMeta } from "@/lib/usePageMeta";
import { formatEstimateWithCustom, formatServicePrice } from "@/lib/utils";
import { Enquiry, ServiceItem } from "@/types";

const STEP_TITLES = [
  "Personal Details",
  "Project Details",
  "Services & Estimate",
  "Upload Files",
  "Review & Submit",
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

  // Restore autosaved form draft on mount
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

  // Autosave progress locally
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
    queryFn: async () => {
      const res = await api.get<{ services: ServiceItem[]; pricingDisclaimer: string }>(
        "/services"
      );
      return res.data;
    },
  });

  const services = servicesData?.services ?? [];

  // Pre-select services passed from /services or /pricing query params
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
          "Please fill in all personal fields and ensure your WhatsApp number includes country code (e.g. +919876543210)."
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
          "Please complete project title, description (min 10 chars), objectives, technologies, and required delivery date."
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

  const handleSubmit = async (saveAsDraft: boolean) => {
    if (!consentAccepted) {
      setError("Please accept the privacy and consent notice before submitting.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setUploadProgress(5);

    try {
      const formData = new FormData();
      formData.append("personalInfo", JSON.stringify(personalInfo));
      formData.append("projectInfo", JSON.stringify(projectInfo));
      formData.append("serviceIds", JSON.stringify(selectedServiceIds));
      formData.append("consentAccepted", "true");
      formData.append("saveAsDraft", saveAsDraft ? "true" : "false");
      formData.append(
        "fileCategories",
        JSON.stringify(files.map((item) => item.category))
      );

      for (const item of files) {
        formData.append("files", item.file);
      }

      const res = await api.post<{ enquiry: Enquiry }>("/enquiries", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (evt) => {
          if (evt.total) {
            const pct = Math.round((evt.loaded / evt.total) * 100);
            setUploadProgress(pct);
          }
        },
      });

      sessionStorage.removeItem(draftStorageKey);
      navigate(`/enquiries/${res.data.enquiry.enquiryId}`, {
        state: { justSubmitted: !saveAsDraft },
      });
    } catch (err) {
      setError(getApiErrorMessage(err));
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <Badge variant="cyan">Multi-Step Enquiry Form</Badge>
        <h1 className="text-3xl font-extrabold text-slate-950">Submit Your Project</h1>
        <p className="text-sm text-slate-600">
          Fill in your project details, upload college templates, preview your estimated price,
          and confirm via WhatsApp.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-5 gap-2">
        {STEP_TITLES.map((title, idx) => {
          const active = idx === step;
          const completed = idx < step;
          return (
            <button
              key={title}
              type="button"
              onClick={() => idx < step && setStep(idx)}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                active
                  ? "border-cyan-600 bg-cyan-50/70 text-blue-950"
                  : completed
                    ? "border-emerald-200 bg-emerald-50/50 text-emerald-900 cursor-pointer"
                    : "border-slate-200 bg-white text-slate-400"
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider">
                Step {idx + 1}
              </div>
              <div className="truncate text-xs font-semibold mt-0.5">{title}</div>
            </button>
          );
        })}
      </div>

      {restoredDraft && (
        <Alert variant="info" className="flex flex-wrap items-center justify-between gap-2">
          <span>Your unsaved project draft was restored automatically.</span>
          <Button type="button" size="sm" variant="outline" onClick={discardAutosave}>
            Discard Draft
          </Button>
        </Alert>
      )}

      {error && <Alert variant="error">{error}</Alert>}

      <Card className="shadow-md">
        <CardHeader className="border-b border-slate-100">
          <CardTitle>{STEP_TITLES[step]}</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {step === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Student Name *</Label>
                <Input
                  value={personalInfo.studentName}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, studentName: e.target.value })
                  }
                  placeholder="Rahul Sharma"
                />
              </div>
              <div className="space-y-1.5">
                <Label>WhatsApp Number (with country code) *</Label>
                <Input
                  value={personalInfo.whatsappNumber}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, whatsappNumber: e.target.value })
                  }
                  placeholder="+919876543210"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email Address *</Label>
                <Input
                  type="email"
                  value={personalInfo.email}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, email: e.target.value })
                  }
                  placeholder="rahul@college.edu"
                />
              </div>
              <div className="space-y-1.5">
                <Label>College Name *</Label>
                <Input
                  value={personalInfo.collegeName}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, collegeName: e.target.value })
                  }
                  placeholder="ABC Engineering College"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Department *</Label>
                <Input
                  value={personalInfo.department}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, department: e.target.value })
                  }
                  placeholder="Information Science"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Semester *</Label>
                <Input
                  value={personalInfo.semester}
                  onChange={(e) =>
                    setPersonalInfo({ ...personalInfo, semester: e.target.value })
                  }
                  placeholder="8th Semester"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>University *</Label>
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
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Project Title *</Label>
                  <Input
                    value={projectInfo.projectTitle}
                    onChange={(e) =>
                      setProjectInfo({ ...projectInfo, projectTitle: e.target.value })
                    }
                    placeholder="Smart Attendance System using Computer Vision"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Project Description *</Label>
                  <Textarea
                    value={projectInfo.projectDescription}
                    onChange={(e) =>
                      setProjectInfo({ ...projectInfo, projectDescription: e.target.value })
                    }
                    placeholder="Explain the problem statement, modules, and how your project works..."
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Project Objectives *</Label>
                  <Textarea
                    value={projectInfo.projectObjectives}
                    onChange={(e) =>
                      setProjectInfo({ ...projectInfo, projectObjectives: e.target.value })
                    }
                    placeholder="List the core goals and deliverables of your project..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Technologies Used *</Label>
                  <Input
                    value={projectInfo.technologiesUsed}
                    onChange={(e) =>
                      setProjectInfo({ ...projectInfo, technologiesUsed: e.target.value })
                    }
                    placeholder="React, Node.js, MongoDB, Python, OpenCV"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Required Delivery Date *</Label>
                  <Input
                    type="date"
                    value={projectInfo.requiredDeliveryDate}
                    onChange={(e) =>
                      setProjectInfo({
                        ...projectInfo,
                        requiredDeliveryDate: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Team Member Names (optional)</Label>
                  <Input
                    value={projectInfo.teamMemberNames}
                    onChange={(e) =>
                      setProjectInfo({ ...projectInfo, teamMemberNames: e.target.value })
                    }
                    placeholder="Rahul Sharma, Sneha K, Arjun Rao"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Special Instructions (optional)</Label>
                  <Textarea
                    value={projectInfo.specialInstructions}
                    onChange={(e) =>
                      setProjectInfo({
                        ...projectInfo,
                        specialInstructions: e.target.value,
                      })
                    }
                    placeholder="Specific slide count, IEEE citations, font sizes, or viva focus..."
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {loadingServices ? (
                <p className="text-sm text-slate-500">Loading services...</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {services.map((svc) => {
                    const checked = selectedServiceIds.includes(svc._id);
                    return (
                      <label
                        key={svc._id}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition ${
                          checked
                            ? "border-cyan-600 bg-cyan-50/50 shadow-xs"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleService(svc._id)}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-cyan-600"
                          />
                          <div>
                            <p className="text-sm font-bold text-slate-900">{svc.name}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{svc.deliveryDays}</p>
                          </div>
                        </div>
                        <span className="text-sm font-extrabold text-blue-950 shrink-0 text-right">
                          {formatServicePrice(svc)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="rounded-xl border border-blue-950/15 bg-slate-50 p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Estimated Starting Total
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Estimate only — final price confirmed personally after reviewing project
                    requirements.
                  </p>
                </div>
                <div className="text-xl font-extrabold text-blue-950">
                  {formatEstimateWithCustom(selectedServices, estimatedTotal)}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <Alert variant="info" className="flex items-start gap-2.5">
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-cyan-700" />
                <span>
                  Attach your college PPT/Report/LaTeX template, existing drafts, source code
                  ZIP, screenshots, or diagrams. Tag each file using its dropdown category.
                </span>
              </Alert>
              <FileUploader files={files} onChange={setFiles} onError={setError} />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 text-sm">
                <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                  <h3 className="font-bold text-slate-900">Student Information</h3>
                  <p>{personalInfo.studentName}</p>
                  <p className="text-slate-600">{personalInfo.whatsappNumber}</p>
                  <p className="text-slate-600">{personalInfo.email}</p>
                  <p className="text-slate-600">
                    {personalInfo.collegeName} • {personalInfo.department} (
                    {personalInfo.semester})
                  </p>
                  <p className="text-slate-500 text-xs">{personalInfo.university}</p>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                  <h3 className="font-bold text-slate-900">Project Summary</h3>
                  <p className="font-medium text-blue-950">{projectInfo.projectTitle}</p>
                  <p className="text-xs text-slate-600 line-clamp-3">
                    {projectInfo.projectDescription}
                  </p>
                  <p className="text-xs text-slate-500">
                    Tech: {projectInfo.technologiesUsed}
                  </p>
                  <p className="text-xs text-slate-500">
                    Target Date: {projectInfo.requiredDeliveryDate}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-sm">
                    Selected Services ({selectedServices.length})
                  </h3>
                  <span className="text-lg font-extrabold text-blue-950">
                    Est. {formatEstimateWithCustom(selectedServices, estimatedTotal)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedServices.map((s) => (
                    <Badge key={s._id} variant="cyan">
                      {s.name} ({formatServicePrice(s)})
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-slate-500 pt-1">
                  Uploaded files: {files.length} file{files.length === 1 ? "" : "s"}. No online
                  payment is charged.
                </p>
              </div>

              <Alert variant="warning">
                <strong>Important Disclaimer:</strong> The displayed amount (
                {formatEstimateWithCustom(selectedServices, estimatedTotal)}) is an estimate only.
                Final pricing will be confirmed personally by our administrator via WhatsApp after
                reviewing your project requirements and templates.
              </Alert>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-cyan-600"
                />
                <span>
                  I confirm that the uploaded templates and project details are accurate, and I
                  consent to CampusCraft contacting me on my WhatsApp number (
                  <strong>{personalInfo.whatsappNumber}</strong>) to confirm and process this
                  enquiry.
                </span>
              </label>

              {submitting && uploadProgress > 0 && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Uploading files & creating enquiry...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} />
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={step === 0 || submitting}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            {step < STEP_TITLES.length - 1 ? (
              <Button type="button" variant="navy" onClick={handleNext}>
                Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => handleSubmit(true)}
                >
                  Save as Draft
                </Button>
                <Button
                  type="button"
                  variant="navy"
                  disabled={submitting}
                  onClick={() => handleSubmit(false)}
                >
                  <Send className="h-4 w-4" />
                  {submitting ? "Submitting..." : "Submit Enquiry"}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <CheckCircle2 className="h-4 w-4 text-cyan-600" />
        <span>Files are encrypted in transit and stored privately per student account.</span>
      </div>
    </div>
  );
}
