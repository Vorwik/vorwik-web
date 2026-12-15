"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  CheckSquare,
  LifeBuoy,
  Mail,
  MessageCircle,
  Printer,
  ShieldAlert,
  Square,
} from "lucide-react";
import { Site, PageIntro } from "@/components/marketing/site";
import { API_BASE_URL } from "@/lib/api";
import {
  ONBOARDING_CHECKLIST,
  ONBOARDING_STAGES,
  VORWIK_LEGAL_PROFILE,
} from "@/lib/product-transparency";
import {
  buildSalesWhatsappUrl,
  fetchSalesConfig,
  type SalesWhatsappConfig,
} from "@/lib/salesWhatsapp";

export function OnboardingProcessPageClient() {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [salesCfg, setSalesCfg] = useState<SalesWhatsappConfig>({
    whatsappNumber: VORWIK_LEGAL_PROFILE.whatsappFallback,
    defaultPrompt:
      "Hi VORWIK team! I would like to discuss onboarding VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
  });

  useEffect(() => {
    void fetchSalesConfig().then(setSalesCfg);
  }, []);

  const toggleItem = (key: string) =>
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));

  const totalItems = ONBOARDING_CHECKLIST.reduce((acc, g) => acc + g.items.length, 0);
  const doneCount = Object.values(checked).filter(Boolean).length;

  return (
    <Site>
      <main>
        <PageIntro
          label="CUSTOMER ONBOARDING"
          title="From first enquiry to go-live, step by step."
          text="VORWIK does not use unassisted blind self-signups. Every hotel goes through a guided 8-stage walkthrough, clear quotation, exclusive single-use workspace activation, and hands-on go-live verification."
        />

        <section className="container-shell pb-16 space-y-12">
          {/* How Provisioning Happens */}
          <div className="rounded-2xl border border-[#cfe2d8] bg-[#ebf5f0] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#066839]">
                How Account Activation Works
              </div>
              <h2 className="text-xl font-semibold text-[#141f1a]">
                Contact Sales → Live Demo → Dedicated Setup Link
              </h2>
              <p className="text-sm text-[#465850]">
                Once we verify your property requirements and selected package, we provision your organization and email your unique single-use first sign-in link while sharing your initial password via WhatsApp. On your first login, our guided setup wizard configures your hotel currency, taxes, room types, rooms, and staff access.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link href="/contact?type=Product+Demonstration" className="mk-btn mk-btn-marketing text-xs h-10 px-4">
                Request Live Demo <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/signup" className="mk-btn mk-btn-quiet text-xs h-10 px-4">
                Submit Registration Request
              </Link>
            </div>
          </div>

          {/* 8 Stages Grid */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <div className="section-label">8 TRANSPARENT STAGES</div>
                <h2 className="text-2xl font-semibold text-[#141f1a]">
                  Your Complete VORWIK Onboarding Journey
                </h2>
              </div>
              <Link href="/quotation-template" className="text-xs font-medium text-[#066839] hover:underline">
                View Customer Quotation &amp; Draft Agreement Template →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {ONBOARDING_STAGES.map((stage) => (
                <div
                  key={stage.step}
                  className="rounded-xl border border-[#cfe2d8] bg-white p-5 space-y-2.5 shadow-sm"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#ddf5ea] font-mono text-xs font-bold text-[#066839]">
                    {stage.step}
                  </span>
                  <h3 className="text-sm font-semibold text-[#141f1a]">{stage.title}</h3>
                  <p className="text-xs leading-relaxed text-[#465850]">{stage.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Customer Onboarding Checklist */}
          <div className="rounded-2xl border border-[#cfe2d8] bg-white p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#cfe2d8] pb-4">
              <div>
                <div className="section-label">PRE-GO-LIVE PREPARATION</div>
                <h2 className="text-xl font-semibold text-[#141f1a]">
                  Customer Onboarding Checklist
                </h2>
                <p className="text-xs text-[#465850] mt-1">
                  Prepare these details before Stage 6 configuration so your hotel goes live smoothly ({doneCount}/{totalItems} checked locally).
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="mk-btn mk-btn-quiet text-xs h-9 px-3.5 shrink-0"
              >
                <Printer className="h-3.5 w-3.5" /> Print Checklist
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {ONBOARDING_CHECKLIST.map((group) => (
                <div key={group.category} className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-[#066839]">{group.category}</h3>
                  <div className="space-y-2">
                    {group.items.map((item) => {
                      const key = `${group.category}:${item}`;
                      const isDone = Boolean(checked[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleItem(key)}
                          className={`w-full text-left rounded-lg border px-3 py-2.5 text-xs flex items-start gap-2.5 transition-colors ${
                            isDone
                              ? "border-[#066839]/40 bg-[#f4faf7] text-[#141f1a]"
                              : "border-[#cfe2d8] bg-white text-[#465850] hover:bg-[#f4faf7]"
                          }`}
                        >
                          {isDone ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-[#066839] mt-0.5" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-[#86a395] mt-0.5" />
                          )}
                          <span className={isDone ? "line-through opacity-75" : ""}>{item}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap gap-3 border-t border-[#cfe2d8]">
              <a
                href={buildSalesWhatsappUrl(salesCfg, { packageName: "Onboarding Walkthrough" })}
                target="_blank"
                rel="noopener noreferrer"
                className="mk-btn mk-btn-marketing text-xs h-10 px-4"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Discuss Onboarding on WhatsApp
              </a>
              <Link href="/features#transparency" className="mk-btn mk-btn-quiet text-xs h-10 px-4">
                Review Available vs Planned Capabilities
              </Link>
            </div>
          </div>
        </section>
      </main>
    </Site>
  );
}

const ENQUIRY_TYPES = [
  "Sales Enquiry",
  "Product Demonstration",
  "Technical Support",
  "Security Enquiry",
] as const;

function ContactQueryTypeSync({
  onMatchType,
}: {
  onMatchType: (matched: string) => void;
}) {
  const searchParams = useSearchParams();
  const initialType = searchParams.get("type");

  useEffect(() => {
    const matched = ENQUIRY_TYPES.find(
      (t) => t.toLowerCase() === (initialType || "").toLowerCase()
    );
    if (matched) onMatchType(matched);
  }, [initialType, onMatchType]);

  return null;
}

export function ContactPageClient() {
  const [name, setName] = useState("");
  const [hotelName, setHotelName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("");
  const [roomsCount, setRoomsCount] = useState("20");
  const [enquiryType, setEnquiryType] = useState<string>("Sales Enquiry");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [salesCfg, setSalesCfg] = useState<SalesWhatsappConfig>({
    whatsappNumber: VORWIK_LEGAL_PROFILE.whatsappFallback,
    defaultPrompt:
      "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
  });

  useEffect(() => {
    void fetchSalesConfig().then(setSalesCfg);
  }, []);

  const waHref = buildSalesWhatsappUrl(salesCfg, {
    packageName: enquiryType,
    hotelName: hotelName || "My Property",
    roomsCount,
    visitorName: name,
    notes: message,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (hotelName.trim().length < 2) {
      setError("Please enter your hotel or property name.");
      return;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid work email address.");
      return;
    }
    const roomsNum = Number(roomsCount);
    if (!Number.isFinite(roomsNum) || roomsNum < 1 || roomsNum > 10000) {
      setError("Number of rooms must be between 1 and 10,000.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/public/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: name.trim(),
          email: email.trim().toLowerCase(),
          phone: "",
          hotelName: hotelName.trim(),
          country: country.trim(),
          roomsCount: Math.round(roomsNum),
          requestedPackage: enquiryType === "Sales Enquiry" ? "pro" : "custom",
          message: `[${enquiryType}] ${message.trim() || "Please contact me regarding this enquiry."}`,
          sourcePage: `/contact (${enquiryType})`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : `Submission could not be saved by server (HTTP ${res.status}). Please use email or WhatsApp below.`
        );
      }
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the VORWIK enquiry API right now. Please email us directly or use WhatsApp below."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Site>
      <Suspense fallback={null}>
        <ContactQueryTypeSync onMatchType={setEnquiryType} />
      </Suspense>
      <main>
        <PageIntro
          label="CONTACT VORWIK"
          title="Direct access to the developer behind VORWIK."
          text="Reach out for product demonstrations, honest package quotations, hotel technical support, or security reporting."
        />

        <section className="container-shell pb-16 space-y-10">
          {/* 4 Clear Enquiry Channels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: MessageCircle,
                title: "Sales Enquiries",
                desc: "Discuss Starter, Pro, or Collection plans, custom room limits, and quotations.",
                contact: salesCfg.whatsappNumber,
                href: waHref,
                cta: "WhatsApp Sales →",
                external: true,
              },
              {
                icon: CalendarCheck,
                title: "Product Demonstrations",
                desc: "Book a live walkthrough of real PMS workflows tailored to your hotel.",
                contact: VORWIK_LEGAL_PROFILE.salesEmail,
                href: "#contact-form",
                cta: "Request Walkthrough ↓",
                external: false,
              },
              {
                icon: LifeBuoy,
                title: "Technical Support",
                desc: "Help with active hotel workspaces, staff access links, or iCal calibration.",
                contact: VORWIK_LEGAL_PROFILE.supportEmail,
                href: `mailto:${VORWIK_LEGAL_PROFILE.supportEmail}?subject=${encodeURIComponent("VORWIK Technical Support")}`,
                cta: "Email Support →",
                external: true,
              },
              {
                icon: ShieldAlert,
                title: "Security Enquiries",
                desc: "Report vulnerabilities, privacy concerns, or request workspace data deletion.",
                contact: VORWIK_LEGAL_PROFILE.securityEmail,
                href: `mailto:${VORWIK_LEGAL_PROFILE.securityEmail}?subject=${encodeURIComponent("VORWIK Security / Data Enquiry")}`,
                cta: "Email Security →",
                external: true,
              },
            ].map(({ icon: Icon, title, desc, contact, href, cta, external }) => (
              <div
                key={title}
                className="rounded-xl border border-[#cfe2d8] bg-white p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#ddf5ea] text-[#066839]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h2 className="text-sm font-semibold text-[#141f1a]">{title}</h2>
                  <p className="text-xs text-[#465850] leading-relaxed">{desc}</p>
                </div>
                <div className="space-y-1.5 pt-2 border-t border-[#e3f0ea]">
                  <div className="font-mono text-[11px] text-[#141f1a] break-all">{contact}</div>
                  {external ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs font-semibold text-[#066839] hover:underline"
                    >
                      {cta}
                    </a>
                  ) : (
                    <a href={href} className="inline-block text-xs font-semibold text-[#066839] hover:underline">
                      {cta}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Validated Live Backend Enquiry Form */}
          <div
            id="contact-form"
            className="mx-auto max-w-3xl rounded-2xl border border-[#cfe2d8] bg-white p-6 sm:p-8 shadow-sm space-y-5"
          >
            <div>
              <h2 className="text-xl font-semibold text-[#141f1a]">Send an Enquiry</h2>
              <p className="text-xs text-[#465850] mt-1">
                Submissions go directly into VORWIK&apos;s inquiry queue and notify founder {VORWIK_LEGAL_PROFILE.founderName}.
              </p>
            </div>

            {submitted ? (
              <div className="space-y-4 rounded-xl border border-emerald-300 bg-emerald-50 p-6">
                <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                  <Check className="h-5 w-5" />
                  Enquiry Recorded Successfully
                </div>
                <p className="text-xs leading-relaxed text-emerald-950">
                  Thank you, <strong>{name}</strong>. Your <strong>{enquiryType}</strong> for <strong>{hotelName}</strong> has been stored in our backend system and dispatched to {VORWIK_LEGAL_PROFILE.salesEmail}. For immediate response, you can also open the pre-filled WhatsApp message below.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mk-btn mk-btn-marketing text-xs h-10 px-4"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Open in WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setMessage("");
                    }}
                    className="mk-btn mk-btn-quiet text-xs h-10 px-4"
                  >
                    Send Another Message
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-[#141f1a]">
                    <span>Your Name *</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      placeholder="e.g. Nimal Perera"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="field rounded border border-[#cfe2d8] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-[#141f1a]">
                    <span>Hotel / Property Name *</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      placeholder="e.g. Cinnamon Bay Villa"
                      value={hotelName}
                      onChange={(e) => setHotelName(e.target.value)}
                      className="field rounded border border-[#cfe2d8] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-[#141f1a]">
                    <span>Work Email *</span>
                    <input
                      type="email"
                      required
                      placeholder="gm@yourhotel.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="field rounded border border-[#cfe2d8] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-[#141f1a]">
                    <span>Country *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sri Lanka"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="field rounded border border-[#cfe2d8] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-[#141f1a]">
                    <span>Number of Rooms *</span>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      required
                      value={roomsCount}
                      onChange={(e) => setRoomsCount(e.target.value)}
                      className="field rounded border border-[#cfe2d8] px-3 py-2 text-sm font-mono"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-[#141f1a]">
                    <span>Enquiry Type *</span>
                    <select
                      value={enquiryType}
                      onChange={(e) => setEnquiryType(e.target.value)}
                      className="field rounded border border-[#cfe2d8] bg-white px-3 py-2 text-sm"
                    >
                      {ENQUIRY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1.5 text-xs font-medium text-[#141f1a]">
                  <span>Message</span>
                  <textarea
                    rows={4}
                    placeholder="Share what workflows you need, current OTA usage (e.g. Booking.com / Airbnb), preferred demo times, or technical questions..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="field rounded border border-[#cfe2d8] px-3 py-2 text-sm"
                  />
                </label>

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900"
                  >
                    {error}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="mk-btn mk-btn-marketing text-xs h-10 px-6 disabled:opacity-60"
                  >
                    {submitting ? "Sending Enquiry..." : "Submit Enquiry →"}
                  </button>
                  <a
                    href={`mailto:${VORWIK_LEGAL_PROFILE.salesEmail}`}
                    className="inline-flex items-center gap-1.5 text-xs text-[#465850] hover:text-[#066839]"
                  >
                    <Mail className="h-3.5 w-3.5" /> Or email {VORWIK_LEGAL_PROFILE.salesEmail}
                  </a>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>
    </Site>
  );
}
