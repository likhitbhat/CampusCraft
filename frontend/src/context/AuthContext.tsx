import React, { createContext, useContext, useEffect, useState } from "react";
import { mapProfileRow } from "@/lib/dataService";
import { requireSupabase, supabase } from "@/lib/supabase";
import { User } from "@/types";

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  whatsappNumber: string;
  collegeName: string;
  department: string;
  semester: string;
  university: string;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  signInWithPassword: (email: string, password: string) => Promise<User>;
  signUpStudent: (input: RegisterInput) => Promise<{ user: User | null; emailConfirmationRequired: boolean }>;
  signInWithGoogle: (redirectPath?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function fetchOrFallbackProfile(authUser: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): Promise<User> {
  const client = requireSupabase();
  const { data } = await client
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  if (data) {
    return mapProfileRow(data);
  }

  const meta = authUser.user_metadata || {};
  return {
    id: authUser.id,
    name:
      (typeof meta.name === "string" && meta.name) ||
      (typeof meta.full_name === "string" && meta.full_name) ||
      authUser.email?.split("@")[0] ||
      "Student",
    email: authUser.email || "",
    role: "student",
    whatsappNumber:
      typeof meta.whatsapp_number === "string" ? meta.whatsapp_number : "",
    collegeName: typeof meta.college_name === "string" ? meta.college_name : "",
    department: typeof meta.department === "string" ? meta.department : "",
    semester: typeof meta.semester === "string" ? meta.semester : "",
    university: typeof meta.university === "string" ? meta.university : "",
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(supabase));

  const refreshUser = async () => {
    if (!supabase) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setUser(null);
        return;
      }

      const profile = await fetchOrFallbackProfile(session.user);
      setUser(profile);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    void refreshUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null);
        setIsLoading(false);
        return;
      }
      void fetchOrFallbackProfile(session.user)
        .then((profile) => setUser(profile))
        .finally(() => setIsLoading(false));
    });

    return () => {
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInWithPassword = async (email: string, password: string): Promise<User> => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || "Invalid email or password.");
    }
    const profile = await fetchOrFallbackProfile(data.user);
    setUser(profile);
    return profile;
  };

  const signUpStudent = async (input: RegisterInput) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: {
          name: input.name.trim(),
          whatsapp_number: input.whatsappNumber.trim(),
          college_name: input.collegeName.trim(),
          department: input.department.trim(),
          semester: input.semester.trim(),
          university: input.university.trim(),
          consent_accepted_at: new Date().toISOString(),
        },
      },
    });

    if (error) throw new Error(error.message);

    if (data.session && data.user) {
      const profile = await fetchOrFallbackProfile(data.user);
      setUser(profile);
      return { user: profile, emailConfirmationRequired: false };
    }

    return { user: null, emailConfirmationRequired: true };
  };

  const signInWithGoogle = async (redirectPath = "/dashboard") => {
    const client = requireSupabase();
    const target = `${window.location.origin}${redirectPath.startsWith("/") ? redirectPath : "/dashboard"}`;
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: target,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (error) throw new Error(error.message);
  };

  const logout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        signInWithPassword,
        signUpStudent,
        signInWithGoogle,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
