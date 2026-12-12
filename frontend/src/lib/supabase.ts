import { createClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || "";
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment settings."
    );
  }
  return supabase;
}

export const WHATSAPP_BUSINESS_NUMBER =
  ((import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER as string | undefined) || "919113872294").replace(
    /[^\d]/g,
    ""
  );

export function getSupabaseErrorMessage(
  err: unknown,
  fallback = "Something went wrong."
): string {
  if (!err) return fallback;
  if (typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
