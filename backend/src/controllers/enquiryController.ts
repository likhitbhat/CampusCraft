import mongoose from "mongoose";
import { Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../middleware/auth.js";
import { validateUploadedFileBuffers } from "../middleware/upload.js";
import { generateNextEnquiryId } from "../models/Counter.js";
import { Enquiry, FILE_CATEGORIES, FileCategory, IUploadedFile } from "../models/Enquiry.js";
import { Service } from "../models/Service.js";
import { readPrivateFileBuffer, uploadPrivateFile } from "../services/storageService.js";
import { sendStudentConfirmationRequest } from "../services/whatsappService.js";

const createEnquiryPayloadSchema = z.object({
  personalInfo: z.object({
    studentName: z.string().trim().min(2).max(120),
    whatsappNumber: z
      .string()
      .trim()
      .regex(/^\+\d{8,15}$/, "WhatsApp number must include country code, e.g. +919876543210"),
    email: z.string().trim().email(),
    collegeName: z.string().trim().min(2).max(200),
    department: z.string().trim().min(2).max(120),
    semester: z.string().trim().min(1).max(40),
    university: z.string().trim().min(2).max(200),
  }),
  projectInfo: z.object({
    projectTitle: z.string().trim().min(3).max(250),
    projectDescription: z.string().trim().min(10).max(4000),
    projectObjectives: z.string().trim().min(5).max(2000),
    technologiesUsed: z.string().trim().min(2).max(1000),
    teamMemberNames: z.string().trim().max(500).optional().default(""),
    specialInstructions: z.string().trim().max(2000).optional().default(""),
    requiredDeliveryDate: z.coerce.date(),
  }),
  serviceIds: z.array(z.string().min(1)).min(1, "Select at least one service"),
  consentAccepted: z.literal(true, {
    message: "Privacy and consent confirmation is required.",
  }),
  saveAsDraft: z.boolean().optional().default(false),
});

function parseJsonField<T>(raw: unknown, fallback?: T): T {
  if (typeof raw === "string") {
    return JSON.parse(raw) as T;
  }
  if (raw === undefined && fallback !== undefined) {
    return fallback;
  }
  return raw as T;
}

export async function createEnquiry(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  let rawPayload: unknown;
  try {
    rawPayload = {
      personalInfo: parseJsonField(req.body.personalInfo),
      projectInfo: parseJsonField(req.body.projectInfo),
      serviceIds: parseJsonField(req.body.serviceIds),
      consentAccepted:
        req.body.consentAccepted === true || req.body.consentAccepted === "true",
      saveAsDraft: req.body.saveAsDraft === true || req.body.saveAsDraft === "true",
    };
  } catch {
    res.status(400).json({ error: "Malformed JSON fields in submission payload." });
    return;
  }

  const parsed = createEnquiryPayloadSchema.safeParse(rawPayload);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.issues.map((e) => ({
        path: e.path.join("."),
        message: e.message,
      })),
    });
    return;
  }

  const uploadedFiles = (req.files as Express.Multer.File[]) ?? [];
  validateUploadedFileBuffers(uploadedFiles);

  const data = parsed.data;
  const validServiceIds = data.serviceIds.filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );
  if (validServiceIds.length === 0) {
    res.status(400).json({ error: "No valid service IDs provided." });
    return;
  }

  const services = await Service.find({
    _id: { $in: validServiceIds },
    isActive: true,
  });

  if (services.length === 0) {
    res.status(400).json({ error: "No valid active services selected." });
    return;
  }

  const selectedServices = services.map((s) => ({
    serviceId: s._id,
    slug: s.slug,
    name: s.name,
    startingPrice: s.startingPrice,
    isCustomPrice: s.isCustomPrice,
    priceLabel: s.priceLabel,
  }));

  const estimatedTotal = selectedServices.reduce((sum, s) => sum + s.startingPrice, 0);
  const enquiryId = await generateNextEnquiryId();

  let fileCategories: string[] = [];
  try {
    fileCategories = parseJsonField<string[]>(req.body.fileCategories, []);
  } catch {
    fileCategories = [];
  }

  const storedFiles: IUploadedFile[] = [];
  for (let i = 0; i < uploadedFiles.length; i++) {
    const file = uploadedFiles[i];
    const requestedCategory = fileCategories[i] as FileCategory | undefined;
    const category: FileCategory =
      requestedCategory && FILE_CATEGORIES.includes(requestedCategory)
        ? requestedCategory
        : "reference_document";

    const stored = await uploadPrivateFile({
      enquiryId,
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype || "application/octet-stream",
      size: file.size,
      category,
    });
    storedFiles.push(stored);
  }

  const initialStatus = data.saveAsDraft ? "Draft" : "Awaiting WhatsApp Confirmation";

  const enquiry = await Enquiry.create({
    enquiryId,
    studentId: req.user.userId,
    personalInfo: data.personalInfo,
    projectInfo: data.projectInfo,
    selectedServices,
    pricing: {
      estimatedTotal,
      currency: "INR",
    },
    files: storedFiles,
    deliveredFiles: [],
    status: initialStatus,
    whatsapp: {
      confirmationSent: false,
      deliveryMode: "not_sent",
      linkOpenedCount: 0,
    },
    consentAccepted: true,
    consentAcceptedAt: new Date(),
    statusHistory: [
      {
        status: data.saveAsDraft ? "Draft" : "Submitted",
        note: data.saveAsDraft
          ? "Saved as draft by student"
          : "Enquiry submitted by student",
        updatedBy: req.user.userId,
        updatedByRole: "student",
        updatedAt: new Date(),
      },
    ],
  });

  if (!data.saveAsDraft) {
    const waResult = await sendStudentConfirmationRequest(enquiry);
    enquiry.whatsapp.deliveryMode = waResult.deliveryMode;
    enquiry.whatsapp.confirmationSent = waResult.confirmationSent;
    enquiry.whatsapp.confirmationSentAt = waResult.confirmationSent ? new Date() : undefined;
    enquiry.whatsapp.messageId = waResult.messageId;
    enquiry.whatsapp.fallbackLink = waResult.fallbackLink;
    enquiry.whatsapp.lastError = waResult.error;
    enquiry.statusHistory.push({
      status: "Awaiting WhatsApp Confirmation",
      note:
        waResult.deliveryMode === "cloud_api"
          ? "Automated WhatsApp confirmation request sent via Meta Cloud API"
          : "WhatsApp Cloud API not configured; generated click-to-chat confirmation link (awaiting verified confirmation)",
      updatedByRole: "system",
      updatedAt: new Date(),
    });
    await enquiry.save();
  }

  res.status(201).json({ enquiry });
}

