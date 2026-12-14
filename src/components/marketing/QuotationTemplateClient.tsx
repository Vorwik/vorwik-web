"use client";

import React, { useState } from "react";
import { Printer } from "lucide-react";
import { VorwikLogo } from "@/components/VorwikLogo";
import { DraftLegalBanner, TrustDocLayout } from "@/components/marketing/TrustDocLayout";
import { PRODUCT_TRANSPARENCY_LIST, VORWIK_LEGAL_PROFILE } from "@/lib/product-transparency";

const PACKAGE_DEFAULTS = {
  starter: {
    name: "Starter",
    price: "$29 / month (or agreed annual quote)",
    roomsLimit: "Up to 15 rooms · 1 property",
    included: [
      "Core PMS reservations & visual room tape chart",
      "Front desk arrivals/departures, shift logbook, traces & lost-and-found",
      "Housekeeping queue & Maintenance OOO room blocking",
      "Single-window guest folios & legal tax PDF receipts",
      "Role-based staff access & audit log foundation",
    ],
  },
  pro: {
    name: "Pro",
    price: "$79 / month (or agreed annual quote)",
    roomsLimit: "Up to 100 rooms · 1 property",
    included: [
      "Everything in Starter + Split Guest/Corporate Folios & AR Aging",
      "Dedicated hotel website & 0% VORWIK-commission direct booking engine",
      "Two-way RFC 5545 iCal sync (for 1-unit-per-room-type OTA listings)",
      "Night Audit, Cash Shift Drawer, Payroll, Utilities & Live P&L",
      "In-Room QR Concierge, Multilingual Pulse & Dining Buffet Voting",
      "Kitchen stock/POS bills, Linen Tracker & Gemini AI OCR tools (subject to active API quota)",
    ],
  },
  enterprise: {
    name: "Collection / Enterprise",
    price: "$199 / month (or custom multi-property quote)",
    roomsLimit: "Custom room & property caps",
    included: [
      "Everything in Pro across multiple properties under one organization",
      "Multi-property workspace switcher & portfolio analytics",
      "Cross-property guest VIP recognition",
      "Dedicated founder-led onboarding, configuration & staff training",
    ],
  },
} as const;

