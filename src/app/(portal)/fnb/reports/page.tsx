"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { collectSettledErrors } from "@/lib/fnbRealtime";

interface ReportsPayload {
  currency: string;
  salesByOutlet: Array<{ outletName: string; ordersCount: number; revenue: number; discounts: number; taxes: number; serviceCharges: number; refunds: number }>;
  salesBySource: Array<{ source: string; count: number; revenue: number }>;
  topProducts: Array<{ itemName: string; qtySold: number; revenue: number }>;
  salesByPaymentMethod: Array<{ paymentMethod: string; txCount: number; totalCollected: number }>;
  preparationPerformance: Array<{ ticketKind: string; ticketCount: number; delayedCount: number; avgPrepMinutes: number }>;
  inventoryCosting: { estimatedConsumptionCost: number; recordedWasteCost: number; costDisclaimer: string };
}

interface PromotionRow {
  id: string;
  code: string;
  name: string;
  promoType: string;
  discountValue: number;
  startTime: string;
  endTime: string;
}

export default function FnbReportsAndPromosPage() {
  const { selectedProperty } = useAppContext();
  const propId = selectedProperty.uuid;

  const [report, setReport] = useState<ReportsPayload | null>(null);
  const [promos, setPromos] = useState<PromotionRow[]>([]);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [ptype, setPtype] = useState<"percentage" | "fixed" | "happy_hour" | "staff_discount">("happy_hour");
  const [val, setVal] = useState("20");
  const [stTime, setStTime] = useState("17:00");
  const [edTime, setEdTime] = useState("19:00");
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!propId) return;
    const results = await Promise.allSettled([
      apiFetch<ReportsPayload>("/fnb/reports/overview", { propertyId: propId }),
      apiFetch<PromotionRow[]>("/fnb/promotions", { propertyId: propId }),
    ]);
    const [repR, prR] = results;
    if (repR.status === "fulfilled") setReport(repR.value);
    if (prR.status === "fulfilled") setPromos(prR.value);
    setError(collectSettledErrors(results, "Failed to load F&B analytics"));
  }, [propId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const curr = report?.currency || selectedProperty.currencyCode || "USD";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-headline-sm">F&amp;B Reports, Analytics &amp; Happy Hours</h1>
        <p className="text-body-md text-light-on-surface-variant">
          Authoritative outlet performance, KOT/BOT prep-time metrics, estimated food cost vs waste, and promotional schedules.
        </p>
      </div>

      {toast && <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-950">✓ {toast}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sales by Outlet */}
        <section className="rounded-xl border bg-white p-5 space-y-3">
          <h2 className="font-headline text-title-md">Sales &amp; Tax Breakdown by Outlet</h2>
          <div className="divide-y text-xs">
            {(report?.salesByOutlet || []).map((o) => (
              <div key={o.outletName} className="py-2.5 flex justify-between">
                <div>
                  <div className="font-bold text-sm">{o.outletName}</div>
                  <div className="text-light-on-surface-variant">
                    {o.ordersCount} orders · Disc {curr} {o.discounts.toFixed(2)} · Tax {curr} {o.taxes.toFixed(2)}
                  </div>
                </div>
                <div className="font-mono font-bold text-sm">{curr} {o.revenue.toFixed(2)}</div>
              </div>
            ))}
          </div>
        </section>

        {/* KOT/BOT Prep Performance & Inventory Costing */}
        <section className="rounded-xl border bg-white p-5 space-y-3">
          <h2 className="font-headline text-title-md">KOT / BOT Performance &amp; Food Costing</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {(report?.preparationPerformance || []).map((p) => (
              <div key={p.ticketKind} className="rounded-lg bg-light-surface-container-low p-3">
                <div className="font-bold">{p.ticketKind} Avg Prep</div>
                <div className="font-mono text-lg font-bold">{p.avgPrepMinutes} min</div>
                <div className="text-light-on-surface-variant">{p.ticketCount} tickets · {p.delayedCount} delayed</div>
              </div>
            ))}
          </div>
          {report?.inventoryCosting && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-xs space-y-1">
              <div className="font-mono font-bold">
                Estimated Consumption: {curr} {report.inventoryCosting.estimatedConsumptionCost.toFixed(2)} · Recorded Waste: {curr} {report.inventoryCosting.recordedWasteCost.toFixed(2)}
              </div>
              <div className="text-light-on-surface-variant">{report.inventoryCosting.costDisclaimer}</div>
            </div>
          )}
        </section>
      </div>

      {/* Promotions & Happy Hours */}
      <section className="rounded-xl border bg-white p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiFetch("/fnb/promotions", {
                method: "POST",
                propertyId: propId,
                body: JSON.stringify({
                  code: code.trim().toUpperCase(),
                  name: name.trim(),
                  promoType: ptype,
                  discountValue: Number(val) || 0,
                  startTime: ptype === "happy_hour" ? stTime : "",
                  endTime: ptype === "happy_hour" ? edTime : "",
                }),
              });
              setCode("");
              setName("");
              setToast("Promotion saved.");
              await loadAll();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Failed");
            }
          }}
          className="space-y-2.5 text-xs bg-light-surface-container-low p-4 rounded-lg"
        >
          <div className="font-bold text-sm">Create Promotion / Happy Hour</div>
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="Code (e.g. HAPPY20)" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="rounded border bg-white px-2.5 py-2 font-mono" />
            <input required placeholder="Name (Sunset Happy Hour)" value={name} onChange={(e) => setName(e.target.value)} className="rounded border bg-white px-2.5 py-2" />
            <select value={ptype} onChange={(e) => setPtype(e.target.value as typeof ptype)} className="rounded border bg-white px-2 py-2">
              <option value="happy_hour">Happy Hour Window (%)</option>
              <option value="percentage">Percentage Discount (%)</option>
              <option value="fixed">Fixed Amount ({curr})</option>
              <option value="staff_discount">Staff Discount (%)</option>
            </select>
            <input type="number" step="0.01" value={val} onChange={(e) => setVal(e.target.value)} className="rounded border bg-white px-2 py-2 font-mono" />
            {ptype === "happy_hour" && (
              <>
                <input value={stTime} onChange={(e) => setStTime(e.target.value)} placeholder="17:00" className="rounded border bg-white px-2 py-1.5 font-mono" />
                <input value={edTime} onChange={(e) => setEdTime(e.target.value)} placeholder="19:00" className="rounded border bg-white px-2 py-1.5 font-mono" />
              </>
            )}
          </div>
          <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">+ Save Promotion</button>
        </form>

        <div className="divide-y text-xs">
          {promos.map((p) => (
            <div key={p.id} className="py-2.5 flex justify-between items-center">
              <div>
                <span className="font-mono font-bold text-light-primary mr-2">{p.code}</span>
                <span className="font-semibold">{p.name}</span>
                <div className="text-light-on-surface-variant">
                  {p.promoType} · Value {p.discountValue} {p.startTime ? `(${p.startTime}–${p.endTime})` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/fnb/promotions/${p.id}`, { method: "DELETE", propertyId: propId });
                  await loadAll();
                }}
                className="text-red-600 hover:underline font-semibold"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
