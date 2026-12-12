import { Types } from "mongoose";
import { Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../middleware/auth.js";
import { validateUploadedFileBuffers } from "../middleware/upload.js";
import { ENQUIRY_STATUSES, Enquiry } from "../models/Enquiry.js";
import { uploadPrivateFile } from "../services/storageService.js";
import { buildClickToChatLink } from "../services/whatsappService.js";

const updateAdminEnquirySchema = z.object({
  status: z.enum(ENQUIRY_STATUSES).optional(),
  adminNotes: z.string().max(4000).optional(),
  customQuote: z.coerce.number().min(0).nullable().optional(),
  finalQuote: z.coerce.number().min(0).nullable().optional(),
  quoteNotes: z.string().max(1000).optional(),
  adminResponse: z.string().trim().min(1).max(2000).optional(),
  markContacted: z.boolean().optional(),
  statusNote: z.string().max(500).optional(),
});

export async function getAdminAnalytics(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const all = await Enquiry.find(
    {},
    "status pricing.estimatedTotal pricing.customQuote pricing.finalQuote"
  );

  let totalEnquiries = 0;
  let newEnquiries = 0;
  let confirmedEnquiries = 0;
  let pendingConfirmations = 0;
  let contactedStudents = 0;
  let activeProjects = 0;
  let completedProjects = 0;
  let estimatedBusinessValue = 0;

  for (const item of all) {
    totalEnquiries++;
    if (item.status === "Submitted" || item.status === "Awaiting WhatsApp Confirmation") {
      newEnquiries++;
    }
    if (item.status === "Awaiting WhatsApp Confirmation") {
      pendingConfirmations++;
    }
    if (item.status === "Confirmed") {
      confirmedEnquiries++;
    }
    if (item.status === "Contacted") {
      contactedStudents++;
    }
    if (item.status === "Under Review" || item.status === "Work in Progress") {
      activeProjects++;
    }
    if (item.status === "Completed") {
      completedProjects++;
    }
    if (item.status !== "Cancelled" && item.status !== "Draft") {
      estimatedBusinessValue +=
        item.pricing.finalQuote ?? item.pricing.customQuote ?? item.pricing.estimatedTotal ?? 0;
    }
  }

  res.json({
    analytics: {
      totalEnquiries,
      newEnquiries,
      confirmedEnquiries,
      pendingConfirmations,
      contactedStudents,
      activeProjects,
      completedProjects,
      estimatedBusinessValue,
    },
  });
}

export async function listAdminEnquiries(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const statusFilter = typeof req.query.status === "string" ? req.query.status.trim() : "";
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

  const query: Record<string, unknown> = {};

  if (statusFilter && statusFilter !== "all") {
    const filterMap: Record<string, string[]> = {
      pending: ["Submitted", "Awaiting WhatsApp Confirmation"],
      confirmed: ["Confirmed"],
      contacted: ["Contacted"],
      in_progress: ["Under Review", "Work in Progress"],
      completed: ["Completed"],
    };
    const mapped = filterMap[statusFilter.toLowerCase()];
    query.status = mapped ? { $in: mapped } : statusFilter;
  }

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [
      { enquiryId: regex },
      { "personalInfo.studentName": regex },
      { "personalInfo.whatsappNumber": regex },
      { "projectInfo.projectTitle": regex },
    ];
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

  const [enquiries, total] = await Promise.all([
    Enquiry.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Enquiry.countDocuments(query),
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

export async function getAdminEnquiryById(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const enquiry = await Enquiry.findOne({ enquiryId: req.params.enquiryId });
  if (!enquiry) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }

  const whatsappContactLink = buildClickToChatLink(
    enquiry.personalInfo.whatsappNumber,
    `Hi ${enquiry.personalInfo.studentName}, this is CampusCraft regarding your enquiry ${enquiry.enquiryId} (${enquiry.projectInfo.projectTitle}).`
  );

  res.json({ enquiry, whatsappContactLink });
}

export async function updateAdminEnquiry(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const parsed = updateAdminEnquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
    return;
  }

  const enquiry = await Enquiry.findOne({ enquiryId: req.params.enquiryId });
  if (!enquiry) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }

  const data = parsed.data;

  if (data.adminNotes !== undefined) {
    enquiry.adminNotes = data.adminNotes;
  }

  if (data.customQuote !== undefined) {
    enquiry.pricing.customQuote = data.customQuote === null ? undefined : data.customQuote;
  }

  if (data.finalQuote !== undefined) {
    enquiry.pricing.finalQuote = data.finalQuote === null ? undefined : data.finalQuote;
  }

  if (data.quoteNotes !== undefined) {
    enquiry.pricing.quoteNotes = data.quoteNotes;
  }

  if (data.adminResponse) {
    enquiry.adminResponses.push({
      message: data.adminResponse,
      createdBy: new Types.ObjectId(req.user.userId),
      createdByName: req.user.name,
      createdAt: new Date(),
    });
  }

  if (data.markContacted) {
    enquiry.contactedAt = new Date();
    if (!data.status && enquiry.status === "Confirmed") {
      enquiry.status = "Contacted";
      enquiry.statusHistory.push({
        status: "Contacted",
        note: data.statusNote || "Administrator contacted student via WhatsApp/phone",
        updatedByRole: "admin",
        updatedAt: new Date(),
      });
    }
  }

  if (data.status && data.status !== enquiry.status) {
    enquiry.status = data.status;
    if (data.status === "Contacted" && !enquiry.contactedAt) {
      enquiry.contactedAt = new Date();
    }
    enquiry.statusHistory.push({
      status: data.status,
      note: data.statusNote || `Status updated to ${data.status} by administrator`,
      updatedByRole: "admin",
      updatedAt: new Date(),
    });
  }

  await enquiry.save();
  res.json({ enquiry });
}

export async function uploadDeliveredFiles(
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

  const uploaded = (req.files as Express.Multer.File[]) ?? [];
  if (uploaded.length === 0) {
    res.status(400).json({ error: "Please attach at least one deliverable file." });
    return;
  }
  validateUploadedFileBuffers(uploaded);

  const notes = typeof req.body.notes === "string" ? req.body.notes.trim() : undefined;

  for (const file of uploaded) {
    const stored = await uploadPrivateFile({
      enquiryId: enquiry.enquiryId,
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype || "application/octet-stream",
      size: file.size,
      category: "delivered_file",
      notes,
    });
    enquiry.deliveredFiles.push(stored);
  }

  await enquiry.save();
  res.json({ enquiry });
}
