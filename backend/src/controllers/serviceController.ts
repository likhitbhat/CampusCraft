import { Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { env } from "../config/env.js";
import { Service } from "../models/Service.js";
import { isCloudApiConfigured } from "../services/whatsappService.js";

export const serviceBodySchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug can contain lowercase letters, numbers, and hyphens")
    .optional(),
  name: z.string().trim().min(2).max(120),
  category: z.enum(["presentation", "report", "planning", "diagram", "package", "development"]),
  description: z.string().trim().min(10).max(500),
  startingPrice: z.coerce.number().min(0),
  isCustomPrice: z.boolean().default(false),
  priceLabel: z.string().trim().max(80).optional(),
  deliveryDays: z.string().trim().min(1).max(60),
  features: z.array(z.string().trim().min(1)).default([]),
  isPackage: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().default(100),
});

export async function listPublicServices(_req: Request, res: Response): Promise<void> {
  const services = await Service.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
  res.json({
    services,
    currency: "INR",
    pricingDisclaimer:
      "Displayed amounts are starting estimates only. Final pricing is confirmed personally after reviewing your project requirements, templates, and timeline. No online payment is collected on this platform.",
    whatsapp: {
      businessNumber: env.WHATSAPP_BUSINESS_NUMBER,
      cloudApiEnabled: isCloudApiConfigured(),
    },
  });
}

export async function listAdminServices(_req: Request, res: Response): Promise<void> {
  const services = await Service.find().sort({ sortOrder: 1, name: 1 });
  res.json({ services });
}

export async function createService(req: Request, res: Response): Promise<void> {
  const data = req.body as z.infer<typeof serviceBodySchema>;
  const slug =
    data.slug ||
    data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const existing = await Service.findOne({ slug });
  if (existing) {
    res.status(409).json({ error: "A service with this slug already exists." });
    return;
  }

  const service = await Service.create({ ...data, slug });
  res.status(201).json({ service });
}

export async function updateService(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(String(id))) {
    res.status(400).json({ error: "Invalid service ID." });
    return;
  }
  const partialSchema = serviceBodySchema.partial();
  const parsed = partialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid service update data", details: parsed.error.issues });
    return;
  }

  const service = await Service.findByIdAndUpdate(id, parsed.data, {
    returnDocument: "after",
  });
  if (!service) {
    res.status(404).json({ error: "Service not found." });
    return;
  }
  res.json({ service });
}

export async function deleteService(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(String(id))) {
    res.status(400).json({ error: "Invalid service ID." });
    return;
  }
  const service = await Service.findByIdAndDelete(id);
  if (!service) {
    res.status(404).json({ error: "Service not found." });
    return;
  }
  res.json({ deleted: true });
}
