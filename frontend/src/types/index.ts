export type UserRole = "student" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  whatsappNumber: string;
  collegeName?: string;
  department?: string;
  semester?: string;
  university?: string;
  createdAt?: string;
}

export type ServiceCategory =
  | "presentation"
  | "report"
  | "planning"
  | "diagram"
  | "package"
  | "development";

export interface ServiceItem {
  _id: string;
  slug: string;
  name: string;
  category: ServiceCategory;
  description: string;
  startingPrice: number;
  isCustomPrice?: boolean;
  priceLabel?: string;
  deliveryDays: string;
  features: string[];
  isPackage: boolean;
  isActive: boolean;
  sortOrder: number;
}

export type EnquiryStatus =
  | "Draft"
  | "Submitted"
  | "Awaiting WhatsApp Confirmation"
  | "Confirmed"
  | "Under Review"
  | "Contacted"
  | "Work in Progress"
  | "Completed"
  | "Cancelled";

export type FileCategory =
  | "college_ppt_template"
  | "latex_zip_template"
  | "project_report_template"
  | "existing_pdf_report"
  | "word_document"
  | "ppt_file"
  | "source_code_zip"
  | "reference_document"
  | "project_screenshot"
  | "diagram_image"
  | "delivered_file";

export interface UploadedFileItem {
  fileId: string;
  storagePath?: string;
  originalName: string;
  mimeType: string;
  size: number;
  category: FileCategory;
  storageProvider: "local" | "supabase" | "cloudinary";
  uploadedAt: string;
  notes?: string;
}

export interface Enquiry {
  _id: string;
  enquiryId: string;
  studentId: string;
  personalInfo: {
    studentName: string;
    whatsappNumber: string;
    email: string;
    collegeName: string;
    department: string;
    semester: string;
    university: string;
  };
  projectInfo: {
    projectTitle: string;
    projectDescription: string;
    projectObjectives: string;
    technologiesUsed: string;
    teamMemberNames?: string;
    specialInstructions?: string;
    requiredDeliveryDate: string;
  };
  selectedServices: Array<{
    serviceId: string;
    slug: string;
    name: string;
    startingPrice: number;
    isCustomPrice?: boolean;
    priceLabel?: string;
  }>;
  pricing: {
    estimatedTotal: number;
    customQuote?: number;
    finalQuote?: number;
    currency: string;
    quoteNotes?: string;
  };
  files: UploadedFileItem[];
  deliveredFiles: UploadedFileItem[];
  status: EnquiryStatus;
  whatsapp: {
    confirmationSent: boolean;
    confirmationSentAt?: string;
    deliveryMode: "cloud_api" | "click_to_chat_fallback" | "not_sent";
    messageId?: string;
    fallbackLink?: string;
    linkOpenedAt?: string;
    linkOpenedCount: number;
    confirmedAt?: string;
    confirmedByPhone?: string;
    adminNotifiedAt?: string;
    adminFallbackLink?: string;
    lastError?: string;
  };
  adminNotes?: string;
  adminResponses: Array<{
    message: string;
    createdByName: string;
    createdAt: string;
  }>;
  contactedAt?: string;
  statusHistory: Array<{
    status: EnquiryStatus;
    note?: string;
    updatedByRole: string;
    updatedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAnalytics {
  totalEnquiries: number;
  newEnquiries: number;
  confirmedEnquiries: number;
  pendingConfirmations: number;
  contactedStudents: number;
  activeProjects: number;
  completedProjects: number;
  estimatedBusinessValue: number;
}
