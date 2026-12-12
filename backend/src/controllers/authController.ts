import bcrypt from "bcryptjs";
import crypto from "crypto";
import { Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { AuthenticatedRequest, signAuthToken } from "../middleware/auth.js";
import { User } from "../models/User.js";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^\+\d{8,15}$/, "Include country code, e.g. +919876543210"),
  collegeName: z.string().trim().min(2).max(200),
  department: z.string().trim().min(2).max(120),
  semester: z.string().trim().min(1).max(40),
  university: z.string().trim().min(2).max(200),
  consentAccepted: z.literal(true, {
    message: "You must accept the privacy & data consent policy.",
  }),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export const verifyEmailSchema = z.object({
  email: z.string().trim().email(),
  token: z.string().trim().min(16),
});

function sanitizeUser(user: InstanceType<typeof User>) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    whatsappNumber: user.whatsappNumber,
    collegeName: user.collegeName,
    department: user.department,
    semester: user.semester,
    university: user.university,
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt,
  };
}

export async function registerStudent(req: Request, res: Response): Promise<void> {
  const data = req.body as z.infer<typeof registerSchema>;
  const normalizedEmail = data.email.toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  const rawVerifyToken = crypto.randomBytes(24).toString("hex");
  const verifyTokenHash = crypto.createHash("sha256").update(rawVerifyToken).digest("hex");

  const user = await User.create({
    name: data.name,
    email: normalizedEmail,
    passwordHash,
    role: "student",
    whatsappNumber: data.whatsappNumber,
    collegeName: data.collegeName,
    department: data.department,
    semester: data.semester,
    university: data.university,
    emailVerified: !env.REQUIRE_EMAIL_VERIFICATION,
    emailVerificationTokenHash: verifyTokenHash,
    emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    consentAcceptedAt: new Date(),
  });

  const token = signAuthToken({
    userId: user._id.toString(),
    role: user.role,
    email: user.email,
    name: user.name,
  });

  res.status(201).json({
    token,
    user: sanitizeUser(user),
    ...(env.NODE_ENV === "test" ? { verificationToken: rawVerifyToken } : {}),
  });
}

export async function verifyStudentEmail(req: Request, res: Response): Promise<void> {
  const { email, token } = req.body as z.infer<typeof verifyEmailSchema>;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  const user = await User.findOne({
    email: email.toLowerCase(),
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() },
  }).select("+emailVerificationTokenHash +emailVerificationExpiresAt");

  if (!user) {
    res.status(400).json({ error: "Invalid or expired email verification token." });
    return;
  }

  user.emailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();

  res.json({ verified: true, user: sanitizeUser(user) });
}

export async function loginStudent(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");

  if (!user) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  if (env.REQUIRE_EMAIL_VERIFICATION && user.role === "student" && !user.emailVerified) {
    res.status(403).json({ error: "Please verify your email address before signing in." });
    return;
  }

  const token = signAuthToken({
    userId: user._id.toString(),
    role: user.role,
    email: user.email,
    name: user.name,
  });

  res.json({
    token,
    user: sanitizeUser(user),
  });
}

export async function loginAdmin(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");

  if (!user) {
    res.status(401).json({ error: "Invalid administrator credentials." });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid administrator credentials." });
    return;
  }

  if (user.role !== "admin") {
    res.status(403).json({ error: "Access denied. Administrator account required." });
    return;
  }

  const token = signAuthToken({
    userId: user._id.toString(),
    role: user.role,
    email: user.email,
    name: user.name,
  });

  res.json({
    token,
    user: sanitizeUser(user),
  });
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const user = await User.findById(req.user.userId);
  if (!user) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  res.json({ user: sanitizeUser(user) });
}
