import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { api, getApiErrorMessage } from "@/lib/api";
import { User } from "@/types";

export function RegisterPage() {
  const { setSession } = useAuth();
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
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.consentAccepted) {
      setError("Please accept the privacy and data consent notice to register.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<{ token: string; user: User }>("/auth/register", form);
      setSession(res.data.token, res.data.user);
      navigate("/dashboard");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 animate-cc-fade-up">
      <Card className="shadow-lg border-slate-200/90">
        <CardHeader>
          <CardTitle className="text-2xl">Student Registration</CardTitle>
          <CardDescription>
            Create your CampusCraft student account to submit project enquiries and track
            WhatsApp confirmations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="error" className="mb-4">
              {error}
            </Alert>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name">Full Name</Label>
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
                <Label htmlFor="reg-wa">WhatsApp Number (with country code)</Label>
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
                <Label htmlFor="reg-email">Email Address</Label>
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
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-college">College Name</Label>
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

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentAccepted}
                  onChange={(e) => setForm({ ...form, consentAccepted: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-cyan-600"
                />
                <span>
                  <strong>Privacy & Consent Notice:</strong> I consent to CampusCraft storing my
                  academic profile, WhatsApp number, and uploaded project documents privately to
                  send enquiry confirmation messages via WhatsApp and coordinate documentation
                  work. No payment data is collected.
                </span>
              </label>
            </div>

            <Button type="submit" variant="navy" className="w-full" size="lg" disabled={loading}>
              {loading ? "Creating Account..." : "Create Student Account"}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            Already registered?{" "}
            <Link to="/login" className="font-semibold text-cyan-700 hover:underline">
              Sign in here
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
