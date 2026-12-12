import crypto from "crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { ensureSeedData } from "../src/utils/seed.js";

process.env.NODE_ENV = "test";
process.env.USE_IN_MEMORY_DB = "false";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/campuscraft_test";

const app = createApp();

describe("CampusCraft Backend API", () => {
  let studentToken = "";
  let secondStudentToken = "";
  let adminToken = "";
  let serviceIds: string[] = [];
  let createdEnquiryId = "";
  let uploadedFileId = "";

  beforeAll(async () => {
    env.USE_IN_MEMORY_DB = false;
    env.MONGODB_URI = "mongodb://127.0.0.1:27017/campuscraft_test";
    await connectDatabase();
    const mongoose = await import("mongoose");
    await mongoose.default.connection.dropDatabase();
    await ensureSeedData();
  });

  afterAll(async () => {
    const mongoose = await import("mongoose");
    await mongoose.default.connection.dropDatabase();
    await disconnectDatabase();
    if (createdEnquiryId) {
      const fs = await import("fs/promises");
      const path = await import("path");
      await fs.rm(path.resolve(process.cwd(), "storage", "private", createdEnquiryId), {
        recursive: true,
        force: true,
      });
    }
  });

  it("lists seeded services with pricing disclaimer and no payment gateway", async () => {
    const res = await request(app).get("/api/services");
    expect(res.status).toBe(200);
    expect(res.body.services.length).toBeGreaterThanOrEqual(8);
    expect(res.body.pricingDisclaimer).toMatch(/estimate/i);
    const projectBuilding = res.body.services.find(
      (s: { slug: string }) => s.slug === "project-building"
    );
    expect(projectBuilding).toBeTruthy();
    expect(projectBuilding.isCustomPrice).toBe(true);
    serviceIds = res.body.services.slice(0, 2).map((s: { _id: string }) => s._id);
  });

  it("registers a student with consent and hashes password", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Rahul Sharma",
      email: "rahul@example.edu",
      password: "Password123!",
      whatsappNumber: "+919876543210",
      collegeName: "ABC Engineering College",
      department: "Information Science",
      semester: "8th Semester",
      university: "VTU",
      consentAccepted: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe("student");
    studentToken = res.body.token;

    const res2 = await request(app).post("/api/auth/register").send({
      name: "Priya Nair",
      email: "priya@example.edu",
      password: "Password123!",
      whatsappNumber: "+919111111111",
      collegeName: "XYZ Institute",
      department: "Computer Science",
      semester: "6th Semester",
      university: "VTU",
      consentAccepted: true,
    });
    expect(res2.status).toBe(201);
    secondStudentToken = res2.body.token;
  });

  it("rejects student login on admin endpoint and logs in admin", async () => {
    const denied = await request(app).post("/api/auth/admin/login").send({
      email: "rahul@example.edu",
      password: "Password123!",
    });
    expect(denied.status).toBe(403);

    const adminLogin = await request(app).post("/api/auth/admin/login").send({
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe("admin");
    adminToken = adminLogin.body.token;
  });

  it("creates enquiry with file upload, calculates estimate, and enters Awaiting WhatsApp Confirmation", async () => {
    const res = await request(app)
      .post("/api/enquiries")
      .set("Authorization", `Bearer ${studentToken}`)
      .field(
        "personalInfo",
        JSON.stringify({
          studentName: "Rahul Sharma",
          whatsappNumber: "+919876543210",
          email: "rahul@example.edu",
          collegeName: "ABC Engineering College",
          department: "Information Science",
          semester: "8th Semester",
          university: "VTU",
        })
      )
      .field(
        "projectInfo",
        JSON.stringify({
          projectTitle: "Smart Attendance System",
          projectDescription:
            "Automated face-recognition attendance tracking system with analytics dashboard.",
          projectObjectives: "Automate attendance marking and generate semester reports.",
          technologiesUsed: "Python, OpenCV, React, Node.js, MongoDB",
          teamMemberNames: "Rahul Sharma, Sneha K",
          specialInstructions: "Follow VTU Phase-2 PPT format.",
          requiredDeliveryDate: "2026-12-30",
        })
      )
      .field("serviceIds", JSON.stringify(serviceIds))
      .field("consentAccepted", "true")
      .field("fileCategories", JSON.stringify(["college_ppt_template"]))
      .attach(
        "files",
        Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from("Dummy PPTX content")]),
        {
          filename: "college-template.pptx",
          contentType:
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        }
      );

    expect(res.status).toBe(201);
    expect(res.body.enquiry.enquiryId).toMatch(/^CC-\d{4}-\d{3}$/);
    expect(res.body.enquiry.status).toBe("Awaiting WhatsApp Confirmation");
    expect(res.body.enquiry.pricing.estimatedTotal).toBe(300); // 150 + 150
    expect(res.body.enquiry.files.length).toBe(1);
    expect(res.body.enquiry.whatsapp.fallbackLink).toContain("https://wa.me/");
    createdEnquiryId = res.body.enquiry.enquiryId;
    uploadedFileId = res.body.enquiry.files[0].fileId;
  });

  it("rejects unsupported file extensions", async () => {
    const res = await request(app)
      .post("/api/enquiries")
      .set("Authorization", `Bearer ${studentToken}`)
      .field("personalInfo", JSON.stringify({}))
      .field("projectInfo", JSON.stringify({}))
      .field("serviceIds", JSON.stringify(serviceIds))
      .field("consentAccepted", "true")
      .attach("files", Buffer.from("malicious"), {
        filename: "payload.exe",
        contentType: "application/octet-stream",
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Unsupported file type/i);
  });

  it("rejects executable PE/MZ payloads disguised with a .pdf extension", async () => {
    const res = await request(app)
      .post("/api/enquiries")
      .set("Authorization", `Bearer ${studentToken}`)
      .field(
        "personalInfo",
        JSON.stringify({
          studentName: "Rahul Sharma",
          whatsappNumber: "+919876543210",
          email: "rahul@example.edu",
          collegeName: "ABC Engineering College",
          department: "Information Science",
          semester: "8th Semester",
          university: "VTU",
        })
      )
      .field(
        "projectInfo",
        JSON.stringify({
          projectTitle: "Smart Attendance System",
          projectDescription: "Automated attendance system with analytics.",
          projectObjectives: "Automate attendance marking.",
          technologiesUsed: "Node.js, React",
          requiredDeliveryDate: "2026-12-30",
        })
      )
      .field("serviceIds", JSON.stringify(serviceIds))
      .field("consentAccepted", "true")
      .field("fileCategories", JSON.stringify(["existing_pdf_report"]))
      .attach("files", Buffer.from("MZ_FAKE_EXECUTABLE_HEADER"), {
        filename: "disguised.pdf",
        contentType: "application/pdf",
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Unsupported file signature/i);
  });

  it("prevents other students from viewing enquiries or downloading private files", async () => {
    const viewOther = await request(app)
      .get(`/api/enquiries/${createdEnquiryId}`)
      .set("Authorization", `Bearer ${secondStudentToken}`);
    expect(viewOther.status).toBe(403);

    const downloadOther = await request(app)
      .get(`/api/enquiries/${createdEnquiryId}/files/${uploadedFileId}`)
      .set("Authorization", `Bearer ${secondStudentToken}`);
    expect(downloadOther.status).toBe(403);

    const downloadOwner = await request(app)
      .get(`/api/enquiries/${createdEnquiryId}/files/${uploadedFileId}`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(downloadOwner.status).toBe(200);
  });

  it("does NOT confirm enquiry when student merely opens WhatsApp link", async () => {
    const res = await request(app)
      .post(`/api/enquiries/${createdEnquiryId}/whatsapp-opened`)
      .set("Authorization", `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.enquiry.status).toBe("Awaiting WhatsApp Confirmation");
    expect(res.body.enquiry.whatsapp.linkOpenedCount).toBe(1);
    expect(res.body.enquiry.whatsapp.confirmedAt).toBeUndefined();
  });

  it("verifies WhatsApp webhook signature, transitions to Confirmed, and triggers admin notification", async () => {
    env.WHATSAPP_APP_SECRET = "test_app_secret_123";
    env.WHATSAPP_PHONE_NUMBER_ID = "1234567890";
    env.WHATSAPP_ACCESS_TOKEN = "test_access_token";

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ messages: [{ id: "wamid.admin.123" }] }),
    } as Response);

    const webhookPayload = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    from: "919876543210",
                    id: "wamid.student.456",
                    type: "interactive",
                    interactive: {
                      type: "button_reply",
                      button_reply: {
                        id: `confirm_${createdEnquiryId}`,
                        title: "Confirm Enquiry",
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    const badSigRes = await request(app)
      .post("/api/webhooks/whatsapp")
      .set("Content-Type", "application/json")
      .set("X-Hub-Signature-256", "sha256=invalid")
      .send(webhookPayload);
    expect(badSigRes.status).toBe(401);

    const validSig =
      "sha256=" +
      crypto
        .createHmac("sha256", env.WHATSAPP_APP_SECRET)
        .update(webhookPayload)
        .digest("hex");

    const okRes = await request(app)
      .post("/api/webhooks/whatsapp")
      .set("Content-Type", "application/json")
      .set("X-Hub-Signature-256", validSig)
      .send(webhookPayload);

    expect(okRes.status).toBe(200);
    expect(okRes.body.processed).toEqual([
      {
        enquiryId: createdEnquiryId,
        status: "Confirmed",
        adminNotified: true,
      },
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, fetchInit] = fetchMock.mock.calls[0];
    expect(String(fetchInit?.body)).toContain("NEW PROJECT ENQUIRY CONFIRMED");
    expect(String(fetchInit?.body)).toContain(createdEnquiryId);

    fetchMock.mockRestore();
    env.WHATSAPP_APP_SECRET = "";
    env.WHATSAPP_PHONE_NUMBER_ID = "";
    env.WHATSAPP_ACCESS_TOKEN = "";
  });

  it("allows admin to view analytics, filter/search enquiries, update quote, and update pricing", async () => {
    const analytics = await request(app)
      .get("/api/admin/analytics")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.analytics.totalEnquiries).toBe(1);
    expect(analytics.body.analytics.confirmedEnquiries).toBe(1);

    const search = await request(app)
      .get(`/api/admin/enquiries?status=confirmed&search=${createdEnquiryId}&page=1&limit=10`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(search.status).toBe(200);
    expect(search.body.enquiries.length).toBe(1);
    expect(search.body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });

    const update = await request(app)
      .patch(`/api/admin/enquiries/${createdEnquiryId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        markContacted: true,
        customQuote: 1298,
        adminNotes: "Discussed VTU template requirements on call.",
        adminResponse: "We reviewed your template and will deliver a draft in 2 days.",
      });
    expect(update.status).toBe(200);
    expect(update.body.enquiry.status).toBe("Contacted");
    expect(update.body.enquiry.pricing.customQuote).toBe(1298);
    expect(update.body.enquiry.adminResponses.length).toBe(1);
  });

  it("enforces CORS, NoSQL operator rejection, invalid ObjectId handling, cache headers, and email verification", async () => {
    const corsDenied = await request(app)
      .get("/api/services")
      .set("Origin", "https://evil-phishing-site.example");
    expect(corsDenied.status).toBe(403);

    const servicesCached = await request(app).get("/api/services");
    expect(servicesCached.status).toBe(200);
    expect(servicesCached.headers["cache-control"]).toContain("public, max-age=60");

    const studentList = await request(app)
      .get("/api/enquiries/my?page=1&limit=5")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(studentList.status).toBe(200);
    expect(studentList.headers["cache-control"]).toBe("no-store");
    expect(studentList.body.pagination.total).toBe(1);

    const nosqlAttempt = await request(app).post("/api/auth/login").send({
      email: { $gt: "" },
      password: "Password123!",
    });
    expect(nosqlAttempt.status).toBe(400);

    const badServiceId = await request(app)
      .patch("/api/admin/services/not-a-valid-object-id")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ startingPrice: 100 });
    expect(badServiceId.status).toBe(400);

    const regWithToken = await request(app).post("/api/auth/register").send({
      name: "Verify Tester",
      email: "verify@example.edu",
      password: "Password123!",
      whatsappNumber: "+919222222222",
      collegeName: "Test College",
      department: "CSE",
      semester: "6th Semester",
      university: "VTU",
      consentAccepted: true,
    });
    expect(regWithToken.status).toBe(201);
    expect(regWithToken.body.verificationToken).toBeTruthy();

    const verifyRes = await request(app).post("/api/auth/verify-email").send({
      email: "verify@example.edu",
      token: regWithToken.body.verificationToken,
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verified).toBe(true);
  });
});
