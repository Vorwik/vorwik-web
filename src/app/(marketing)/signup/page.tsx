"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { VorwikLogo } from "@/components/VorwikLogo";
import { API_BASE_URL } from "@/lib/api";
import { buildSalesWhatsappUrl, fetchSalesConfig, type SalesWhatsappConfig } from "@/lib/salesWhatsapp";

export default function RegisterHotelPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [hotelName, setHotelName] = useState("");
  const [country, setCountry] = useState("");
  const [roomsCount, setRoomsCount] = useState("20");
  const [requestedPackage, setRequestedPackage] = useState("pro");
  const [message, setMessage] = useState("");

  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [salesCfg, setSalesCfg] = useState<SalesWhatsappConfig>({
    whatsappNumber: "+94743679332",
    defaultPrompt:
      "Hi VORWIK team! I would like to register my hotel for VORWIK PMS ({package}) — {hotel} ({rooms} rooms).",
  });

  useEffect(() => {
    void fetchSalesConfig().then(setSalesCfg);
  }, []);

  const whatsappHref = buildSalesWhatsappUrl(salesCfg, {
    packageName: requestedPackage.toUpperCase(),
    hotelName: hotelName || "My Hotel",
    roomsCount,
    visitorName: fullName,
    notes: message,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/public/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          hotelName: hotelName.trim(),
          country: country.trim(),
          roomsCount: Math.max(1, Number(roomsCount) || 10),
          requestedPackage,
          message: message.trim(),
          sourcePage: "/signup",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || `Could not submit registration (${res.status})`);
      }
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit hotel registration");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface flex flex-col justify-between">
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between border-b border-light-outline-variant bg-light-surface-container-lowest">
        <Link href="/" className="flex items-center gap-2.5">
          <VorwikLogo size={32} />
          <span className="font-headline text-title-md text-light-on-surface">VORWIK</span>
          <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-1.5 py-0.5 font-mono text-mono-sm">
            PMS
          </span>
        </Link>
        <Link href="/login" className="font-label text-label-md text-light-primary hover:underline">
          Already provisioned? Sign in
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-xl rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 sm:p-9 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className={`rounded-full px-2.5 py-1 ${!submitted ? "bg-light-primary text-light-on-primary" : "bg-success-container text-on-success-container"}`}>
              1. Register &amp; Talk to Sales
            </span>
            <span className="text-light-on-surface-variant">→</span>
            <span className={`rounded-full px-2.5 py-1 ${submitted ? "bg-light-primary text-light-on-primary" : "bg-light-surface-container text-light-on-surface-variant"}`}>
              2. Sign-In Link &amp; Password
            </span>
            <span className="text-light-on-surface-variant">→</span>
            <span className="rounded-full bg-light-surface-container px-2.5 py-1 text-light-on-surface-variant">
              3. First-Login Hotel Setup
            </span>
          </div>

          {submitted ? (
            <div className="space-y-5">
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-5 space-y-2">
                <p className="font-mono text-xs uppercase tracking-wider text-emerald-800">
                  Registration Received
                </p>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  We&apos;re preparing your hotel workspace
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Our team has received the registration for <strong>{hotelName || "your hotel"}</strong> ({email}). Once approved on your selected plan, we will send your dedicated <strong>Sign-In &amp; Hotel Setup Link</strong> by email and share your initial login password directly with you on WhatsApp.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 rounded bg-[#0D3B2E] text-white py-3 px-4 text-center font-label text-label-md hover:opacity-95"
                >
                  Confirm on WhatsApp Now →
                </a>
                <Link
                  href="/login"
                  className="rounded border border-light-outline-variant py-3 px-4 text-center font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                >
                  Go to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  Register your hotel for VORWIK PMS
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                  Submit your property details below or chat with us on WhatsApp. After verification, we will send your sign-in link and give you your account password so you can configure your hotel and rooms on first login.{" "}
                  <Link href="/onboarding-process" className="text-light-primary font-medium hover:underline">
                    See all 8 onboarding stages →
                  </Link>
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">Owner / Manager Full Name</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      placeholder="e.g. Kasun Perera"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">Work Email (Login Email)</span>
                    <input
                      type="email"
                      required
                      placeholder="owner@yourhotel.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">WhatsApp / Phone</span>
                    <input
                      type="tel"
                      required
                      placeholder="+94 77 123 4567"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">Hotel / Villa Name</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      placeholder="e.g. Ceylon Coast Villa"
                      value={hotelName}
                      onChange={(e) => setHotelName(e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">Country</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sri Lanka"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">Room Count &amp; Package</span>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        required
                        value={roomsCount}
                        onChange={(e) => setRoomsCount(e.target.value)}
                        className="w-24 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-body-sm"
                      />
                      <select
                        value={requestedPackage}
                        onChange={(e) => setRequestedPackage(e.target.value)}
                        className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 text-body-sm"
                      >
                        <option value="starter">Starter</option>
                        <option value="pro">Pro (AI + Direct Booking)</option>
                        <option value="enterprise">Collection / Multi-Property</option>
                      </select>
                    </div>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Notes (optional)</span>
                  <textarea
                    rows={2}
                    placeholder="Share preferred currency, opening timeline, or multi-property requirements..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
                  />
                </label>

                {error && (
                  <div className="rounded-md border border-light-error/30 bg-light-error-container/60 px-3 py-2.5 text-body-sm text-light-on-error-container">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded bg-light-primary text-light-on-primary py-3 font-label text-label-md hover:opacity-95 disabled:opacity-60"
                >
                  {loading ? "Submitting Registration..." : "Submit Hotel Registration Request →"}
                </button>
              </form>

              <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between gap-3 text-xs">
                <span className="text-light-on-surface-variant">Want immediate activation?</span>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-label text-light-primary hover:underline"
                >
                  Talk to Sales on WhatsApp →
                </a>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
