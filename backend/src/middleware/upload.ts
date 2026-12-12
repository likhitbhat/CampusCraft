import multer from "multer";
import path from "path";
import { env } from "../config/env.js";

const ALLOWED_EXTENSIONS = new Set([
  ".ppt",
  ".pptx",
  ".pdf",
  ".doc",
  ".docx",
  ".zip",
  ".rar",
  ".tex",
  ".txt",
  ".md",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".svg",
  ".drawio",
]);

const ALLOWED_MIMES = new Set([
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/zip",
  "application/x-zip-compressed",
  "application/x-rar-compressed",
  "application/vnd.rar",
  "application/x-tex",
  "text/plain",
  "text/markdown",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "application/octet-stream",
]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files: env.MAX_FILES_PER_ENQUIRY,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new Error(
          `Unsupported file type (${ext}). Allowed: PPT/PPTX, PDF, DOC/DOCX, ZIP/RAR, TEX, TXT, PNG/JPG/WEBP/SVG.`
        )
      );
      return;
    }

    if (file.mimetype && !ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error(`Unsupported MIME type (${file.mimetype}) for ${file.originalname}.`));
      return;
    }

    cb(null, true);
  },
});

function startsWithBytes(buf: Buffer, bytes: number[]): boolean {
  if (buf.length < bytes.length) return false;
  return bytes.every((b, idx) => buf[idx] === b);
}

/**
 * Verifies file magic bytes to prevent executable payloads renamed with document extensions.
 */
export function validateUploadedFileBuffers(files: Express.Multer.File[]): void {
  for (const file of files) {
    const buf = file.buffer;
    if (!buf || buf.length === 0) {
      throw new Error(`Uploaded file "${file.originalname}" is empty.`);
    }

    // Reject Windows PE (MZ), ELF binaries, Mach-O, and shebang scripts unconditionally
    if (
      startsWithBytes(buf, [0x4d, 0x5a]) ||
      startsWithBytes(buf, [0x7f, 0x45, 0x4c, 0x46]) ||
      startsWithBytes(buf, [0x23, 0x21])
    ) {
      throw new Error(
        `Unsupported file signature detected in "${file.originalname}". Executable content is not permitted.`
      );
    }

    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === ".pdf" && !buf.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
      throw new Error(`Unsupported file content for PDF "${file.originalname}".`);
    }
    if (ext === ".png" && !startsWithBytes(buf, [0x89, 0x50, 0x4e, 0x47])) {
      throw new Error(`Unsupported file content for PNG "${file.originalname}".`);
    }
    if ((ext === ".jpg" || ext === ".jpeg") && !startsWithBytes(buf, [0xff, 0xd8, 0xff])) {
      throw new Error(`Unsupported file content for JPEG "${file.originalname}".`);
    }
    if (
      (ext === ".zip" || ext === ".docx" || ext === ".pptx") &&
      !(
        startsWithBytes(buf, [0x50, 0x4b, 0x03, 0x04]) ||
        startsWithBytes(buf, [0x50, 0x4b, 0x05, 0x06])
      )
    ) {
      throw new Error(`Unsupported file content for archive/office file "${file.originalname}".`);
    }
  }
}
