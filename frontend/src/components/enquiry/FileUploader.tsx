import React from "react";
import { CloudArrowUp, FileText, Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/utils";
import { FileCategory } from "@/types";

export const FILE_CATEGORY_OPTIONS: Array<{ value: FileCategory; label: string }> = [
  { value: "college_ppt_template", label: "College PPT template" },
  { value: "latex_zip_template", label: "LaTeX ZIP template" },
  { value: "project_report_template", label: "Project report template" },
  { value: "existing_pdf_report", label: "Existing PDF report" },
  { value: "word_document", label: "Word document (.doc / .docx)" },
  { value: "ppt_file", label: "PPT file (.ppt / .pptx)" },
  { value: "source_code_zip", label: "Project source code ZIP" },
  { value: "reference_document", label: "Reference document" },
  { value: "project_screenshot", label: "Project screenshots" },
  { value: "diagram_image", label: "Diagrams & images" },
];

export interface PendingUploadFile {
  id: string;
  file: File;
  category: FileCategory;
}

export const ALLOWED_EXTENSIONS = [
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
];

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_FILES = 10;

/**
 * Inspects file magic bytes and rejects executables/scripts masquerading under safe extensions.
 */
export async function validateUploadFileSignature(file: File): Promise<string | null> {
  const lower = file.name.toLowerCase();
  if (!ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return `Unsupported file "${file.name}". Allowed: PPT/PPTX, PDF, DOC/DOCX, ZIP/RAR, TEX, TXT, PNG/JPG/WEBP/SVG.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_FILE_BYTES) {
    return `"${file.name}" exceeds the 25 MB per-file limit.`;
  }

  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  // Block Windows PE/MZ (.exe/.dll) or ELF binaries regardless of extension
  if ((head[0] === 0x4d && head[1] === 0x5a) || (head[0] === 0x7f && head[1] === 0x45 && head[2] === 0x4c && head[3] === 0x46)) {
    return `Security check rejected "${file.name}": executable files are not allowed.`;
  }

  if (lower.endsWith(".pdf")) {
    const headerStr = String.fromCharCode(...head.slice(0, 4));
    if (headerStr !== "%PDF") {
      return `"${file.name}" does not have a valid PDF file header.`;
    }
  } else if (lower.endsWith(".png")) {
    if (head[0] !== 0x89 || head[1] !== 0x50 || head[2] !== 0x4e || head[3] !== 0x47) {
      return `"${file.name}" does not have a valid PNG signature.`;
    }
  } else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) {
      return `"${file.name}" does not have a valid JPEG signature.`;
    }
  } else if (lower.endsWith(".zip") || lower.endsWith(".pptx") || lower.endsWith(".docx")) {
    if (head[0] !== 0x50 || head[1] !== 0x4b) {
      return `"${file.name}" does not have a valid ZIP/Office archive header.`;
    }
  } else if (lower.endsWith(".svg")) {
    const svgSnippet = (await file.slice(0, 8192).text()).toLowerCase();
    if (/<script\b|javascript:|on\w+\s*=/i.test(svgSnippet)) {
      return `Security check rejected "${file.name}": active script content in SVG is not allowed.`;
    }
  }

  return null;
}

interface FileUploaderProps {
  files: PendingUploadFile[];
  onChange: (files: PendingUploadFile[]) => void;
  onError: (msg: string | null) => void;
}

export function FileUploader({ files, onChange, onError }: FileUploaderProps) {
  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;

    if (files.length + selected.length > MAX_FILES) {
      onError(`You can upload up to ${MAX_FILES} files per enquiry.`);
      e.target.value = "";
      return;
    }

    const next: PendingUploadFile[] = [...files];
    for (const f of selected) {
      const validationError = await validateUploadFileSignature(f);
      if (validationError) {
        onError(validationError);
        e.target.value = "";
        return;
      }

      const lower = f.name.toLowerCase();
      let defaultCat: FileCategory = "reference_document";
      if (lower.endsWith(".ppt") || lower.endsWith(".pptx")) defaultCat = "college_ppt_template";
      else if (lower.endsWith(".zip") || lower.endsWith(".rar")) defaultCat = "source_code_zip";
      else if (lower.endsWith(".pdf")) defaultCat = "existing_pdf_report";
      else if (lower.endsWith(".doc") || lower.endsWith(".docx"))
        defaultCat = "project_report_template";
      else if (lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg"))
        defaultCat = "project_screenshot";
      else if (lower.endsWith(".svg") || lower.endsWith(".drawio")) defaultCat = "diagram_image";

      next.push({
        id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        category: defaultCat,
      });
    }

    onError(null);
    onChange(next);
    e.target.value = "";
  };

  const updateCategory = (id: string, category: FileCategory) => {
    onChange(files.map((item) => (item.id === id ? { ...item, category } : item)));
  };

  const removeFile = (id: string) => {
    onChange(files.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#1f1b16]/25 bg-[#f7f4ee] px-6 py-8 text-center transition-colors duration-150 hover:border-[#8f6214] hover:bg-[#efe9df]/60">
        <CloudArrowUp size={28} className="text-[#8f6214]" />
        <span className="mt-3 text-sm font-medium text-[#1f1b16]">
          Click to upload templates, reports, source ZIPs, or screenshots
        </span>
        <span className="mt-1 text-xs text-[#7b7266] tabular">
          Up to {MAX_FILES} files, 25 MB max each — PPTX, PDF, DOCX, ZIP, LaTeX, PNG, JPG, SVG
        </span>
        <input
          type="file"
          multiple
          className="hidden"
          onChange={(evt) => void handleSelectFiles(evt)}
          accept={ALLOWED_EXTENSIONS.join(",")}
        />
      </label>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 rounded-xl border border-[#1f1b16]/10 bg-[#ffffff] p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#efe9df] text-[#5e554a]">
                  <FileText size={16} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#1f1b16]">{item.file.name}</p>
                  <p className="text-xs text-[#7b7266] tabular">{formatBytes(item.file.size)}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={item.category}
                  onChange={(e) => updateCategory(item.id, e.target.value as FileCategory)}
                  className="h-8 rounded-lg border border-[#1f1b16]/15 bg-[#fdfbf7] px-2.5 text-xs font-medium text-[#1f1b16] focus:border-[#8f6214] focus:outline-none"
                >
                  {FILE_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeFile(item.id)}
                  aria-label={`Remove ${item.file.name}`}
                >
                  <Trash size={16} className="text-[#b91c1c]" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
