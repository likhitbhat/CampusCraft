import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { FileCategory, IUploadedFile } from "../models/Enquiry.js";

const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), "storage", "private");

function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 120) || "file";
}

function getSupabaseClient() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase Storage credentials are not configured.");
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
}

function configureCloudinary() {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new Error("Cloudinary credentials are not configured.");
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export async function uploadPrivateFile(params: {
  enquiryId: string;
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  size: number;
  category: FileCategory;
  notes?: string;
}): Promise<IUploadedFile> {
  const fileId = crypto.randomUUID();
  const safeName = sanitizeFilename(params.originalName);
  const storageKey = `${params.enquiryId}/${fileId}-${safeName}`;
  const provider = env.STORAGE_PROVIDER;

  if (provider === "supabase") {
    const supabase = getSupabaseClient();
    const { error } = await supabase.storage
      .from(env.SUPABASE_BUCKET)
      .upload(storageKey, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });
    if (error) {
      throw new Error(`Supabase upload failed: ${error.message}`);
    }
  } else if (provider === "cloudinary") {
    configureCloudinary();
    const publicId = `${env.CLOUDINARY_FOLDER}/${params.enquiryId}/${fileId}-${safeName}`;
    await new Promise<void>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: "raw",
          type: "authenticated",
        },
        (error) => {
          if (error) reject(error);
          else resolve();
        }
      );
      stream.end(params.buffer);
    });
    return {
      fileId,
      originalName: params.originalName,
      mimeType: params.mimeType,
      size: params.size,
      category: params.category,
      storageProvider: "cloudinary",
      storageKey: publicId,
      uploadedAt: new Date(),
      notes: params.notes,
    };
  } else {
    const targetPath = path.resolve(LOCAL_STORAGE_ROOT, storageKey);
    if (!targetPath.startsWith(LOCAL_STORAGE_ROOT)) {
      throw new Error("Invalid storage path.");
    }
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, params.buffer);
  }

  return {
    fileId,
    originalName: params.originalName,
    mimeType: params.mimeType,
    size: params.size,
    category: params.category,
    storageProvider: provider,
    storageKey,
    uploadedAt: new Date(),
    notes: params.notes,
  };
}

export async function readPrivateFileBuffer(file: IUploadedFile): Promise<Buffer> {
  if (file.storageProvider === "supabase") {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.storage
      .from(env.SUPABASE_BUCKET)
      .download(file.storageKey);
    if (error || !data) {
      throw new Error(`Supabase download failed: ${error?.message ?? "No data"}`);
    }
    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  if (file.storageProvider === "cloudinary") {
    configureCloudinary();
    const signedUrl = cloudinary.url(file.storageKey, {
      resource_type: "raw",
      type: "authenticated",
      sign_url: true,
    });
    const res = await fetch(signedUrl);
    if (!res.ok) {
      throw new Error(`Cloudinary download failed with status ${res.status}`);
    }
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  const targetPath = path.resolve(LOCAL_STORAGE_ROOT, file.storageKey);
  if (!targetPath.startsWith(LOCAL_STORAGE_ROOT)) {
    throw new Error("Invalid file path.");
  }
  return fs.readFile(targetPath);
}
