import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatServicePrice(service: {
  startingPrice: number;
  isCustomPrice?: boolean;
  priceLabel?: string;
}): string {
  if (service.isCustomPrice) {
    return service.priceLabel || "Price based on project";
  }
  return formatInr(service.startingPrice);
}

export function formatEstimateWithCustom(
  services: Array<{ isCustomPrice?: boolean }>,
  estimatedTotal: number
): string {
  const hasCustom = services.some((s) => s.isCustomPrice);
  if (hasCustom && estimatedTotal === 0) {
    return "Based on project";
  }
  if (hasCustom) {
    return `${formatInr(estimatedTotal)} + Custom Quote`;
  }
  return formatInr(estimatedTotal);
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
