"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/api";
import { ContactSalesModal } from "@/components/ContactSalesModal";
import { VorwikLogo } from "@/components/VorwikLogo";
import {
  buildSalesWhatsappUrl,
  fetchSalesConfig,
  type SalesWhatsappConfig,
} from "@/lib/salesWhatsapp";

interface PublicPkg {
  code: string;
  name: string;
  tagline: string;
  monthlyPriceUsd?: number;
  maxProperties: number;
  maxRooms: number;
  maxStaff: number;
  features: Record<string, boolean>;
}

export function LivePricingClient() {
  const [packages, setPackages] = useState<PublicPkg[]>([]);
  const [featureCatalog, setFeatureCatalog] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [salesOpen, setSalesOpen] = useState(false);
  const [selectedPkg, setSelectedPkg] = useState("pro");
  const [salesConfig, setSalesConfig] = useState<SalesWhatsappConfig>({
    whatsappNumber: "+94743679332",
    defaultPrompt:
      "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
  });

  useEffect(() => {
    void fetchSalesConfig().then(setSalesConfig);
    fetch(`${API_BASE_URL}/public/packages`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.packages) {
          setPackages(data.packages);
          setFeatureCatalog(data.featureCatalog || {});
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f7f5] text-[#18392b]">
      <header className="border-b border-[#d7e2dc] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <VorwikLogo size={32} />
            <span className="font-bold tracking-tight text-lg">VORWIK</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-medium text-[#18392b]/80 hover:text-[#066839]">
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-[#066839] text-white px-4 py-2 text-sm font-semibold hover:bg-[#0f5132]"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="inline-block rounded-full bg-[#e6f4ec] text-[#066839] px-3 py-1 text-xs font-semibold">
            Zero Commission · Talk With Our Team Before Billing
          </span>
          <h1 className="text-4xl font-bold tracking-tight">
            Transparent Packages Tailored to Your Hotel
          </h1>
          <p className="text-[#18392b]/75 text-base">
            Talk directly with our hospitality team or create your account — we&apos;ll configure your exact room count, local billing terms, and capabilities before going live.
          </p>
        </div>

        {loading && packages.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: "Starter",
                tagline: "Essential front-desk, reservations, housekeeping, and guest billing for independent hotels.",
                badge: "",
                points: [
                  "Visual Tape Chart & Reservations Calendar",
                  "Front Desk Arrivals, Departures & Dirty-Room Gate",
                  "Housekeeping & Maintenance OOO Queues",
                  "Guest Folios, Receipts & Legal Tax Invoice PDFs",
                ],
              },
              {
                name: "Pro",
                tagline: "Complete AI hospitality operations, 0% commission direct booking engine, payroll & live P&L.",
                badge: "Most Popular",
                points: [
                  "Everything in Starter",
                  "0% VORWIK-Commission Direct Booking Website",
                  "AI Passport / ID OCR Check-In & Guest Pulse AI",
                  "Night Audit, Cash Shifts, Staff Payroll & Live Hotel P&L",
                ],
              },
              {
                name: "Collection",
                tagline: "Unified portfolio visibility and multi-property management for hospitality groups.",
                badge: "",
                points: [
                  "Everything in Pro",
                  "Multi-Property Workspace & Portfolio Analytics",
                  "Custom Room & Property Caps",
                  "Cross-Property VIP Guest Recognition & Guided Onboarding",
                ],
              },
            ].map((tier) => (
              <section
                key={tier.name}
                className={`rounded-xl bg-white p-6 flex flex-col justify-between gap-6 ${
                  tier.badge
                    ? "border-2 border-[#066839] shadow-lg"
                    : "border border-[#d7e2dc] shadow-sm"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold">{tier.name}</h2>
                    {tier.badge && (
                      <span className="rounded-full bg-[#066839] text-white px-2.5 py-0.5 text-[11px] font-semibold">
                        {tier.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#18392b]/75 min-h-[42px]">{tier.tagline}</p>
                  <div className="pt-2 border-t border-[#e3ece7]">
                    <div className="text-xl font-bold text-[#066839]">Custom or package quote</div>
                    <p className="text-xs text-[#18392b]/65 mt-0.5">
                      Monthly &amp; annual options tailored to your room count
                    </p>
                  </div>
                  <ul className="space-y-2 pt-2 border-t border-[#e3ece7] text-sm">
                    {tier.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-[#18392b]">
                        <span className="text-[#066839] font-bold">✓</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href={buildSalesWhatsappUrl(salesConfig, { packageName: tier.name })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block w-full text-center rounded-lg py-2.5 text-sm font-semibold ${
                    tier.badge
                      ? "bg-[#066839] text-white hover:bg-[#0f5132]"
                      : "border border-[#066839] text-[#066839] hover:bg-[#eef6f1]"
                  }`}
                >
                  Talk to sales on WhatsApp · {tier.name}
                </a>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {packages.map((pkg) => {
              const isPro = pkg.code === "pro";
              return (
                <section
                  key={pkg.code}
                  className={`rounded-xl bg-white p-6 flex flex-col justify-between gap-6 ${
                    isPro
                      ? "border-2 border-[#066839] shadow-lg"
                      : "border border-[#d7e2dc] shadow-sm"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-bold">{pkg.name}</h2>
                      {isPro && (
                        <span className="rounded-full bg-[#066839] text-white px-2.5 py-0.5 text-[11px] font-semibold">
                          Most Popular
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#18392b]/75 min-h-[42px]">{pkg.tagline}</p>

                    <div className="pt-2 border-t border-[#e3ece7]">
                      <div className="text-xl font-bold text-[#066839]">Custom or package quote</div>
                      <p className="text-xs text-[#18392b]/65 mt-0.5">
                        Monthly &amp; annual options tailored to your room count
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs font-mono text-[#18392b]/80">
                        <span className="rounded bg-[#eef6f1] px-2 py-0.5">
                          Up to {pkg.maxRooms >= 9999 ? "Unlimited" : pkg.maxRooms} rooms
                        </span>
                        <span className="rounded bg-[#eef6f1] px-2 py-0.5">
                          {pkg.maxProperties >= 999 ? "Unlimited" : pkg.maxProperties} propert
                          {pkg.maxProperties === 1 ? "y" : "ies"}
                        </span>
                        <span className="rounded bg-[#eef6f1] px-2 py-0.5">
                          {pkg.maxStaff >= 999 ? "Unlimited" : pkg.maxStaff} staff
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-2 pt-2 border-t border-[#e3ece7] text-sm">
                      <li className="flex items-center gap-2 text-[#066839]">
                        <span>✓</span> Core PMS: Tape Chart, Front Desk, Housekeeping, Guest CRM
                      </li>
                      {Object.entries(featureCatalog).map(([key, label]) => {
                        const enabled = Boolean(pkg.features[key]);
                        return (
                          <li
                            key={key}
                            className={`flex items-start gap-2 ${
                              enabled ? "text-[#18392b]" : "text-[#18392b]/40 line-through"
                            }`}
                          >
                            <span className={enabled ? "text-[#066839] font-bold" : ""}>
                              {enabled ? "✓" : "–"}
                            </span>
                            <span>{label}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <a
                      href={buildSalesWhatsappUrl(salesConfig, {
                        packageName: pkg.name,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`block w-full text-center rounded-lg py-2.5 text-sm font-semibold ${
                        isPro
                          ? "bg-[#066839] text-white hover:bg-[#0f5132]"
                          : "border border-[#066839] text-[#066839] hover:bg-[#eef6f1]"
                      }`}
                    >
                      Talk to sales on WhatsApp · {pkg.name}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPkg(pkg.code);
                        setSalesOpen(true);
                      }}
                      className="w-full text-center text-xs font-medium text-[#18392b]/75 hover:text-[#066839] py-1"
                    >
                      Or submit a callback request →
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      <ContactSalesModal
        open={salesOpen}
        onClose={() => setSalesOpen(false)}
        defaultPackage={selectedPkg}
        sourcePage="/pricing"
      />
    </div>
  );
}
