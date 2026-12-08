"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";

const CURRENCIES = [
  { code: "USD", label: "USD ($) — US Dollar" },
  { code: "EUR", label: "EUR (€) — Euro" },
  { code: "GBP", label: "GBP (£) — British Pound" },
  { code: "LKR", label: "LKR (Rs) — Sri Lankan Rupee" },
  { code: "INR", label: "INR (₹) — Indian Rupee" },
  { code: "CHF", label: "CHF (Fr) — Swiss Franc" },
  { code: "AED", label: "AED (د.إ) — UAE Dirham" },
  { code: "AUD", label: "AUD (A$) — Australian Dollar" },
  { code: "CAD", label: "CAD (C$) — Canadian Dollar" },
  { code: "SGD", label: "SGD (S$) — Singapore Dollar" },
];

export default function SignupHotelPage() {
  const router = useRouter();
  const { signupHotel } = useBackend();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hotelName, setHotelName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [taxMode, setTaxMode] = useState<"exclusive" | "inclusive">("exclusive");
  const [taxRatePct, setTaxRatePct] = useState("10.00");
  const [serviceChargePct, setServiceChargePct] = useState("0.00");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signupHotel({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        hotel_name: hotelName.trim(),
        city: city.trim(),
        country: country.trim(),
        currency_code: currencyCode,
        tax_mode: taxMode,
        tax_rate_pct: Number(taxRatePct) || 0,
        service_charge_pct: Number(serviceChargePct) || 0,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      router.push("/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create hotel account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface flex flex-col justify-between">
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between border-b border-light-outline-variant bg-light-surface-container-lowest">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-label-md">
            V
          </span>
          <span className="font-headline text-title-md text-light-on-surface">VORWIK</span>
          <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-1.5 py-0.5 font-mono text-mono-sm">
            PMS
          </span>
        </Link>
        <Link
          href="/login"
          className="font-label text-label-md text-light-primary hover:underline"
        >
          Already have an account? Sign in
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-2xl rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 sm:p-9 shadow-sm space-y-6">
          <div>
            <p className="font-mono text-mono-sm uppercase tracking-wider text-light-primary mb-1">
              Real Property Setup · Zero Demo Data
            </p>
            <h1 className="font-headline text-headline-sm text-light-on-surface">
              Launch your hotel on VORWIK PMS
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Creates an isolated production tenant for your hotel with your currency, tax model, and owner account.
            </p>
          </div>

          <div className="rounded-lg border border-light-primary/30 bg-light-primary-container/30 px-4 py-3.5 flex items-start gap-3">
            <span className="material-symbols-outlined text-[20px] text-light-primary shrink-0 mt-0.5" aria-hidden="true">
              workspace_premium
            </span>
            <div className="space-y-0.5">
              <p className="font-label text-label-md text-light-on-surface">
                Includes a 14-Day Free Pro Trial — No Credit Card Required
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Every new hotel starts with full Pro access for 14 days (Direct Booking Engine, Boutique Website Builder, OTA iCal Sync, Night Audit, Payroll &amp; P&amp;L, QR Concierge &amp; Watchdog). Your Pro trial automatically ends in 14 days and reverts to Starter limits unless you activate a plan — your hotel data is never deleted.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Owner / GM Full Name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="e.g. Kasun Perera"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Work Email</span>
                <input
                  type="email"
                  required
                  placeholder="owner@grandpalmhotel.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Password (min 8 chars)</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Strong password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Hotel / Property Name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="e.g. Grand Palm Resort"
                  value={hotelName}
                  onChange={(e) => setHotelName(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">City</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Colombo"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Country</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sri Lanka"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>
            </div>

            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 space-y-4">
              <p className="font-label text-label-md text-light-on-surface">
                Currency & Tax Configuration
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Base Currency</span>
                  <select
                    value={currencyCode}
                    onChange={(e) => setCurrencyCode(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Tax Pricing Model</span>
                  <select
                    value={taxMode}
                    onChange={(e) => setTaxMode(e.target.value as "exclusive" | "inclusive")}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface"
                  >
                    <option value="exclusive">Tax Exclusive (added on top of room rate)</option>
                    <option value="inclusive">Tax Inclusive (VAT/GST included in rate)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-body-sm text-light-on-surface-variant">VAT / GST Rate (%)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="50"
                    value={taxRatePct}
                    onChange={(e) => setTaxRatePct(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Service Charge (%)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="30"
                    value={serviceChargePct}
                    onChange={(e) => setServiceChargePct(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface"
                  />
                </label>
              </div>
            </div>

            {error && (
              <div className="rounded-md border border-light-error/30 bg-light-error-container/60 px-3 py-2.5 font-body text-body-sm text-light-on-error-container">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded bg-light-primary text-light-on-primary py-3 font-label text-label-md hover:opacity-95 transition-opacity disabled:opacity-60"
            >
              {loading ? "Creating Isolated Hotel Workspace..." : "Start 14-Day Free Pro Trial & Room Setup →"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
