import React, { useState } from "react";
import { Eye, EyeSlash, GoogleLogo } from "@phosphor-icons/react";
import { Link, useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { getSupabaseErrorMessage, isSupabaseConfigured } from "@/lib/supabase";
import { usePageMeta } from "@/lib/usePageMeta";

export function RegisterPage() {
  usePageMeta({
    title: "Student Registration | CampusCraft",
    description:
      "Create a CampusCraft student account with Google or email to submit project PPTs, reports, synopses, and templates.",
    path: "/register",
  });
  const { signUpStudent, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    whatsappNumber: "+91",
    collegeName: "",
    department: "",
    semester: "",
    university: "",
    consentAccepted: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.consentAccepted) {
      setError("Please accept the privacy and data consent notice to register.");
      return;
    }
    if (
      form.password.length < 8 ||
      !/[A-Z]/.test(form.password) ||
      !/[a-z]/.test(form.password) ||
      !/[0-9]/.test(form.password)
    ) {
      setError(
        "Password must be at least 8 characters and include uppercase, lowercase, and a number."
      );
      return;
    }
    if (!/^\+\d{8,15}$/.test(form.whatsappNumber.trim())) {
      setError("Enter a valid WhatsApp number with country code (for example +919876543210).");
      return;
    }
    setLoading(true);
    setError(null);
    setInfoNotice(null);
    try {
      const result = await signUpStudent(form);
      if (result.emailConfirmationRequired) {
        setInfoNotice(
          "Account created. Please verify your email using the link sent to your inbox, then sign in."
        );
      } else {
        navigate("/dashboard");
      }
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
      await signInWithGoogle("/submit");
    } catch (err) {
      setError(getSupabaseErrorMessage(err));
      setGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <Card>
        <CardHeader>
          <p className="font-mono text-xs text-[#8f6214]">Student onboarding</p>
          <CardTitle className="font-display text-2xl">Student registration</CardTitle>
          <CardDescription>
            Create your CampusCraft account with Google or email to submit enquiries and track
            WhatsApp confirmations.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!isSupabaseConfigured && (
            <Alert variant="warning">
              Supabase environment keys are not connected yet. Set VITE_SUPABASE_URL and
              VITE_SUPABASE_ANON_KEY to enable registration.
            </Alert>
          )}
          {error && <Alert variant="error">{error}</Alert>}
          {infoNotice && <Alert variant="success">{infoNotice}</Alert>}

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
            <span className="mx-3 font-mono text-xs text-[#7b7266]">
              or register with email
            </span>
            <div className="flex-grow border-t border-[#1f1b16]/10" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name">Full name</Label>
                <Input
                  id="reg-name"
                  autoComplete="name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Rahul Sharma"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-wa">WhatsApp number (with country code)</Label>
                <Input
                  id="reg-wa"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={form.whatsappNumber}
                  onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                  placeholder="+919876543210"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-email">Email address</Label>
                <Input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="rahul@college.edu"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-password">Password (min 8 chars)</Label>
                <div className="relative">
                  <Input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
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
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-college">College name</Label>
                <Input
                  id="reg-college"
                  required
                  value={form.collegeName}
                  onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
                  placeholder="ABC Engineering College"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-university">University</Label>
                <Input
                  id="reg-university"
                  required
                  value={form.university}
                  onChange={(e) => setForm({ ...form, university: e.target.value })}
                  placeholder="VTU / Anna University / Mumbai University"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-dept">Department</Label>
                <Input
                  id="reg-dept"
                  required
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="Information Science & Engineering"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-sem">Semester</Label>
                <Input
                  id="reg-sem"
                  required
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: e.target.value })}
                  placeholder="8th Semester"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-4 text-xs text-[#5e554a]">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentAccepted}
                  onChange={(e) => setForm({ ...form, consentAccepted: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-[#1f1b16]/25 accent-[#8f6214]"
                />
                <span>
                  Privacy &amp; consent notice: I consent to CampusCraft storing my academic
                  profile, WhatsApp number, and uploaded project documents privately to send
                  enquiry confirmation messages via WhatsApp and coordinate documentation work. No
                  payment data is collected.
                </span>
              </label>
            </div>

            <Button
              type="submit"
              variant="navy"
              className="w-full"
              size="lg"
              disabled={loading || googleLoading}
            >
              {loading ? "Creating account" : "Create student account"}
            </Button>
          </form>

          <p className="text-center text-sm text-[#5e554a]">
            Already registered?{" "}
            <Link to="/login" className="font-medium text-[#8f6214] hover:underline">
              Sign in here
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
