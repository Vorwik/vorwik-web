"use client";

import React, { useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { HolidayPricingRadarPanel } from "@/components/OwnerWowPanels";
import { RateCalendarPanel } from "@/components/RateCalendarPanel";
import { apiFetch } from "@/lib/api";

interface RoomTypeItem {
  id: string;
  name: string;
  category?: string;
  baseRate: number;
}

function formatCategoryPrefix(cat?: string) {
  if (cat === "villa") return "[Villa] ";
  if (cat === "dormitory_hall") return "[Dorm Hall] ";
  if (cat === "dormitory_bed") return "[Dorm Bed] ";
  return "";
}

interface RatePlanItem {
  id: string;
  roomTypeId: string | null;
  roomTypeName: string;
  name: string;
  startDate: string;
  endDate: string;
  daysOfWeek: number[];
  modifierType: "fixed" | "percent" | "delta";
  modifierValue: number;
  minNights: number;
  priority: number;
}

interface PromoItem {
  id: string;
  code: string;
  description: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  validFrom: string | null;
  validTo: string | null;
  maxUses: number | null;
  currentUses: number;
}

interface QuoteResult {
  currencyCode: string;
  roomTypeName: string;
  nights: number;
  nightlyBreakdown: { date: string; baseRate: number; effectiveRate: number; appliedPlan: string | null }[];
  roomSubtotal: number;
  discountAmount: number;
  promoApplied: string | null;
  serviceChargeAmount: number;
  taxAmount: number;
  totalAmount: number;
  taxMode: string;
}

const DOW_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function RatesAndPromosPage() {
  const { selectedProperty } = useAppContext();
  const currency = selectedProperty.currencyCode || "USD";

  const { data: roomTypes } = useServiceData<RoomTypeItem[]>("/room-types", []);
  const { data: ratePlans, reload: reloadPlans } = useServiceData<RatePlanItem[]>("/rate-plans", []);
  const { data: promos, reload: reloadPromos } = useServiceData<PromoItem[]>("/promo-codes", []);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Rate Plan form
  const [rpName, setRpName] = useState("");
  const [rpTypeId, setRpTypeId] = useState("");
  const [rpStart, setRpStart] = useState(new Date().toISOString().slice(0, 10));
  const [rpEnd, setRpEnd] = useState("2027-12-31");
  const [rpDays, setRpDays] = useState<number[]>([4, 5]); // Fri + Sat default weekend rule
  const [rpModType, setRpModType] = useState<"percent" | "fixed" | "delta">("percent");
  const [rpModVal, setRpModVal] = useState("20");

  // Promo form
  const [prCode, setPrCode] = useState("");
  const [prDesc, setPrDesc] = useState("");
  const [prType, setPrType] = useState<"percent" | "fixed">("percent");
  const [prVal, setPrVal] = useState("10");

  // Live Quote Simulator
  const [simTypeId, setSimTypeId] = useState("");
  const [simCheckIn, setSimCheckIn] = useState(new Date().toISOString().slice(0, 10));
  const [simCheckOut, setSimCheckOut] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [simPromo, setSimPromo] = useState("");
  const [quote, setQuote] = useState<QuoteResult | null>(null);

  const toggleDay = (d: number) => {
    setRpDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/rate-plans", {
        method: "POST",
        body: JSON.stringify({
          name: rpName.trim(),
          roomTypeId: rpTypeId || null,
          startDate: rpStart,
          endDate: rpEnd,
          daysOfWeek: rpDays.length > 0 ? rpDays : [0, 1, 2, 3, 4, 5, 6],
          modifierType: rpModType,
          modifierValue: Number(rpModVal),
          minNights: 1,
          priority: 10,
        }),
      });
      setRpName("");
      await reloadPlans();
      setNotice("Seasonal / weekend rate rule saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save rate plan");
    }
  };

  const handleDeletePlan = async (id: string) => {
    await apiFetch(`/rate-plans/${id}`, { method: "DELETE" });
    await reloadPlans();
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/promo-codes", {
        method: "POST",
        body: JSON.stringify({
          code: prCode.trim().toUpperCase(),
          description: prDesc.trim(),
          discountType: prType,
          discountValue: Number(prVal),
        }),
      });
      setPrCode("");
      setPrDesc("");
      await reloadPromos();
      setNotice("Promo code created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save promo code");
    }
  };

  const handleDeletePromo = async (id: string) => {
    await apiFetch(`/promo-codes/${id}`, { method: "DELETE" });
    await reloadPromos();
  };

  const handleSimulateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetType = simTypeId || roomTypes[0]?.id;
    if (!targetType) return;
    setError(null);
    try {
      const res = await apiFetch<QuoteResult>("/rate-plans/quote", {
        method: "POST",
        body: JSON.stringify({
          roomTypeId: targetType,
          checkIn: simCheckIn,
          checkOut: simCheckOut,
          promoCode: simPromo.trim() || null,
        }),
      });
      setQuote(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not simulate quote");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-headline-sm text-light-on-surface">
          Seasonal Rates, Weekend Pricing & Promo Codes
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Configure dynamic pricing rules for {selectedProperty.name} ({currency} · {selectedProperty.taxMode} tax {selectedProperty.taxRatePct}%).
        </p>
      </div>

      {notice && (
        <div className="rounded border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      <HolidayPricingRadarPanel existingPlans={ratePlans} onRateCreated={reloadPlans} />

      <RateCalendarPanel onUpdated={reloadPlans} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Rate Plans */}
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
          <h2 className="font-headline text-title-md">Seasonal & Weekend Rate Plans</h2>
          <form onSubmit={handleCreatePlan} className="space-y-3 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Rule name (e.g. Weekend Surge)"
                value={rpName}
                onChange={(e) => setRpName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <select
                value={rpTypeId}
                onChange={(e) => setRpTypeId(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="">All Room Types</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {formatCategoryPrefix(rt.category)}{rt.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={rpStart}
                onChange={(e) => setRpStart(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <input
                type="date"
                required
                value={rpEnd}
                onChange={(e) => setRpEnd(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <select
                value={rpModType}
                onChange={(e) => setRpModType(e.target.value as "percent" | "fixed" | "delta")}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="percent">% Adjustment (+20 or -15)</option>
                <option value="fixed">Fixed Nightly Rate ({currency})</option>
                <option value="delta">Flat Amount (+/- {currency})</option>
              </select>
              <input
                type="number"
                step="0.01"
                required
                value={rpModVal}
                onChange={(e) => setRpModVal(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DOW_LABELS.map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  className={`px-2.5 py-1 rounded text-label-sm font-label border ${
                    rpDays.includes(idx)
                      ? "bg-light-primary text-light-on-primary border-light-primary"
                      : "bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              + Add Rate Plan
            </button>
          </form>

          <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
            {ratePlans.length === 0 ? (
              <p className="p-4 text-body-sm text-light-on-surface-variant">
                No seasonal/weekend rules yet. Rooms currently price at their Base Rate.
              </p>
            ) : (
              ratePlans.map((rp) => (
                <div key={rp.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-label text-label-md">{rp.name}</div>
                    <div className="text-body-sm text-light-on-surface-variant">
                      {rp.roomTypeName} · {rp.startDate} → {rp.endDate} ·{" "}
                      {rp.modifierType === "percent"
                        ? `${rp.modifierValue >= 0 ? "+" : ""}${rp.modifierValue}%`
                        : rp.modifierType === "fixed"
                        ? `${currency} ${rp.modifierValue.toFixed(2)} fixed`
                        : `${rp.modifierValue >= 0 ? "+" : ""}${currency} ${rp.modifierValue.toFixed(2)}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePlan(rp.id)}
                    className="text-label-sm font-label text-light-error hover:underline"
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Promo Codes + Live Quote Simulator */}
        <div className="space-y-6">
          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
            <h2 className="font-headline text-title-md">Direct Booking Promo Codes</h2>
            <form onSubmit={handleCreatePromo} className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant">
              <input
                required
                placeholder="Code (e.g. DIRECT10)"
                value={prCode}
                onChange={(e) => setPrCode(e.target.value.toUpperCase())}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <input
                placeholder="Description"
                value={prDesc}
                onChange={(e) => setPrDesc(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <select
                value={prType}
                onChange={(e) => setPrType(e.target.value as "percent" | "fixed")}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="percent">Percentage Off (%)</option>
                <option value="fixed">Fixed Discount ({currency})</option>
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={prVal}
                onChange={(e) => setPrVal(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <button
                type="submit"
                className="sm:col-span-2 rounded bg-light-primary text-light-on-primary py-2 font-label text-label-md"
              >
                + Create Promo Code
              </button>
            </form>

            <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
              {promos.length === 0 ? (
                <p className="p-4 text-body-sm text-light-on-surface-variant">No promo codes active.</p>
              ) : (
                promos.map((p) => (
                  <div key={p.id} className="p-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-mono-md font-semibold text-light-primary mr-2">
                        {p.code}
                      </span>
                      <span className="text-body-sm">
                        {p.discountType === "percent"
                          ? `${p.discountValue}% off`
                          : `${currency} ${p.discountValue.toFixed(2)} off`}
                      </span>
                      {p.description && (
                        <span className="text-body-sm text-light-on-surface-variant ml-2">
                          · {p.description}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePromo(p.id)}
                      className="text-label-sm font-label text-light-error hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Live Dynamic Quote Simulator */}
          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
            <h2 className="font-headline text-title-md">Live Decimal Rate & Tax Simulator</h2>
            <form onSubmit={handleSimulateQuote} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={simTypeId || roomTypes[0]?.id || ""}
                onChange={(e) => setSimTypeId(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {formatCategoryPrefix(rt.category)}{rt.name} ({currency} {rt.baseRate}/nt)
                  </option>
                ))}
              </select>
              <input
                placeholder="Promo code (optional)"
                value={simPromo}
                onChange={(e) => setSimPromo(e.target.value.toUpperCase())}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <input
                type="date"
                value={simCheckIn}
                onChange={(e) => setSimCheckIn(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <input
                type="date"
                value={simCheckOut}
                onChange={(e) => setSimCheckOut(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <button
                type="submit"
                disabled={roomTypes.length === 0}
                className="sm:col-span-2 rounded border border-light-primary text-light-primary hover:bg-light-primary-container/30 py-2 font-label text-label-md disabled:opacity-50"
              >
                Calculate Night-by-Night Quote
              </button>
            </form>

            {quote && (
              <div className="rounded-lg bg-light-surface-container-low p-4 space-y-2 text-body-sm">
                <div className="font-label text-label-md">
                  {quote.roomTypeName} · {quote.nights} nights ({quote.taxMode} tax)
                </div>
                <div className="space-y-1 border-y border-light-outline-variant py-2">
                  {quote.nightlyBreakdown.map((n) => (
                    <div key={n.date} className="flex justify-between font-mono text-mono-sm">
                      <span>
                        {n.date} {n.appliedPlan ? `(${n.appliedPlan})` : ""}
                      </span>
                      <span>
                        {quote.currencyCode} {n.effectiveRate.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
                {quote.discountAmount > 0 && (
                  <div className="flex justify-between text-success">
                    <span>Promo ({quote.promoApplied})</span>
                    <span>-{quote.currencyCode} {quote.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                {quote.serviceChargeAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Service Charge</span>
                    <span>{quote.currencyCode} {quote.serviceChargeAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Tax ({quote.taxMode})</span>
                  <span>{quote.currencyCode} {quote.taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-headline text-title-md pt-1 border-t border-light-outline-variant">
                  <span>Grand Total</span>
                  <span>
                    {quote.currencyCode} {quote.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