export async function submitDraftEnquiry(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const enquiry = await Enquiry.findOne({
    enquiryId: req.params.enquiryId,
    studentId: req.user.userId,
  });

  if (!enquiry) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }

  if (enquiry.status !== "Draft") {
    res.status(400).json({ error: "Only draft enquiries can be submitted." });
    return;
  }

  enquiry.status = "Awaiting WhatsApp Confirmation";
  enquiry.statusHistory.push({
    status: "Submitted",
    note: "Draft submitted by student",
    updatedBy: enquiry.studentId,
    updatedByRole: "student",
    updatedAt: new Date(),
  });

  const waResult = await sendStudentConfirmationRequest(enquiry);
  enquiry.whatsapp.deliveryMode = waResult.deliveryMode;
  enquiry.whatsapp.confirmationSent = waResult.confirmationSent;
  enquiry.whatsapp.confirmationSentAt = waResult.confirmationSent ? new Date() : undefined;
  enquiry.whatsapp.messageId = waResult.messageId;
  enquiry.whatsapp.fallbackLink = waResult.fallbackLink;
  enquiry.whatsapp.lastError = waResult.error;
  enquiry.statusHistory.push({
    status: "Awaiting WhatsApp Confirmation",
    note: "Awaiting verified WhatsApp confirmation",
    updatedByRole: "system",
    updatedAt: new Date(),
  });

  await enquiry.save();
  res.json({ enquiry });
}

export async function listStudentEnquiries(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = { studentId: req.user.userId };

  const [enquiries, total] = await Promise.all([
    Enquiry.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Enquiry.countDocuments(filter),
  ]);

  res.json({
    enquiries,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

export async function getStudentEnquiryById(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const enquiry = await Enquiry.findOne({ enquiryId: req.params.enquiryId });
  if (!enquiry) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }

  if (enquiry.studentId.toString() !== req.user.userId) {
    res.status(403).json({ error: "Forbidden: you cannot access another student's enquiry." });
    return;
  }

  res.json({ enquiry });
}

export async function trackWhatsappLinkOpened(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const enquiry = await Enquiry.findOne({
    enquiryId: req.params.enquiryId,
    studentId: req.user.userId,
  });

  if (!enquiry) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }

  // IMPORTANT: Opening a WhatsApp link NEVER marks an enquiry as Confirmed!
  enquiry.whatsapp.linkOpenedAt = new Date();
  enquiry.whatsapp.linkOpenedCount = (enquiry.whatsapp.linkOpenedCount || 0) + 1;
  await enquiry.save();

  res.json({
    enquiry,
    notice:
      "WhatsApp link launch recorded. Your enquiry remains in its current status until your WhatsApp confirmation reply is verified by our webhook.",
  });
}

export async function downloadEnquiryFile(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const { enquiryId, fileId } = req.params;
  const enquiry = await Enquiry.findOne({ enquiryId });
  if (!enquiry) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }

  const isOwner = enquiry.studentId.toString() === req.user.userId;
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    res.status(403).json({ error: "Forbidden: private file access denied." });
    return;
  }

  const file =
    enquiry.files.find((f) => f.fileId === fileId) ||
    enquiry.deliveredFiles.find((f) => f.fileId === fileId);

  if (!file) {
    res.status(404).json({ error: "File not found." });
    return;
  }

  const buffer = await readPrivateFileBuffer(file);
  const safeDownloadName = file.originalName.replace(/["\r\n]/g, "_");
  res.setHeader("Content-Type", file.mimeType || "application/octet-stream");
  res.setHeader("Content-Disposition", `attachment; filename="${safeDownloadName}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.send(buffer);
}
