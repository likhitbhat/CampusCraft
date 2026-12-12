import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("campuscraft_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getApiErrorMessage(err: unknown, fallback = "Something went wrong."): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { error?: string; details?: Array<{ path?: string; message?: string }> }
      | undefined;
    if (data?.details && data.details.length > 0) {
      return `${data.error || "Validation error"}: ${data.details
        .map((d) => (d.path ? `${d.path}: ${d.message}` : d.message))
        .join(", ")}`;
    }
    if (data?.error) return data.error;
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export async function downloadPrivateFile(
  enquiryId: string,
  fileId: string,
  filename: string
): Promise<void> {
  const response = await api.get(`/enquiries/${enquiryId}/files/${fileId}`, {
    responseType: "blob",
  });
  const blobUrl = URL.createObjectURL(response.data as Blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}
