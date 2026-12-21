import { FALLBACK_SERVICES } from "@/lib/fallbackServices";
import { requireSupabase, supabase, WHATSAPP_BUSINESS_NUMBER } from "@/lib/supabase";
import {
  AdminAnalytics,
  AdminNotification,
  Enquiry,
  EnquiryStatus,
  FileCategory,
  PaymentStatus,
  PaymentTransaction,
  ServiceCategory,
  ServiceItem,
  UploadedFileItem,
  User,
} from "@/types";

export const PRIVATE_STORAGE_BUCKET = "campuscraft-private";

export const PRICING_DISCLAIMER =
  "Displayed amounts are starting estimates. Fixed-price services can be paid online via UPI, cards, or netbanking; custom-priced builds (such as Project Building) unlock online payment once our coordinator reviews scope and shares your quotation.";

interface DbProfileRow {
  id: string;
  name: string;
  email: string;
  role: "student" | "admin";
  whatsapp_number?: string;
  college_name?: string;
  department?: string;
  semester?: string;
  university?: string;
  created_at?: string;
}

interface DbServiceRow {
  id: string;
  slug: string;
  name: string;
  category: ServiceCategory;
  description: string;
  starting_price: number;
  is_custom_price?: boolean;
  price_label?: string | null;
  delivery_days: string;
  features?: string[];
  is_package?: boolean;
  is_active: boolean;
  sort_order: number;
}

interface DbEnquiryRow {
  id: string;
  enquiry_id: string;
  student_id: string;
  personal_info: Enquiry["personalInfo"];
  project_info: Enquiry["projectInfo"];
  selected_services: Enquiry["selectedServices"];
  pricing: Enquiry["pricing"];
  payment_status?: PaymentStatus;
  payable_amount_paise?: number;
  paid_amount_paise?: number;
  payment_verified_at?: string | null;
  receipt_number?: string | null;
  files: UploadedFileItem[];
  delivered_files: UploadedFileItem[];
  status: EnquiryStatus;
  whatsapp: Enquiry["whatsapp"];
  admin_notes?: string;
  admin_responses?: Enquiry["adminResponses"];
  contacted_at?: string | null;
  status_history?: Enquiry["statusHistory"];
  created_at: string;
  updated_at: string;
}

interface DbPaymentTxRow {
  id: string;
  enquiry_id: string;
  student_id: string;
  gateway: "razorpay";
  razorpay_order_id: string;
  razorpay_payment_id?: string | null;
  amount_paise: number;
  currency: string;
  status: PaymentTransaction["status"];
  method?: PaymentTransaction["method"] | null;
  receipt_number?: string | null;
  error_reason?: string | null;
  created_at: string;
  updated_at: string;
}

