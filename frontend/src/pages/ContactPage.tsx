import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Mail, MessageCircle, Send } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { api, getApiErrorMessage } from "@/lib/api";
import { usePageMeta } from "@/lib/usePageMeta";

export function ContactPage() {
  usePageMeta({
    title: "Contact & WhatsApp Support | CampusCraft",
    description:
      "Reach CampusCraft support via WhatsApp or contact form for college template questions, urgent deadlines, and custom quotations.",
    path: "/contact",
  });

  const [form, setForm] = useState({
    name: "",
    email: "",
    whatsappNumber: "",
    subject: "",
    message: "",
  });
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const { data } = useQuery({
    queryKey: ["public-services"],
    queryFn: async () => {
      const res = await api.get<{ whatsapp?: { businessNumber?: string } }>("/services");
      return res.data;
    },
    retry: false,
  });

  const businessNumber = (data?.whatsapp?.businessNumber || "919113872294").replace(
    /[^\d]/g,
    ""
  );
  const whatsappLink = `https://wa.me/${businessNumber}?text=${encodeURIComponent(
    "Hello CampusCraft Support, I need assistance with my project documentation."
  )}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await api.post<{ message: string }>("/contact", form);
      setStatus({ type: "success", text: res.data.message });
      setForm({ name: "", email: "", whatsappNumber: "", subject: "", message: "" });
    } catch (err) {
      setStatus({ type: "error", text: getApiErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <Badge variant="cyan">Contact & WhatsApp Support</Badge>
          <h1 className="text-4xl font-extrabold text-slate-950">Get in Touch</h1>
          <p className="text-slate-600 leading-relaxed">
            Have questions about college templates, urgent deadlines, or custom quotations? Send us
            a message or connect directly via WhatsApp.
          </p>

          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <MessageCircle className="h-5 w-5 text-emerald-600 mt-0.5" />
                <div>
                  <h3 className="font-bold text-slate-900">WhatsApp Support Desk</h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Fastest way to discuss templates and delivery dates.
                  </p>
                  <Button asChild variant="whatsapp" size="sm" className="mt-3">
                    <a href={whatsappLink} target="_blank" rel="noopener noreferrer">
                      Message on WhatsApp
                    </a>
                  </Button>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-slate-100 pt-4">
                <Mail className="h-5 w-5 text-cyan-600 mt-0.5" />
                <div>
                  <h3 className="font-bold text-slate-900">Support Email</h3>
                  <a
                    href="mailto:bhatlikhit297@gmail.com"
                    className="text-sm text-cyan-700 hover:underline"
                  >
                    bhatlikhit297@gmail.com
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Send Us a Message</CardTitle>
            </CardHeader>
            <CardContent>
              {status && (
                <Alert variant={status.type} className="mb-4">
                  {status.text}
                </Alert>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-name">Your Name</Label>
                    <Input
                      id="contact-name"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Rahul Sharma"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-email">Email Address</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="rahul@college.edu"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-wa">WhatsApp Number</Label>
                    <Input
                      id="contact-wa"
                      required
                      value={form.whatsappNumber}
                      onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                      placeholder="+919876543210"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-subject">Subject</Label>
                    <Input
                      id="contact-subject"
                      required
                      value={form.subject}
                      onChange={(e) => setForm({ ...form, subject: e.target.value })}
                      placeholder="Major Project Report Enquiry"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    required
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Share your college format or timeline question..."
                  />
                </div>

                <Button type="submit" variant="navy" disabled={submitting}>
                  <Send className="h-4 w-4" />
                  {submitting ? "Sending..." : "Send Message"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