export function QuotationTemplateClient() {
  const [hotelName, setHotelName] = useState("[Customer Hotel / Villa Legal & Brand Name]");
  const [hotelContact, setHotelContact] = useState("[Customer Owner / Authorized Signatory & Email]");
  const [hotelLocation, setHotelLocation] = useState("[Property City, Country]");
  const [pkgKey, setPkgKey] = useState<keyof typeof PACKAGE_DEFAULTS>("pro");
  const [billingFreq, setBillingFreq] = useState("Monthly (in advance)");
  const [setupFee, setSetupFee] = useState("$0 USD (Standard Guided Onboarding Included)");
  const [customPrice, setCustomPrice] = useState("");

  const pkg = PACKAGE_DEFAULTS[pkgKey];
  const plannedOrExcluded = PRODUCT_TRANSPARENCY_LIST.filter((c) => c.status !== "Available Now");

  return (
    <TrustDocLayout
      label="CUSTOMER QUOTATION & DRAFT AGREEMENT"
      title="Customer Quotation & Service Agreement Template"
      intro="A clear, printable quotation structure used when onboarding independent hotels onto VORWIK PMS."
      badgeText="Reusable Template · Individual Developer Disclosure"
    >
      <DraftLegalBanner title="Draft Contractual Template — Legal Review Required" />

      {/* Interactive Pre-Fill Controls (hidden when printing) */}
      <div className="print:hidden rounded-xl border border-[#cfe2d8] bg-[#f4faf7] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#066839]">
            Customize Template Fields
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="mk-btn mk-btn-marketing text-xs h-9 px-3.5"
          >
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <label className="flex flex-col gap-1">
            <span>Customer Hotel Name</span>
            <input
              value={hotelName}
              onChange={(e) => setHotelName(e.target.value)}
              className="rounded border border-[#cfe2d8] bg-white px-2.5 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Customer Signatory &amp; Email</span>
            <input
              value={hotelContact}
              onChange={(e) => setHotelContact(e.target.value)}
              className="rounded border border-[#cfe2d8] bg-white px-2.5 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Property Location</span>
            <input
              value={hotelLocation}
              onChange={(e) => setHotelLocation(e.target.value)}
              className="rounded border border-[#cfe2d8] bg-white px-2.5 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Selected Package</span>
            <select
              value={pkgKey}
              onChange={(e) => setPkgKey(e.target.value as keyof typeof PACKAGE_DEFAULTS)}
              className="rounded border border-[#cfe2d8] bg-white px-2.5 py-1.5"
            >
              <option value="starter">Starter</option>
              <option value="pro">Pro</option>
              <option value="enterprise">Collection / Enterprise</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span>Billing Frequency</span>
            <input
              value={billingFreq}
              onChange={(e) => setBillingFreq(e.target.value)}
              className="rounded border border-[#cfe2d8] bg-white px-2.5 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Setup / Onboarding Fee (optional override)</span>
            <input
              value={setupFee}
              onChange={(e) => setSetupFee(e.target.value)}
              className="rounded border border-[#cfe2d8] bg-white px-2.5 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
            <span>Negotiated Subscription Price (leave blank for standard package rate)</span>
            <input
              placeholder={pkg.price}
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              className="rounded border border-[#cfe2d8] bg-white px-2.5 py-1.5"
            />
          </label>
        </div>
      </div>

      {/* Printable Quotation Header */}
      <div className="border-b border-[#cfe2d8] pb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <VorwikLogo size={38} />
          <div>
            <div className="text-lg font-bold text-[#141f1a]">VORWIK PMS</div>
            <div className="text-xs text-[#465850]">{VORWIK_LEGAL_PROFILE.tagline} · {VORWIK_LEGAL_PROFILE.website}</div>
          </div>
        </div>
        <div className="text-xs sm:text-right text-[#465850]">
          <div className="font-semibold text-[#141f1a]">SOFTWARE QUOTATION &amp; DRAFT SERVICE AGREEMENT</div>
          <div>Quote Validity: 14 Calendar Days from Issuance</div>
          <div>Date: {new Date().toISOString().slice(0, 10)}</div>
        </div>
      </div>

      {/* Provider vs Customer Details */}
      <div className="grid sm:grid-cols-2 gap-4 text-xs">
        <div className="rounded-lg border border-[#cfe2d8] p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#066839]">Service Provider (Individual)</div>
          <div className="font-semibold text-[#141f1a]">{VORWIK_LEGAL_PROFILE.founderName} (operating VORWIK PMS)</div>
          <p className="text-[#465850]">
            Independent Software Developer, Sri Lanka. Note: VORWIK is an early-stage independent software venture and is not currently an incorporated company.
          </p>
          <div>Sales: {VORWIK_LEGAL_PROFILE.salesEmail} · Support: {VORWIK_LEGAL_PROFILE.supportEmail}</div>
        </div>
        <div className="rounded-lg border border-[#cfe2d8] p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#066839]">Customer Hotel</div>
          <div className="font-semibold text-[#141f1a]">{hotelName}</div>
          <div>{hotelLocation}</div>
          <div className="text-[#465850]">{hotelContact}</div>
        </div>
      </div>

      {/* Package & Pricing Summary */}
      <div className="rounded-lg border border-[#cfe2d8] overflow-hidden text-xs">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#ebf5f0] text-[#141f1a]">
            <tr>
              <th className="p-3 font-semibold">Item</th>
              <th className="p-3 font-semibold">Agreed Scope / Terms</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e3f0ea]">
            <tr>
              <td className="p-3 font-medium">Selected Subscription Package</td>
              <td className="p-3">{pkg.name}</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">Room &amp; Property Cap</td>
              <td className="p-3">{pkg.roomsLimit}</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">Subscription Price</td>
              <td className="p-3 font-semibold text-[#066839]">{customPrice.trim() || pkg.price}</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">Billing Frequency</td>
              <td className="p-3">{billingFreq}</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">Setup / Onboarding Fee</td>
              <td className="p-3">{setupFee}</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">Payment Terms</td>
              <td className="p-3">Payable prior to tenant activation/renewal via bank transfer or agreed invoice. Third-party bank or payment gateway fees (if any) are borne separately by Customer.</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Included vs Excluded */}
      <div className="grid sm:grid-cols-2 gap-5 text-xs">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#066839]">Included Features (Available Now)</h3>
          <ul className="list-disc pl-5 space-y-1.5 text-[#2d3e36]">
            {pkg.included.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#9a3412]">Excluded / Limited-Availability Scope</h3>
          <ul className="list-disc pl-5 space-y-1.5 text-[#465850]">
            {plannedOrExcluded.map((item) => (
              <li key={item.capability}>
                <strong>{item.capability} ({item.status}):</strong> {item.notes}
              </li>
            ))}
            <li>Hardware door-key encoders (Salto / ASSA ABLOY) and external accounting ERP bridges (Xero / QuickBooks) are excluded; CSV/PDF exports are provided.</li>
          </ul>
        </div>
      </div>

      {/* Cancellation & Support */}
      <div className="grid sm:grid-cols-2 gap-4 text-xs border-t border-[#cfe2d8] pt-4">
        <div>
          <h3 className="font-semibold text-[#141f1a] mb-1">Cancellation Conditions</h3>
          <p className="text-[#465850]">
            Cancel by written email at least 7 days prior to renewal. Active access remains until period end; post-termination export window is 30 days. Subject to VORWIK Refund &amp; Cancellation Policy.
          </p>
        </div>
        <div>
          <h3 className="font-semibold text-[#141f1a] mb-1">Support Arrangements</h3>
          <p className="text-[#465850]">
            Direct onboarding walkthrough, setup support, and bug resolution via {VORWIK_LEGAL_PROFILE.supportEmail} and WhatsApp. No guaranteed contractual 24/7 phone SLA or custom automated PITR SLA is implied.
          </p>
        </div>
      </div>

      {/* Agreement Acceptance Block */}
      <div className="rounded-lg border border-[#cfe2d8] bg-[#f4faf7] p-5 space-y-4 text-xs">
        <div className="font-semibold text-[#141f1a]">Agreement Acceptance (Subject to Legal Review Draft Terms)</div>
        <p className="text-[#465850]">
          By signing below or confirming acceptance via work email, both parties acknowledge the package scope, room limits, exclusions (including iCal vs native OTA XML limits), and individual provider status stated above.
        </p>
        <div className="grid sm:grid-cols-2 gap-6 pt-4">
          <div className="border-t border-[#86a395] pt-2 space-y-1">
            <div className="font-semibold text-[#141f1a]">For Customer Hotel</div>
            <div className="text-[#465850]">Name / Title: ____________________________</div>
            <div className="text-[#465850]">Signature &amp; Date: _______________________</div>
          </div>
          <div className="border-t border-[#86a395] pt-2 space-y-1">
            <div className="font-semibold text-[#141f1a]">Service Provider ({VORWIK_LEGAL_PROFILE.founderName})</div>
            <div className="text-[#465850]">Individual Developer · VORWIK PMS</div>
            <div className="text-[#465850]">Signature &amp; Date: _______________________</div>
          </div>
        </div>
      </div>
    </TrustDocLayout>
  );
}
