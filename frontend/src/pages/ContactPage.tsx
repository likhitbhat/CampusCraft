import React, { useState } from "react";
import { EnvelopeSimple, PaperPlaneTilt, PhoneCall, WhatsappLogo } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { fetchPublicServices, submitContactMessage } from "@/lib/dataService";
import { getSupabaseErrorMessage } from "@/lib/supabase";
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
    queryFn: fetchPublicServices,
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
      const res = await submitContactMessage(form);
      setStatus({ type: "success", text: res.message });
      setForm({ name: "", email: "", whatsappNumber: "", subject: "", message: "" });
    } catch (err) {
      setStatus({ type: "error", text: getSupabaseErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-2">
            <p className="font-mono text-xs text-[#8f6214] tabular">05 · Support desk</p>
            <h1 className="font-display heading-2 text-[#1f1b16]">Get in touch</h1>
            <p className="body-3 text-[#5e554a]">
              Questions about college templates, urgent deadlines, or custom quotations? Send a
              message or connect directly on WhatsApp.
            </p>
          </div>

          <Card>
            <CardContent className="p-6 space-y-5">
              <div className="flex items-start gap-3">
                <WhatsappLogo size={18} className="text-[#15803d] mt-0.5 shrink-0" />
                <div>
                  <h2 className="title-3 text-[#1f1b16]">WhatsApp support desk</h2>
                  <p className="text-sm text-[#5e554a] mt-0.5">
                    Fastest way to discuss templates and delivery dates.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild variant="whatsapp" size="sm">
                      <a href={whatsappLink} target="_blank" rel="noopener noreferrer">
                        Message on WhatsApp
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <a href={`tel:+${businessNumber}`}>
                        <PhoneCall size={14} />
                        <span>Call coordinator</span>
                      </a>
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[#1f1b16]/10 pt-5">
                <EnvelopeSimple size={18} className="text-[#8f6214] mt-0.5 shrink-0" />
                <div>
                  <h2 className="title-3 text-[#1f1b16]">Support email</h2>
                  <a
                    href="mailto:bhatlikhit297@gmail.com"
                    className="text-sm text-[#8f6214] hover:underline"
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
              <CardTitle>Send us a message</CardTitle>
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
                    <Label htmlFor="contact-name">Your name</Label>
                    <Input
                      id="contact-name"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Rahul Sharma"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-email">Email address</Label>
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
                    <Label htmlFor="contact-wa">WhatsApp number (optional)</Label>
                    <Input
                      id="contact-wa"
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
                      placeholder="Final-year report formatting query"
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
                    placeholder="Share your branch, university template requirements, and target date."
                  />
                </div>

                <Button type="submit" variant="navy" size="lg" disabled={submitting}>
                  <PaperPlaneTilt size={16} />
                  <span>{submitting ? "Sending message" : "Send message"}</span>
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
