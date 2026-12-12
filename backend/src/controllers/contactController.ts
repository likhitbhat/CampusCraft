import { Request, Response } from "express";
import { z } from "zod";
import { ContactMessage } from "../models/ContactMessage.js";

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  whatsappNumber: z.string().trim().min(8).max(30),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(2000),
});

export async function submitContactMessage(req: Request, res: Response): Promise<void> {
  const data = req.body as z.infer<typeof contactSchema>;
  const saved = await ContactMessage.create(data);
  res.status(201).json({
    id: saved._id,
    message: "Thank you for contacting CampusCraft. Our team will reach out to you shortly.",
  });
}