interface DbAdminNotificationRow {
  id: string;
  type: AdminNotification["type"];
  enquiry_id?: string | null;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

async function extractEdgeFunctionError(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === "object" && "context" in error) {
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      try {
        const parsed = (await ctx.json()) as { error?: string; message?: string };
        if (parsed?.error) return parsed.error;
        if (parsed?.message) return parsed.message;
      } catch {
        // Ignore body parse issues
      }
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function mapProfileRow(row: DbProfileRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    whatsappNumber: row.whatsapp_number || "",
    collegeName: row.college_name || "",
    department: row.department || "",
    semester: row.semester || "",
    university: row.university || "",
    createdAt: row.created_at,
  };
}

export function mapServiceRow(row: DbServiceRow): ServiceItem {
  return {
    _id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    description: row.description,
    startingPrice: row.starting_price,
    isCustomPrice: Boolean(row.is_custom_price),
    priceLabel: row.price_label || undefined,
    deliveryDays: row.delivery_days,
    features: Array.isArray(row.features) ? row.features : [],
    isPackage: Boolean(row.is_package),
    isActive: row.is_active,
    sortOrder: row.sort_order,
  };
}

export function buildClickToChatLink(phoneDigits: string, message: string): string {
  const clean = phoneDigits.replace(/[^\d]/g, "");
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function mapEnquiryRow(row: DbEnquiryRow): Enquiry {
  const fallbackConfirmText = `CONFIRM ${row.enquiry_id} - Hi CampusCraft, I confirm my project enquiry for "${row.project_info?.projectTitle || ""}".`;
  const computedFallback = buildClickToChatLink(WHATSAPP_BUSINESS_NUMBER, fallbackConfirmText);

  const whatsapp = {
    confirmationSent: Boolean(row.whatsapp?.confirmationSent),
    confirmationSentAt: row.whatsapp?.confirmationSentAt,
    deliveryMode: row.whatsapp?.deliveryMode || "click_to_chat_fallback",
    messageId: row.whatsapp?.messageId,
    fallbackLink:
      row.whatsapp?.fallbackLink ||
      (row.status !== "Draft" ? computedFallback : undefined),
    linkOpenedAt: row.whatsapp?.linkOpenedAt,
    linkOpenedCount: Number(row.whatsapp?.linkOpenedCount || 0),
    confirmedAt: row.whatsapp?.confirmedAt,
    confirmedByPhone: row.whatsapp?.confirmedByPhone,
    adminNotifiedAt: row.whatsapp?.adminNotifiedAt,
    adminFallbackLink: row.whatsapp?.adminFallbackLink,
    lastError: row.whatsapp?.lastError,
  };

  const fallbackPaise = Math.max(
    0,
    Math.round(
      (row.pricing?.finalQuote ?? row.pricing?.customQuote ?? row.pricing?.estimatedTotal ?? 0) * 100
    )
  );

  return {
    _id: row.id,
    enquiryId: row.enquiry_id,
    studentId: row.student_id,
    personalInfo: row.personal_info,
    projectInfo: row.project_info,
    selectedServices: Array.isArray(row.selected_services) ? row.selected_services : [],
    pricing: row.pricing,
    paymentStatus: row.payment_status || "unpaid",
    payableAmountPaise: Number(row.payable_amount_paise ?? fallbackPaise),
    paidAmountPaise: Number(row.paid_amount_paise ?? 0),
    paymentVerifiedAt: row.payment_verified_at || undefined,
    receiptNumber: row.receipt_number || undefined,
    files: Array.isArray(row.files) ? row.files : [],
    deliveredFiles: Array.isArray(row.delivered_files) ? row.delivered_files : [],
    status: row.status,
    whatsapp,
    adminNotes: row.admin_notes || "",
    adminResponses: Array.isArray(row.admin_responses) ? row.admin_responses : [],
    contactedAt: row.contacted_at || undefined,
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPaymentTxRow(row: DbPaymentTxRow): PaymentTransaction {
  return {
    id: row.id,
    enquiryId: row.enquiry_id,
    studentId: row.student_id,
    gateway: row.gateway,
    razorpayOrderId: row.razorpay_order_id,
    razorpayPaymentId: row.razorpay_payment_id || undefined,
    amountPaise: row.amount_paise,
    currency: row.currency,
    status: row.status,
    method: row.method || undefined,
    receiptNumber: row.receipt_number || undefined,
    errorReason: row.error_reason || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapAdminNotificationRow(row: DbAdminNotificationRow): AdminNotification {
  return {
    id: row.id,
    type: row.type,
    enquiryId: row.enquiry_id || null,
    title: row.title,
    message: row.message,
    metadata: row.metadata || {},
    isRead: row.is_read,
    readAt: row.read_at || null,
    createdAt: row.created_at,
  };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

// ---------------------------------------------------------------------------
// Public Services & Contact
// ---------------------------------------------------------------------------
export async function fetchPublicServices(): Promise<{
  services: ServiceItem[];
  pricingDisclaimer: string;
  whatsapp: { businessNumber: string };
}> {
  if (!supabase) {
    return {
      services: FALLBACK_SERVICES,
      pricingDisclaimer: PRICING_DISCLAIMER,
      whatsapp: { businessNumber: WHATSAPP_BUSINESS_NUMBER },
    };
  }

  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error || !Array.isArray(data) || data.length === 0) {
    return {
      services: FALLBACK_SERVICES,
      pricingDisclaimer: PRICING_DISCLAIMER,
      whatsapp: { businessNumber: WHATSAPP_BUSINESS_NUMBER },
    };
  }

  return {
    services: (data as DbServiceRow[]).map(mapServiceRow),
    pricingDisclaimer: PRICING_DISCLAIMER,
    whatsapp: { businessNumber: WHATSAPP_BUSINESS_NUMBER },
  };
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  whatsappNumber?: string;
  subject: string;
  message: string;
}): Promise<{ message: string }> {
  const client = requireSupabase();
  const name = payload.name.trim();
  const email = payload.email.trim();
  const subject = payload.subject.trim();
  const message = payload.message.trim();

  if (name.length < 2 || name.length > 120) {
    throw new Error("Please enter your full name (2 to 120 characters).");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid email address.");
  }
  if (subject.length < 2 || subject.length > 200) {
    throw new Error("Subject must be between 2 and 200 characters.");
  }
  if (message.length < 5 || message.length > 4000) {
    throw new Error("Message must be between 5 and 4000 characters.");
  }

  const { data, error } = await client.functions.invoke("contact-notify", {
    body: {
      name,
      email,
      whatsappNumber: payload.whatsappNumber?.trim() || "",
      subject,
      message,
    },
  });

  if (error) {
    throw new Error(
      await extractEdgeFunctionError(error, "Unable to submit contact message right now.")
    );
  }

  return {
    message:
      (data as { message?: string } | null)?.message ||
      "Message sent. Our coordinator will reply to your email or WhatsApp shortly.",
  };
}

// ---------------------------------------------------------------------------
// Student Enquiries & Private File Operations
// ---------------------------------------------------------------------------
export async function createStudentEnquiry(params: {
  userId: string;
  personalInfo: Enquiry["personalInfo"];
  projectInfo: Enquiry["projectInfo"];
  serviceIds: string[];
  files: Array<{ file: File; category: FileCategory }>;
  saveAsDraft: boolean;
  consentAccepted: boolean;
  onProgress?: (pct: number) => void;
}): Promise<Enquiry> {
  const client = requireSupabase();

  params.onProgress?.(10);

  const { data: createdRow, error: createErr } = await client.rpc("create_student_enquiry", {
    p_personal_info: params.personalInfo,
    p_project_info: params.projectInfo,
    p_service_ids: params.serviceIds,
    p_save_as_draft: params.saveAsDraft,
    p_consent_accepted: params.consentAccepted,
  });

  if (createErr || !createdRow) {
    throw new Error(createErr?.message || "Failed to create enquiry.");
  }

  let currentRow = createdRow as DbEnquiryRow;

  if (params.files.length > 0) {
    const uploadedMeta: UploadedFileItem[] = [];
    for (let i = 0; i < params.files.length; i++) {
      const item = params.files[i];
      const fileId = crypto.randomUUID();
      const storagePath = `${params.userId}/${currentRow.enquiry_id}/${item.category}_${fileId}_${sanitizeFilename(item.file.name)}`;

      const { error: uploadErr } = await client.storage
        .from(PRIVATE_STORAGE_BUCKET)
        .upload(storagePath, item.file, {
          contentType: item.file.type || "application/octet-stream",
          upsert: false,
        });

      if (uploadErr) {
        throw new Error(`File upload failed for "${item.file.name}": ${uploadErr.message}`);
      }

      uploadedMeta.push({
        fileId,
        storagePath,
        originalName: item.file.name,
        mimeType: item.file.type || "application/octet-stream",
        size: item.file.size,
        category: item.category,
        storageProvider: "supabase",
        uploadedAt: new Date().toISOString(),
      });

      const pct = Math.round(15 + ((i + 1) / params.files.length) * 65);
      params.onProgress?.(pct);
    }

    const { data: withFiles, error: attachErr } = await client.rpc("attach_student_enquiry_files", {
      p_enquiry_id: currentRow.enquiry_id,
      p_files: uploadedMeta,
    });
    if (attachErr) throw new Error(attachErr.message);
    if (withFiles) currentRow = withFiles as DbEnquiryRow;
  }

  params.onProgress?.(85);

  if (!params.saveAsDraft) {
    try {
      const { data: notifyData } = await client.functions.invoke("enquiry-notify", {
        body: { enquiryId: currentRow.enquiry_id },
      });
      if (notifyData && typeof notifyData === "object" && "enquiry" in notifyData) {
        currentRow = (notifyData as { enquiry: DbEnquiryRow }).enquiry;
      }
    } catch {
      // Fallback link still available
    }
  }

  params.onProgress?.(100);
  return mapEnquiryRow(currentRow);
}

export async function listMyEnquiries(): Promise<Enquiry[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("enquiries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new Error(error.message);
  return ((data as DbEnquiryRow[]) ?? []).map(mapEnquiryRow);
}

export async function getStudentEnquiryById(enquiryId: string): Promise<Enquiry> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("enquiries")
    .select("*")
    .eq("enquiry_id", enquiryId)
    .single();

  if (error || !data) throw new Error(error?.message || "Enquiry not found.");
  return mapEnquiryRow(data as DbEnquiryRow);
}

export async function submitDraftEnquiry(enquiryId: string): Promise<Enquiry> {
  const client = requireSupabase();
  const { data, error } = await client.rpc("submit_draft_enquiry", {
    p_enquiry_id: enquiryId,
  });
  if (error || !data) throw new Error(error?.message || "Could not submit draft.");

  let row = data as DbEnquiryRow;
  try {
    const { data: notifyData } = await client.functions.invoke("enquiry-notify", {
      body: { enquiryId },
    });
    if (notifyData && typeof notifyData === "object" && "enquiry" in notifyData) {
      row = (notifyData as { enquiry: DbEnquiryRow }).enquiry;
    }
  } catch {
    // Fallback link stays active
  }

  return mapEnquiryRow(row);
}

export async function recordWhatsappOpened(enquiryId: string): Promise<Enquiry> {
  const client = requireSupabase();
  const { data, error } = await client.rpc("record_whatsapp_link_opened", {
    p_enquiry_id: enquiryId,
  });
  if (error || !data) throw new Error(error?.message || "Could not record WhatsApp click.");
  return mapEnquiryRow(data as DbEnquiryRow);
}

// ---------------------------------------------------------------------------
// Online Payment (Razorpay Edge Functions + Transaction Ledger)
// ---------------------------------------------------------------------------
export async function createPaymentOrder(enquiryId: string): Promise<{
  orderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  enquiryId: string;
  prefill: { name?: string; email?: string; contact?: string };
}> {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke("create-payment-order", {
    body: { enquiryId },
  });

  if (error) {
    throw new Error(
      await extractEdgeFunctionError(error, "Unable to initiate online payment order.")
    );
  }
  if (!data || typeof data !== "object" || !("orderId" in data)) {
    throw new Error("Invalid payment order response from server.");
  }

  return data as {
    orderId: string;
    amountPaise: number;
    currency: string;
    keyId: string;
    enquiryId: string;
    prefill: { name?: string; email?: string; contact?: string };
  };
}

export async function verifyRazorpayPayment(payload: {
  enquiryId: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<{ verified: boolean; receiptNumber: string; paymentId: string; enquiry: Enquiry }> {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke("verify-payment", {
    body: payload,
  });

  if (error) {
    throw new Error(
      await extractEdgeFunctionError(
        error,
        "Payment verification could not be completed. If debited, webhook verification will sync automatically."
      )
    );
  }

  const parsed = data as {
    verified: boolean;
    receiptNumber: string;
    paymentId: string;
    enquiry: DbEnquiryRow;
  };

  return {
    verified: Boolean(parsed.verified),
    receiptNumber: parsed.receiptNumber,
    paymentId: parsed.paymentId,
    enquiry: mapEnquiryRow(parsed.enquiry),
  };
}

export async function listEnquiryPaymentTransactions(
  enquiryId: string
): Promise<PaymentTransaction[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("payment_transactions")
    .select("*")
    .eq("enquiry_id", enquiryId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return ((data as DbPaymentTxRow[]) ?? []).map(mapPaymentTxRow);
}

export async function downloadPrivateFile(
  enquiry: Enquiry,
  fileId: string,
  filename: string
): Promise<void> {
  const client = requireSupabase();
  const match =
    enquiry.files.find((f) => f.fileId === fileId) ||
    enquiry.deliveredFiles.find((f) => f.fileId === fileId);

  if (!match || !match.storagePath) {
    throw new Error("File storage path not found.");
  }

  const { data, error } = await client.storage
    .from(PRIVATE_STORAGE_BUCKET)
    .createSignedUrl(match.storagePath, 120, { download: filename });

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || "Could not generate private download link.");
  }

  const link = document.createElement("a");
  link.href = data.signedUrl;
  link.download = filename;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// ---------------------------------------------------------------------------
// Admin Console Operations & Notifications
// ---------------------------------------------------------------------------
export async function fetchAdminAnalytics(): Promise<AdminAnalytics> {
  const client = requireSupabase();
  const { data, error } = await client.rpc("get_admin_analytics");
  if (error || !data) throw new Error(error?.message || "Failed to load admin analytics.");
  return data as AdminAnalytics;
}

export async function listAdminNotifications(limit = 30): Promise<AdminNotification[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("admin_notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return ((data as DbAdminNotificationRow[]) ?? []).map(mapAdminNotificationRow);
}

export async function markAdminNotificationRead(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from("admin_notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function markAllAdminNotificationsRead(): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from("admin_notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("is_read", false);
  if (error) throw new Error(error.message);
}

export async function notifyStudentQuoteReady(enquiryId: string): Promise<{
  notifiedEmail: boolean;
  notifiedWhatsapp: boolean;
}> {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke("quote-notify", {
    body: { enquiryId },
  });
  if (error) {
    throw new Error(await extractEdgeFunctionError(error, "Could not notify student of quotation."));
  }
  return data as { notifiedEmail: boolean; notifiedWhatsapp: boolean };
}

export async function listAdminEnquiries(params: {
  status: string;
  paymentStatus?: string;
  search: string;
  page: number;
  limit: number;
}): Promise<{
  enquiries: Enquiry[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const client = requireSupabase();

  let query = client
    .from("enquiries")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (params.status && params.status !== "all") {
    const filterMap: Record<string, string[]> = {
      pending: ["Submitted", "Awaiting WhatsApp Confirmation"],
      confirmed: ["Confirmed"],
      contacted: ["Contacted"],
      in_progress: ["Under Review", "Work in Progress"],
      completed: ["Completed"],
    };
    const mapped = filterMap[params.status.toLowerCase()];
    if (mapped) {
      query = query.in("status", mapped);
    } else {
      query = query.eq("status", params.status);
    }
  }

  if (params.paymentStatus && params.paymentStatus !== "all") {
    if (params.paymentStatus === "failed_refunded") {
      query = query.in("payment_status", ["failed", "refunded"]);
    } else if (params.paymentStatus === "unpaid") {
      query = query.in("payment_status", ["unpaid", "pending"]);
    } else {
      query = query.eq("payment_status", params.paymentStatus);
    }
  }

  const cleanSearch = params.search.trim().replace(/[,%()]/g, "");
  if (cleanSearch) {
    query = query.or(
      `enquiry_id.ilike.%${cleanSearch}%,receipt_number.ilike.%${cleanSearch}%,personal_info->>studentName.ilike.%${cleanSearch}%,personal_info->>whatsappNumber.ilike.%${cleanSearch}%,project_info->>projectTitle.ilike.%${cleanSearch}%`
    );
  }

  const from = (params.page - 1) * params.limit;
  const to = from + params.limit - 1;
  const { data, count, error } = await query.range(from, to);

  if (error) throw new Error(error.message);
  const total = count ?? 0;

  return {
    enquiries: ((data as DbEnquiryRow[]) ?? []).map(mapEnquiryRow),
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function getAdminEnquiryDetail(enquiryId: string): Promise<{
  enquiry: Enquiry;
  whatsappContactLink: string;
}> {
  const enquiry = await getStudentEnquiryById(enquiryId);
  const msg = `Hi ${enquiry.personalInfo.studentName}, this is CampusCraft regarding your enquiry ${enquiry.enquiryId} (${enquiry.projectInfo.projectTitle}).`;
  return {
    enquiry,
    whatsappContactLink: buildClickToChatLink(enquiry.personalInfo.whatsappNumber, msg),
  };
}

export async function adminUpdateEnquiry(
  current: Enquiry,
  adminName: string,
  payload: {
    status?: EnquiryStatus;
    adminNotes?: string;
    customQuote?: number | null;
    finalQuote?: number | null;
    quoteNotes?: string;
    adminResponse?: string;
    markContacted?: boolean;
  }
): Promise<Enquiry> {
  const client = requireSupabase();

  const nextPricing = { ...current.pricing };
  if (payload.customQuote !== undefined) {
    if (payload.customQuote === null) delete nextPricing.customQuote;
    else nextPricing.customQuote = payload.customQuote;
  }
  if (payload.finalQuote !== undefined) {
    if (payload.finalQuote === null) delete nextPricing.finalQuote;
    else nextPricing.finalQuote = payload.finalQuote;
  }
  if (payload.quoteNotes !== undefined) {
    nextPricing.quoteNotes = payload.quoteNotes;
  }

  const nextResponses = [...current.adminResponses];
  if (payload.adminResponse?.trim()) {
    nextResponses.push({
      message: payload.adminResponse.trim(),
      createdByName: adminName,
      createdAt: new Date().toISOString(),
    });
  }

  let nextStatus = current.status;
  let contactedAt = current.contactedAt;
  const nextHistory = [...current.statusHistory];

  if (payload.markContacted) {
    contactedAt = new Date().toISOString();
    if (!payload.status && current.status === "Confirmed") {
      nextStatus = "Contacted";
      nextHistory.push({
        status: "Contacted",
        note: "Administrator contacted student via WhatsApp/phone",
        updatedByRole: "admin",
        updatedAt: new Date().toISOString(),
      });
    }
  }

  if (payload.status && payload.status !== current.status) {
    nextStatus = payload.status;
    if (payload.status === "Contacted" && !contactedAt) {
      contactedAt = new Date().toISOString();
    }
    nextHistory.push({
      status: payload.status,
      note: `Status updated to ${payload.status} by administrator`,
      updatedByRole: "admin",
      updatedAt: new Date().toISOString(),
    });
  }

  const { data, error } = await client
    .from("enquiries")
    .update({
      status: nextStatus,
      admin_notes: payload.adminNotes ?? current.adminNotes ?? "",
      pricing: nextPricing,
      admin_responses: nextResponses,
      contacted_at: contactedAt ?? null,
      status_history: nextHistory,
    })
    .eq("enquiry_id", current.enquiryId)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to update enquiry.");
  return mapEnquiryRow(data as DbEnquiryRow);
}

export async function adminUploadDeliverables(
  enquiry: Enquiry,
  files: FileList
): Promise<Enquiry> {
  const client = requireSupabase();
  const nextDelivered = [...enquiry.deliveredFiles];

  for (const file of Array.from(files)) {
    const fileId = crypto.randomUUID();
    const storagePath = `${enquiry.studentId}/${enquiry.enquiryId}/delivered_${fileId}_${sanitizeFilename(file.name)}`;

    const { error: uploadErr } = await client.storage
      .from(PRIVATE_STORAGE_BUCKET)
      .upload(storagePath, file, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadErr) throw new Error(uploadErr.message);

    nextDelivered.push({
      fileId,
      storagePath,
      originalName: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      category: "delivered_file",
      storageProvider: "supabase",
      uploadedAt: new Date().toISOString(),
    });
  }

  const { data, error } = await client
    .from("enquiries")
    .update({ delivered_files: nextDelivered })
    .eq("enquiry_id", enquiry.enquiryId)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to save deliverables.");
  return mapEnquiryRow(data as DbEnquiryRow);
}

export async function fetchAdminServices(): Promise<ServiceItem[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("services")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) throw new Error(error.message);
  return ((data as DbServiceRow[]) ?? []).map(mapServiceRow);
}

export async function adminUpdateService(
  id: string,
  patch: Partial<ServiceItem>
): Promise<void> {
  const client = requireSupabase();
  const dbPatch: Record<string, unknown> = {};
  if (patch.startingPrice !== undefined) dbPatch.starting_price = patch.startingPrice;
  if (patch.deliveryDays !== undefined) dbPatch.delivery_days = patch.deliveryDays;
  if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.name !== undefined) dbPatch.name = patch.name;

  const { error } = await client.from("services").update(dbPatch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function adminCreateService(payload: {
  name: string;
  category: ServiceCategory;
  startingPrice: number;
  isCustomPrice: boolean;
  priceLabel: string;
  deliveryDays: string;
  description: string;
  isPackage: boolean;
}): Promise<void> {
  const client = requireSupabase();
  const slug = payload.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const { error } = await client.from("services").insert({
    slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
    name: payload.name.trim(),
    category: payload.category,
    starting_price: payload.startingPrice,
    is_custom_price: payload.isCustomPrice,
    price_label: payload.priceLabel || null,
    delivery_days: payload.deliveryDays.trim(),
    description: payload.description.trim(),
    is_package: payload.isPackage,
    is_active: true,
    features: [],
  });
  if (error) throw new Error(error.message);
}
