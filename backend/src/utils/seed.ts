import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { Service } from "../models/Service.js";
import { User } from "../models/User.js";

export const DEFAULT_SERVICES = [
  {
    slug: "project-ppt",
    name: "Project PPT",
    category: "presentation" as const,
    description:
      "Clean, academic-ready presentation slides structured around your college template, problem statement, architecture, and results.",
    startingPrice: 150,
    isCustomPrice: false,
    deliveryDays: "2-3 days",
    features: [
      "12-18 structured slides",
      "College template alignment",
      "Architecture & workflow visuals",
      "Editable PPTX + PDF",
    ],
    isPackage: false,
    isActive: true,
    sortOrder: 1,
  },
  {
    slug: "final-year-project-ppt",
    name: "Final-year project PPT",
    category: "presentation" as const,
    description:
      "Comprehensive viva-ready final-year major project presentation covering literature survey, methodology, implementation, testing, and future scope.",
    startingPrice: 150,
    isCustomPrice: false,
    deliveryDays: "2-4 days",
    features: [
      "20-30 viva-ready slides",
      "Custom diagrams & results charts",
      "Speaker notes for defence",
      "College template formatting",
    ],
    isPackage: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    slug: "mini-project-report",
    name: "Mini-project report",
    category: "report" as const,
    description:
      "Well-formatted mini-project report following university guidelines with abstract, chapters, screenshots, and references.",
    startingPrice: 200,
    isCustomPrice: false,
    deliveryDays: "3-4 days",
    features: [
      "25-40 pages formatted document",
      "Word/LaTeX template compliance",
      "Auto table of contents & figures",
      "Editable DOCX + Print-ready PDF",
    ],
    isPackage: false,
    isActive: true,
    sortOrder: 3,
  },
  {
    slug: "major-project-report",
    name: "Major-project report",
    category: "report" as const,
    description:
      "Complete final-year major project thesis/report crafted to strict university margins, citations, UML diagrams, and testing chapters.",
    startingPrice: 400,
    isCustomPrice: false,
    deliveryDays: "4-6 days",
    features: [
      "50-80+ pages complete chapters",
      "IEEE/APA bibliography formatting",
      "UML & architecture integration",
      "LaTeX or Word template support",
    ],
    isPackage: false,
    isActive: true,
    sortOrder: 4,
  },
  {
    slug: "internship-report",
    name: "Internship report",
    category: "report" as const,
    description:
      "Professional industrial training and internship report detailing company profile, weekly log, tasks performed, and learnings.",
    startingPrice: 200,
    isCustomPrice: false,
    deliveryDays: "2-4 days",
    features: [
      "Company & role overview",
      "Weekly/module activity breakdown",
      "College format compliance",
      "Certificate & appendix layout",
    ],
    isPackage: false,
    isActive: true,
    sortOrder: 5,
  },
  {
    slug: "abstract-preparation",
    name: "Abstract preparation",
    category: "planning" as const,
    description:
      "Concise, impactful technical abstract summarizing problem statement, methodology, tools, and expected outcomes for faculty approval.",
    startingPrice: 50,
    isCustomPrice: false,
    deliveryDays: "24 hours",
    features: [
      "250-400 words precision summary",
      "Keywords & problem framing",
      "Approval-ready formatting",
    ],
    isPackage: false,
    isActive: true,
    sortOrder: 6,
  },
  {
    slug: "project-synopsis",
    name: "Project synopsis",
    category: "planning" as const,
    description:
      "Structured project synopsis proposal including objectives, literature context, system architecture, hardware/software specs, and timeline.",
    startingPrice: 50,
    isCustomPrice: false,
    deliveryDays: "1-2 days",
    features: [
      "Objectives & scope definition",
      "System requirements & stack",
      "Proposed methodology & Gantt chart",
    ],
    isPackage: false,
    isActive: true,
    sortOrder: 7,
  },
  {
    slug: "project-building",
    name: "Project Building",
    category: "development" as const,
    description:
      "End-to-end software or hardware/ML college project implementation built to your requirements, with source code, setup guide, and demo walkthrough.",
    startingPrice: 0,
    isCustomPrice: true,
    priceLabel: "Price based on project",
    deliveryDays: "Based on scope",
    features: [
      "Custom full-stack / AI-ML / IoT build",
      "Clean commented source code",
      "Local setup & viva walkthrough",
      "Custom quotation after scope review",
    ],
    isPackage: false,
    isActive: true,
    sortOrder: 8,
  },
];

const REMOVED_DEFAULT_SLUGS = [
  "report-formatting",
  "uml-architecture-diagrams",
  "ppt-report-package",
];

export async function ensureSeedData(options?: { syncServices?: boolean }): Promise<void> {
  if (options?.syncServices) {
    await Service.deleteMany({ slug: { $in: REMOVED_DEFAULT_SLUGS } });
  }

  for (const svc of DEFAULT_SERVICES) {
    if (options?.syncServices) {
      await Service.findOneAndUpdate(
        { slug: svc.slug },
        { $set: svc },
        { upsert: true, returnDocument: "after" }
      );
    } else {
      await Service.findOneAndUpdate(
        { slug: svc.slug },
        { $setOnInsert: svc },
        { upsert: true, returnDocument: "after" }
      );
    }
  }

  const existingAdmin = await User.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
    await User.create({
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL.toLowerCase(),
      passwordHash,
      role: "admin",
      whatsappNumber: env.ADMIN_WHATSAPP_NUMBER,
      consentAcceptedAt: new Date(),
    });
    console.log(`[Seed] Created default admin account: ${env.ADMIN_EMAIL}`);
  }

  if (env.NODE_ENV !== "production") {
    const sampleStudentEmail = "student@campuscraft.in";
    const existingStudent = await User.findOne({ email: sampleStudentEmail });
    if (!existingStudent) {
      const studentHash = await bcrypt.hash("Student@123!", 12);
      await User.create({
        name: "Rahul Sharma",
        email: sampleStudentEmail,
        passwordHash: studentHash,
        role: "student",
        whatsappNumber: "+919113872294",
        collegeName: "ABC Engineering College",
        department: "Computer Science & Engineering",
        semester: "8th Semester",
        university: "VTU",
        consentAcceptedAt: new Date(),
      });
      console.log(`[Seed] Created sample student account: ${sampleStudentEmail}`);
    }
  }
}
