import dotenv from "dotenv";
import path from "path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  FRONTEND_URL: z.string().default("http://localhost:5173"),

  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/campuscraft"),
  USE_IN_MEMORY_DB: z
    .string()
    .optional()
    .transform((v) => v === "true"),

  JWT_SECRET: z
    .string()
    .min(16, "JWT_SECRET must be at least 16 characters")
    .default("dev_campuscraft_jwt_secret_change_in_prod_12345"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  REQUIRE_EMAIL_VERIFICATION: z
    .string()
    .optional()
    .transform((v) => v === "true"),

  ADMIN_NAME: z.string().default("CampusCraft Admin"),
  ADMIN_EMAIL: z.string().email().default("admin@campuscraft.in"),
  ADMIN_PASSWORD: z.string().default("Admin@CampusCraft2026!"),
  ADMIN_WHATSAPP_NUMBER: z.string().default("+919876543210"),

  WHATSAPP_API_VERSION: z.string().default("v21.0"),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
  WHATSAPP_ACCESS_TOKEN: z.string().optional().default(""),
  WHATSAPP_VERIFY_TOKEN: z.string().default("campuscraft_webhook_verify_token"),
  WHATSAPP_APP_SECRET: z.string().optional().default(""),
  WHATSAPP_CONFIRM_TEMPLATE_NAME: z.string().optional().default(""),
  WHATSAPP_ADMIN_TEMPLATE_NAME: z.string().optional().default(""),
  WHATSAPP_TEMPLATE_LANG: z.string().default("en"),
  WHATSAPP_BUSINESS_NUMBER: z.string().default("919876543210"),

  STORAGE_PROVIDER: z.enum(["local", "supabase", "cloudinary"]).default("local"),
  MAX_FILE_SIZE_MB: z.coerce.number().default(25),
  MAX_FILES_PER_ENQUIRY: z.coerce.number().default(10),

  SUPABASE_URL: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  SUPABASE_BUCKET: z.string().default("campuscraft-private"),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  CLOUDINARY_FOLDER: z.string().default("campuscraft-private"),
});

export const env = envSchema.parse(process.env);

if (env.NODE_ENV === "production") {
  if (
    env.JWT_SECRET.startsWith("dev_") ||
    env.JWT_SECRET === "campuscraft_local_dev_jwt_secret_key_2026"
  ) {
    throw new Error("Production error: JWT_SECRET must be replaced with a strong production secret.");
  }
  if (env.ADMIN_PASSWORD === "Admin@CampusCraft2026!") {
    throw new Error("Production error: ADMIN_PASSWORD must be changed from the default password.");
  }
  if (env.WHATSAPP_ACCESS_TOKEN && !env.WHATSAPP_APP_SECRET) {
    throw new Error(
      "Production error: WHATSAPP_APP_SECRET is required when WHATSAPP_ACCESS_TOKEN is configured."
    );
  }
}
