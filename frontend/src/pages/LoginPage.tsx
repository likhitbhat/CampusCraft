import React, { useState } from "react";
import { Eye, EyeSlash, GoogleLogo } from "@phosphor-icons/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { getSupabaseErrorMessage, isSupabaseConfigured } from "@/lib/supabase";
import { usePageMeta } from "@/lib/usePageMeta";

export function LoginPage() {
  usePageMeta({
    title: "Student Login | CampusCraft",
    description:
      "Sign in to your CampusCraft student account with Google or email to submit project documentation enquiries.",
    path: "/login",
  });
  const { signInWithPassword, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await signInWithPassword(email, password);
      navigate(user.role === "admin" ? "/admin" : from, { replace: true });
    } catch (err) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      await signInWithGoogle(from);
    } catch (err) {
      setError(getSupabaseErrorMessage(err));
      setGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <Card>
        <CardHeader>
          <p className="font-mono text-xs text-[#8f6214]">Student portal</p>
          <CardTitle className="font-display text-2xl">Student login</CardTitle>
          <CardDescription>
            Sign in with Google or email to submit project enquiries and track WhatsApp
            confirmations.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isSupabaseConfigured && (
            <Alert variant="warning">
              Supabase environment keys are not connected yet. Set VITE_SUPABASE_URL and
              VITE_SUPABASE_ANON_KEY to enable authentication.
            </Alert>
          )}

          {error && <Alert variant="error">{error}</Alert>}

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            disabled={googleLoading || loading}
            onClick={handleGoogle}
          >
            <GoogleLogo size={18} weight="bold" />
            <span>{googleLoading ? "Redirecting to Google" : "Continue with Google"}</span>
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#1f1b16]/10" />
            <span className="mx-3 font-mono text-xs text-[#7b7266]">or with email</span>
            <div className="flex-grow border-t border-[#1f1b16]/10" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email address</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahul@college.edu"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Input
                  id="login-password"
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
            <Button
              type="submit"
              variant="navy"
              className="w-full"
              size="lg"
              disabled={loading || googleLoading}
            >
              {loading ? "Signing in" : "Sign in"}
            </Button>
          </form>

          <div className="pt-2 space-y-2 text-center text-sm text-[#5e554a]">
            <p>
              New to CampusCraft?{" "}
              <Link to="/register" className="font-medium text-[#8f6214] hover:underline">
                Create a student account
              </Link>
            </p>
            <p className="text-xs text-[#7b7266]">
              Administrator?{" "}
              <Link to="/admin/login" className="font-medium text-[#1f1b16] hover:underline">
                Go to admin login
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
