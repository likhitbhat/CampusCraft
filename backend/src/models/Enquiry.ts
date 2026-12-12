import mongoose, { Document, Schema, Types } from "mongoose";

export const ENQUIRY_STATUSES = [
  "Draft",
  "Submitted",
  "Awaiting WhatsApp Confirmation",
  "Confirmed",
  "Under Review",
  "Contacted",
  "Work in Progress",
  "Completed",
  "Cancelled",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const FILE_CATEGORIES = [
  "college_ppt_template",
  "latex_zip_template",
  "project_report_template",
  "existing_pdf_report",
  "word_document",
  "ppt_file",
  "source_code_zip",
  "reference_document",
  "project_screenshot",
  "diagram_image",
  "delivered_file",
] as const;

export type FileCategory = (typeof FILE_CATEGORIES)[number];

export interface IUploadedFile {
  fileId: string;
  originalName: string;
  mimeType: string;
  size: number;
  category: FileCategory;
  storageProvider: "local" | "supabase" | "cloudinary";
  storageKey: string;
  uploadedAt: Date;
  notes?: string;
}

export interface ISelectedService {
  serviceId: Types.ObjectId;
  slug: string;
  name: string;
  startingPrice: number;
  isCustomPrice?: boolean;
  priceLabel?: string;
}

export interface IAdminResponse {
  message: string;
  createdBy: Types.ObjectId;
  createdByName: string;
  createdAt: Date;
}

export interface IStatusHistoryEntry {
  status: EnquiryStatus;
  note?: string;
  updatedBy?: Types.ObjectId;
  updatedByRole: "student" | "admin" | "system" | "whatsapp_webhook";
  updatedAt: Date;
}

export interface IEnquiry extends Document {
  enquiryId: string;
  studentId: Types.ObjectId;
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
    requiredDeliveryDate: Date;
  };
  selectedServices: ISelectedService[];
  pricing: {
    estimatedTotal: number;
    customQuote?: number;
    finalQuote?: number;
    currency: string;
    quoteNotes?: string;
  };
  files: IUploadedFile[];
  deliveredFiles: IUploadedFile[];
  status: EnquiryStatus;
  whatsapp: {
    confirmationSent: boolean;
    confirmationSentAt?: Date;
    deliveryMode: "cloud_api" | "click_to_chat_fallback" | "not_sent";
    messageId?: string;
    fallbackLink?: string;
    linkOpenedAt?: Date;
    linkOpenedCount: number;
    confirmedAt?: Date;
    confirmedByPhone?: string;
    webhookMessageId?: string;
    adminNotifiedAt?: Date;
    adminMessageId?: string;
    adminFallbackLink?: string;
    lastError?: string;
  };
  consentAccepted: boolean;
  consentAcceptedAt: Date;
  adminNotes?: string;
  adminResponses: IAdminResponse[];
  contactedAt?: Date;
  statusHistory: IStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const uploadedFileSchema = new Schema<IUploadedFile>(
  {
    fileId: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    category: { type: String, enum: FILE_CATEGORIES, required: true },
    storageProvider: { type: String, enum: ["local", "supabase", "cloudinary"], required: true },
    storageKey: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false }
);

const enquirySchema = new Schema<IEnquiry>(
  {
    enquiryId: { type: String, required: true, unique: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    personalInfo: {
      studentName: { type: String, required: true, trim: true },
      whatsappNumber: { type: String, required: true, trim: true, index: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      collegeName: { type: String, required: true, trim: true },
      department: { type: String, required: true, trim: true },
      semester: { type: String, required: true, trim: true },
      university: { type: String, required: true, trim: true },
    },
    projectInfo: {
      projectTitle: { type: String, required: true, trim: true },
      projectDescription: { type: String, required: true, trim: true },
      projectObjectives: { type: String, required: true, trim: true },
      technologiesUsed: { type: String, required: true, trim: true },
      teamMemberNames: { type: String, trim: true },
      specialInstructions: { type: String, trim: true },
      requiredDeliveryDate: { type: Date, required: true },
    },
    selectedServices: [
      {
        serviceId: { type: Schema.Types.ObjectId, ref: "Service", required: true },
        slug: { type: String, required: true },
        name: { type: String, required: true },
        startingPrice: { type: Number, required: true },
        isCustomPrice: { type: Boolean, default: false },
        priceLabel: { type: String },
      },
    ],
    pricing: {
      estimatedTotal: { type: Number, required: true, min: 0 },
      customQuote: { type: Number, min: 0 },
      finalQuote: { type: Number, min: 0 },
      currency: { type: String, default: "INR" },
      quoteNotes: { type: String, trim: true },
    },
    files: [uploadedFileSchema],
    deliveredFiles: [uploadedFileSchema],
    status: {
      type: String,
      enum: ENQUIRY_STATUSES,
      default: "Awaiting WhatsApp Confirmation",
      index: true,
    },
    whatsapp: {
      confirmationSent: { type: Boolean, default: false },
      confirmationSentAt: { type: Date },
      deliveryMode: {
        type: String,
        enum: ["cloud_api", "click_to_chat_fallback", "not_sent"],
        default: "not_sent",
      },
      messageId: { type: String },
      fallbackLink: { type: String },
      linkOpenedAt: { type: Date },
      linkOpenedCount: { type: Number, default: 0 },
      confirmedAt: { type: Date },
      confirmedByPhone: { type: String },
      webhookMessageId: { type: String },
      adminNotifiedAt: { type: Date },
      adminMessageId: { type: String },
      adminFallbackLink: { type: String },
      lastError: { type: String },
    },
    consentAccepted: { type: Boolean, required: true, default: false },
    consentAcceptedAt: { type: Date, required: true },
    adminNotes: { type: String, trim: true },
    adminResponses: [
      {
        message: { type: String, required: true, trim: true },
        createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        createdByName: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    contactedAt: { type: Date },
    statusHistory: [
      {
        status: { type: String, enum: ENQUIRY_STATUSES, required: true },
        note: { type: String },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
        updatedByRole: {
          type: String,
          enum: ["student", "admin", "system", "whatsapp_webhook"],
          required: true,
        },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

enquirySchema.index({ "personalInfo.studentName": "text", "projectInfo.projectTitle": "text" });
enquirySchema.index({ studentId: 1, createdAt: -1 });
enquirySchema.index({ status: 1, createdAt: -1 });
enquirySchema.index({ createdAt: -1 });

export const Enquiry = mongoose.model<IEnquiry>("Enquiry", enquirySchema);
