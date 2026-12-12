import React, { useState } from "react";
import { Eye, EyeSlash, ShieldCheck } from "@phosphor-icons/react";
import { useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { getSupabaseErrorMessage } from "@/lib/supabase";
import { usePageMeta } from "@/lib/usePageMeta";

export function AdminLoginPage() {
  usePageMeta({
    title: "Administrator Login | CampusCraft",
    description: "Authorized administrator console login for CampusCraft.",
    path: "/admin/login",
    noIndex: true,
  });
  const { signInWithPassword, logout } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await signInWithPassword(email, password);
      if (user.role !== "admin") {
        await logout();
        setError("Access denied. Administrator account required.");
        return;
      }
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 font-mono text-xs text-[#8f6214]">
            <ShieldCheck size={16} />
            <span>Coordinator access</span>
          </div>
          <CardTitle className="font-display text-2xl">Administrator login</CardTitle>
          <CardDescription>
            Sign in with your Supabase administrator account to review confirmed enquiries, files,
            and pricing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="error" className="mb-4">
              {error}
            </Alert>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="admin-email">Admin email</Label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@campuscraft.in"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-password">Password</Label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#7b7266] hover:text-[#1f1b16] cursor-pointer"
                >
                  {showPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <Button type="submit" variant="navy" className="w-full" size="lg" disabled={loading}>
              {loading ? "Authenticating" : "Sign in to admin console"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
