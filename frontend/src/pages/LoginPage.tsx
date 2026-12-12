import React, { useState } from "react";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { api, getApiErrorMessage } from "@/lib/api";
import { User } from "@/types";

export function LoginPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || "/dashboard";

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
      const res = await api.post<{ token: string; user: User }>("/auth/login", {
        email,
        password,
      });
      setSession(res.data.token, res.data.user);
      navigate(res.data.user.role === "admin" ? "/admin" : from, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <Card>
        <CardHeader>
          <p className="font-mono text-xs text-[#8f6214]">Student portal</p>
          <CardTitle className="font-display text-2xl">Student login</CardTitle>
          <CardDescription>
            Sign in to submit project documentation enquiries and track WhatsApp confirmations.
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
            <Button type="submit" variant="navy" className="w-full" size="lg" disabled={loading}>
              {loading ? "Signing in" : "Sign in"}
            </Button>
          </form>

          <div className="mt-5 space-y-2 text-center text-sm text-[#5e554a]">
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

          {import.meta.env.DEV && (
            <div className="mt-5 rounded-xl border border-[#1f1b16]/10 bg-[#efe9df]/60 p-3.5 text-xs text-[#5e554a]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-[#1f1b16]">Sample student credentials</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#5e554a]">
                    student@campuscraft.in / Student@123!
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEmail("student@campuscraft.in");
                    setPassword("Student@123!");
                  }}
                >
                  Fill
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
