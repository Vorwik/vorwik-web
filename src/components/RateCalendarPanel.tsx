"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface CalendarRoomType {
  id: string;
  code: string;
  name: string;
  baseRate: number;
  minRateFloor: number;
  maxRateCeiling: number;
}

interface CalendarCell {
  overrideRate: number | null;
  minStay: number;
  isCta: boolean;
  isStopSell: boolean;
  notes: string;
}

interface RateCalendarResponse {
  propertyId: string;
  startDate: string;
  endDate: string;
  dates: string[];
  roomTypes: CalendarRoomType[];
  cells: Record<string, CalendarCell>;
}

interface MealPlanItem {
  id: string;
  code: string;
  name: string;
  description: string;
  adultSupplement: number;
  childSupplement: number;
}

interface CorporateAccountItem {
  id: string;
  companyName: string;
  contractCode: string;
  discountPct: number;
  fixedRateOverride: number | null;
  creditLimit: number;
  paymentTermsDays: number;
  billingEmail: string;
  contactPhone: string;
}

export function RateCalendarPanel({ onUpdated }: { onUpdated?: () => void }) {
  const { selectedProperty } = useAppContext();
  const currency = selectedProperty.currencyCode || "USD";
  const propQuery = selectedProperty.uuid ? `property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";

  const [tab, setTab] = useState<"calendar" | "meals" | "corporate">("calendar");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [calendar, setCalendar] = useState<RateCalendarResponse | null>(null);
  const [mealPlans, setMealPlans] = useState<MealPlanItem[]>([]);
  const [corporateAccounts, setCorporateAccounts] = useState<CorporateAccountItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Bulk Restriction Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bkRtId, setBkRtId] = useState("");
  const [bkStart, setBkStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [bkEnd, setBkEnd] = useState(() =>
    new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10)
  );
  const [bkRate, setBkRate] = useState("");
  const [bkClearRate, setBkClearRate] = useState(false);
  const [bkMinStay, setBkMinStay] = useState("1");
  const [bkCta, setBkCta] = useState(false);
  const [bkStopSell, setBkStopSell] = useState(false);
  const [bkNotes, setBkNotes] = useState("");

  // Meal Plan Form
  const [mpCode, setMpCode] = useState("AI");
  const [mpName, setMpName] = useState("");
  const [mpDesc, setMpDesc] = useState("");
  const [mpAdultSupp, setMpAdultSupp] = useState("45");
  const [mpChildSupp, setMpChildSupp] = useState("22");

  // Corporate Account Form
  const [corpName, setCorpName] = useState("");
  const [corpCode, setCorpCode] = useState("");
  const [corpDisc, setCorpDisc] = useState("15");
  const [corpFixed, setCorpFixed] = useState("");
  const [corpLimit, setCorpLimit] = useState("5000");
  const [corpTerms, setCorpTerms] = useState("30");
  const [corpEmail, setCorpEmail] = useState("");
  const [corpPhone, setCorpPhone] = useState("");

  const loadData = useCallback(async () => {
    try {
      const pq = propQuery ? `&${propQuery}` : "";
      const pqFirst = propQuery ? `?${propQuery}` : "";
      const [cal, mps, corps] = await Promise.all([
        apiFetch<RateCalendarResponse>(`/rate-calendar?start=${encodeURIComponent(startDate)}&days=14${pq}`),
        apiFetch<MealPlanItem[]>(`/meal-plans${pqFirst}`),
        apiFetch<CorporateAccountItem[]>(`/corporate-accounts${pqFirst}`),
      ]);
      setCalendar(cal);
      setMealPlans(mps);
      setCorporateAccounts(corps);
      if (!bkRtId && cal.roomTypes.length > 0) setBkRtId(cal.roomTypes[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load revenue controls");
    }
  }, [propQuery, startDate, bkRtId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const shiftWindow = (deltaDays: number) => {
    const dt = new Date(`${startDate}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + deltaDays);
    setStartDate(dt.toISOString().slice(0, 10));
  };

  const openCellModal = (rt: CalendarRoomType, d: string, cell?: CalendarCell) => {
    setBkRtId(rt.id);
    setBkStart(d);
    setBkEnd(d);
    setBkRate(cell?.overrideRate !== null && cell?.overrideRate !== undefined ? String(cell.overrideRate) : "");
    setBkClearRate(false);
    setBkMinStay(String(cell?.minStay ?? 1));
    setBkCta(Boolean(cell?.isCta));
    setBkStopSell(Boolean(cell?.isStopSell));
    setBkNotes(cell?.notes || "");
    setError(null);
    setBulkOpen(true);
  };

  const handleSaveBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRt = bkRtId || calendar?.roomTypes[0]?.id;
    if (!targetRt) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ daysUpdated: number }>("/rate-calendar/bulk", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          roomTypeId: targetRt,
          startDate: bkStart,
          endDate: bkEnd,
          overrideRate: bkClearRate || !bkRate.trim() ? null : Number(bkRate),
          clearOverrideRate: bkClearRate,
          minStay: Number(bkMinStay) || 1,
          isCta: bkCta,
          isStopSell: bkStopSell,
          notes: bkNotes.trim(),
        }),
      });
      setBulkOpen(false);
      await loadData();
      onUpdated?.();
      setNotice(`Updated ${res.daysUpdated} date cell(s) in the Rate & Restriction Calendar.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update rate calendar");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMealPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/meal-plans", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          code: mpCode.trim().toUpperCase(),
          name: mpName.trim(),
          description: mpDesc.trim(),
          adultSupplement: Number(mpAdultSupp) || 0,
          childSupplement: Number(mpChildSupp) || 0,
        }),
      });
      setMpCode("");
      setMpName("");
      setMpDesc("");
      await loadData();
      setNotice("Saved meal plan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save meal plan");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMealPlan = async (id: string) => {
    setError(null);
    try {
      await apiFetch(`/meal-plans/${id}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove meal plan");
    }
  };

  const handleSaveCorp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/corporate-accounts", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          companyName: corpName.trim(),
          contractCode: corpCode.trim().toUpperCase(),
          discountPct: Number(corpDisc) || 0,
          fixedRateOverride: corpFixed.trim() ? Number(corpFixed) : null,
          creditLimit: Number(corpLimit) || 5000,
          paymentTermsDays: Number(corpTerms) || 30,
          billingEmail: corpEmail.trim(),
          contactPhone: corpPhone.trim(),
        }),
      });
      setCorpName("");
      setCorpCode("");
      setCorpFixed("");
      setCorpEmail("");
      setCorpPhone("");
      await loadData();
      setNotice("Saved corporate contract account.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save corporate account");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCorp = async (id: string) => {
    setError(null);
    try {
      await apiFetch(`/corporate-accounts/${id}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove corporate account");
    }
  };

  return (
    <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface">
            Revenue Controls: Rate Matrix, Restrictions, Meal Plans &amp; Corporate Contracts
          </h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Click any date cell to set bulk rate overrides (checked against room-type min/max guardrails), Minimum Stay, CTA, or Stop-Sell.
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-lg bg-light-surface-container-low p-1 border border-light-outline-variant">
          {(
            [
              ["calendar", "14-Day Rate Matrix"],
              ["meals", `Meal Plans (${mealPlans.length})`],
              ["corporate", `Corporate Contracts (${corporateAccounts.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-md font-label text-label-sm transition-colors ${
                tab === id
                  ? "bg-light-primary text-light-on-primary"
                  : "text-light-on-surface-variant hover:text-light-on-surface"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded border border-success/40 bg-success-container/40 px-3 py-2 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-3 py-2 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {tab === "calendar" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftWindow(-7)}
                className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm hover:bg-light-surface-container-low"
              >
                ← Prev 7d
              </button>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 font-mono text-mono-sm"
              />
              <button
                type="button"
                onClick={() => shiftWindow(7)}
                className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm hover:bg-light-surface-container-low"
              >
                Next 7d →
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setBulkOpen(true);
              }}
              className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-label-sm hover:opacity-90"
            >
              + Bulk Edit Range
            </button>
          </div>

          {!calendar || calendar.roomTypes.length === 0 ? (
            <p className="text-body-sm text-light-on-surface-variant py-4">
              No active room types found. Create room types on the Rooms page first.
            </p>
          ) : (
            <div className="overflow-x-auto border border-light-outline-variant rounded-lg">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="sticky left-0 z-10 bg-light-surface-container-low px-3 py-2 font-label text-label-sm min-w-[180px] border-r border-light-outline-variant">
                      Room Type &amp; Guardrails
                    </th>
                    {calendar.dates.map((d) => {
                      const dt = new Date(`${d}T00:00:00Z`);
                      const isWknd = dt.getUTCDay() === 5 || dt.getUTCDay() === 6;
                      return (
                        <th
                          key={d}
                          className={`px-2 py-2 text-center font-mono text-[11px] min-w-[82px] border-r border-light-outline-variant/60 ${
                            isWknd ? "bg-amber-50/70 text-amber-900" : "text-light-on-surface-variant"
                          }`}
                        >
                          <div>{dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</div>
                          <div>{d.slice(5)}</div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {calendar.roomTypes.map((rt) => (
                    <tr key={rt.id}>
                      <td className="sticky left-0 z-10 bg-light-surface-container-lowest px-3 py-2 border-r border-light-outline-variant">
                        <div className="font-label text-label-sm text-light-on-surface">{rt.name}</div>
                        <div className="font-mono text-[11px] text-light-on-surface-variant">
                          Base {currency} {rt.baseRate.toFixed(0)} · Floor {rt.minRateFloor.toFixed(0)} / Ceil {rt.maxRateCeiling.toFixed(0)}
                        </div>
                      </td>
                      {calendar.dates.map((d) => {
                        const cell = calendar.cells[`${rt.id}:${d}`];
                        const price = cell?.overrideRate ?? rt.baseRate;
                        const isOverridden = cell?.overrideRate !== null && cell?.overrideRate !== undefined;
                        return (
                          <td key={d} className="p-1 border-r border-light-outline-variant/60 align-top">
                            <button
                              type="button"
                              onClick={() => openCellModal(rt, d, cell)}
                              className={`w-full rounded px-1.5 py-1.5 text-center transition-colors border ${
                                cell?.isStopSell
                                  ? "bg-red-50 border-red-300 text-red-900"
                                  : cell?.isCta
                                    ? "bg-amber-50 border-amber-300 text-amber-900"
                                    : isOverridden
                                      ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                                      : "bg-light-surface-container-low/50 border-transparent hover:border-light-outline-variant"
                              }`}
                            >
                              <div className="font-mono text-[12px] font-semibold">
                                {price.toFixed(0)}
                              </div>
                              <div className="flex flex-wrap justify-center gap-0.5 mt-0.5">
                                {cell && cell.minStay > 1 && (
                                  <span className="rounded bg-slate-200 px-1 text-[9px] font-mono text-slate-800">
                                    {cell.minStay}N+
                                  </span>
                                )}
                                {cell?.isCta && (
                                  <span className="rounded bg-amber-200 px-1 text-[9px] font-semibold text-amber-950">
                                    CTA
                                  </span>
                                )}
                                {cell?.isStopSell && (
                                  <span className="rounded bg-red-600 px-1 text-[9px] font-semibold text-white">
                                    STOP
                                  </span>
                                )}
                              </div>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "meals" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleSaveMealPlan} className="space-y-3 rounded-lg bg-light-surface-container-low p-4 border border-light-outline-variant">
            <h3 className="font-label text-label-md">Add / Update Meal Plan</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Code (e.g. RO, BB, HB, FB, AI)"
                value={mpCode}
                onChange={(e) => setMpCode(e.target.value.toUpperCase())}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <input
                required
                placeholder="Name (e.g. All Inclusive)"
                value={mpName}
                onChange={(e) => setMpName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-light-on-surface-variant">Adult Supplement / Night ({currency})</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={mpAdultSupp}
                  onChange={(e) => setMpAdultSupp(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-light-on-surface-variant">Child Supplement / Night ({currency})</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={mpChildSupp}
                  onChange={(e) => setMpChildSupp(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
            </div>
            <input
              placeholder="Included meals description"
              value={mpDesc}
              onChange={(e) => setMpDesc(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm disabled:opacity-50"
            >
              Save Meal Plan
            </button>
          </form>

          <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
            {mealPlans.map((mp) => (
              <div key={mp.id} className="p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-label text-label-md">
                    <span className="font-mono text-light-primary mr-2">{mp.code}</span>
                    {mp.name}
                  </div>
                  <div className="text-body-sm text-light-on-surface-variant">
                    +{currency} {mp.adultSupplement.toFixed(2)} adult / +{currency} {mp.childSupplement.toFixed(2)} child · {mp.description}
                  </div>
                </div>
                {mp.code !== "RO" && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMealPlan(mp.id)}
                    className="text-label-sm text-light-error hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "corporate" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleSaveCorp} className="space-y-3 rounded-lg bg-light-surface-container-low p-4 border border-light-outline-variant">
            <h3 className="font-label text-label-md">Add / Update Corporate Contract</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Company Name (e.g. Dialog Axiata)"
                value={corpName}
                onChange={(e) => setCorpName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <input
                required
                placeholder="Contract Code (e.g. DIALOG26)"
                value={corpCode}
                onChange={(e) => setCorpCode(e.target.value.toUpperCase())}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-light-on-surface-variant">Negotiated Discount (%)</span>
                <input
                  type="number"
                  min="0"
                  max="90"
                  step="0.5"
                  value={corpDisc}
                  onChange={(e) => setCorpDisc(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-light-on-surface-variant">Fixed Rate Override (optional)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Leave blank for %"
                  value={corpFixed}
                  onChange={(e) => setCorpFixed(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-light-on-surface-variant">Credit Limit ({currency})</span>
                <input
                  type="number"
                  min="0"
                  value={corpLimit}
                  onChange={(e) => setCorpLimit(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-light-on-surface-variant">Payment Terms (Days)</span>
                <input
                  type="number"
                  min="0"
                  max="180"
                  value={corpTerms}
                  onChange={(e) => setCorpTerms(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <input
                type="email"
                placeholder="Billing email"
                value={corpEmail}
                onChange={(e) => setCorpEmail(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <input
                placeholder="Contact phone"
                value={corpPhone}
                onChange={(e) => setCorpPhone(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm disabled:opacity-50"
            >
              Save Corporate Contract
            </button>
          </form>

          <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
            {corporateAccounts.length === 0 ? (
              <p className="p-4 text-body-sm text-light-on-surface-variant">
                No corporate accounts configured yet. Add negotiated company rates for City Ledger billing.
              </p>
            ) : (
              corporateAccounts.map((ca) => (
                <div key={ca.id} className="p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-label text-label-md">
                      {ca.companyName}{" "}
                      <span className="font-mono text-light-primary ml-1">({ca.contractCode})</span>
                    </div>
                    <div className="text-body-sm text-light-on-surface-variant">
                      {ca.fixedRateOverride !== null
                        ? `Fixed ${currency} ${ca.fixedRateOverride.toFixed(2)}/nt`
                        : `${ca.discountPct}% contract discount`}{" "}
                      · Limit {currency} {ca.creditLimit.toFixed(0)} · Net {ca.paymentTermsDays}d
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCorp(ca.id)}
                    className="text-label-sm text-light-error hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title="Bulk Rate Override & Stay Restrictions">
        <form onSubmit={handleSaveBulk} className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Room Type</span>
            <select
              value={bkRtId}
              onChange={(e) => setBkRtId(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
            >
              {calendar?.roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name} (Guardrail: {currency} {rt.minRateFloor.toFixed(0)}–{rt.maxRateCeiling.toFixed(0)})
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Start Date</span>
              <input
                type="date"
                required
                value={bkStart}
                onChange={(e) => setBkStart(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">End Date (Inclusive)</span>
              <input
                type="date"
                required
                value={bkEnd}
                onChange={(e) => setBkEnd(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Override Rate ({currency}, optional)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={bkClearRate}
                placeholder="Keep base / plan rate"
                value={bkRate}
                onChange={(e) => setBkRate(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-sm disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Minimum Stay (Nights)</span>
              <input
                type="number"
                min="1"
                max="30"
                value={bkMinStay}
                onChange={(e) => setBkMinStay(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-body-sm">
              <input type="checkbox" checked={bkCta} onChange={(e) => setBkCta(e.target.checked)} />
              <span>Closed to Arrival (CTA)</span>
            </label>
            <label className="flex items-center gap-2 text-body-sm text-light-error">
              <input type="checkbox" checked={bkStopSell} onChange={(e) => setBkStopSell(e.target.checked)} />
              <span>Stop-Sell (Block new bookings)</span>
            </label>
            <label className="flex items-center gap-2 text-body-sm">
              <input type="checkbox" checked={bkClearRate} onChange={(e) => setBkClearRate(e.target.checked)} />
              <span>Clear rate override</span>
            </label>
          </div>
          <input
            placeholder="Optional restriction note (e.g. Kandy Perahera peak)"
            value={bkNotes}
            onChange={(e) => setBkNotes(e.target.value)}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-50"
            >
              {busy ? "Applying..." : "Apply to Date Range"}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
