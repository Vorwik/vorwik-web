"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { FinanceNav, formatMoney } from "@/components/FinanceNav";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface StockItem {
  id: string;
  sku: string;
  itemName: string;
  category: string;
  unit: string;
  storageLocation: string;
  currentStock: number;
  minParLevel: number;
  lastUnitCost: number;
  stockValuation: number;
  expiryDate: string | null;
  alertStatus: string;
}

interface StockMovement {
  id: string;
  ingredientName: string;
  movementType: string;
  quantityDelta: number;
  unit: string;
  stockBefore: number;
  stockAfter: number;
  storageLocation: string;
  referenceCode: string;
  reason: string;
  actorEmail: string;
  createdAt: string;
}

export default function FinanceInventoryPage() {
  const { selectedProperty } = useAppContext();
  const [tab, setTab] = useState<"overview" | "movements" | "alerts">("overview");
  const [storeFilter, setStoreFilter] = useState("All");
  const [stores, setStores] = useState<string[]>([]);
  const [items, setItems] = useState<StockItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adjItem, setAdjItem] = useState<StockItem | null>(null);
  const [adjForm, setAdjForm] = useState({ movementType: "adjustment", quantityDelta: "", reason: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (storeFilter !== "All") qs.set("storage_location", storeFilter);
      if (tab === "alerts") qs.set("alert_only", "true");
      const [invData, movData] = await Promise.all([
        apiFetch<{ storageLocations: string[]; items: StockItem[] }>(`/finance/inventory?${qs.toString()}`),
        apiFetch<StockMovement[]>("/fnb/stock-movements"),
      ]);
      setStores(invData.storageLocations || []);
      setItems(invData.items || []);
      setMovements(movData || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed loading inventory");
    } finally {
      setLoading(false);
    }
  }, [storeFilter, tab]);

  useEffect(() => {
    load();
  }, [load, selectedProperty.uuid]);

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjItem) return;
    try {
      await apiFetch("/fnb/stock-adjustments", {
        method: "POST",
        body: JSON.stringify({
          inventoryItemId: adjItem.id,
          movementType: adjForm.movementType,
          quantityDelta: Number(adjForm.quantityDelta),
          reason: adjForm.reason,
        }),
      });
      setAdjItem(null);
      setAdjForm({ movementType: "adjustment", quantityDelta: "", reason: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stock adjustment failed");
    }
  };

  const curr = selectedProperty.currencyCode || "USD";

  return (
    <div className="space-y-5">
      <FinanceNav subtitle="Unified property-wide stock overview (Kitchen, Bar, Housekeeping, Maintenance, General Stores), GRN additions & alerts." />

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex gap-1.5">
          <button onClick={() => setTab("overview")} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === "overview" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>Stock Overview</button>
          <button onClick={() => setTab("movements")} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === "movements" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>Stock Movements ({movements.length})</button>
          <button onClick={() => setTab("alerts")} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === "alerts" ? "bg-rose-700 text-white" : "bg-slate-100 text-slate-700"}`}>Stock Alerts</button>
        </div>
        <select value={storeFilter} onChange={(e) => setStoreFilter(e.target.value)} className="rounded-xl border px-3 py-1.5 text-xs font-semibold">
          <option value="All">All Storage Locations</option>
          {stores.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">Loading inventory...</p>
      ) : tab === "movements" ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b text-slate-500">
                <tr><th className="py-2">Time</th><th className="py-2">Item</th><th className="py-2">Type</th><th className="py-2">Location</th><th className="py-2 text-right">Delta</th><th className="py-2 text-right">After</th><th className="py-2">Ref / Reason</th></tr>
              </thead>
              <tbody className="divide-y">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 text-slate-500">{m.createdAt?.slice(0, 16)}</td>
                    <td className="py-2 font-semibold">{m.ingredientName}</td>
                    <td className="py-2 uppercase">{m.movementType}</td>
                    <td className="py-2">{m.storageLocation}</td>
                    <td className={`py-2 text-right font-bold ${m.quantityDelta >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta} {m.unit}</td>
                    <td className="py-2 text-right">{m.stockAfter} {m.unit}</td>
                    <td className="py-2 text-slate-600">{m.referenceCode ? `${m.referenceCode} • ` : ""}{m.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No inventory items match the selected filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b text-slate-500">
                  <tr><th className="py-2">Item</th><th className="py-2">Store Location</th><th className="py-2 text-right">In Stock</th><th className="py-2 text-right">Min Par</th><th className="py-2 text-right">Valuation</th><th className="py-2">Alert</th><th className="py-2 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2"><p className="font-semibold text-slate-900">{it.itemName}</p><p className="text-[11px] text-slate-500">{it.category} {it.sku ? `• ${it.sku}` : ""}</p></td>
                      <td className="py-2">{it.storageLocation}</td>
                      <td className="py-2 text-right font-bold">{it.currentStock} {it.unit}</td>
                      <td className="py-2 text-right">{it.minParLevel} {it.unit}</td>
                      <td className="py-2 text-right">{formatMoney(it.stockValuation, curr)}</td>
                      <td className="py-2">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${it.alertStatus === "out_of_stock" ? "bg-rose-100 text-rose-800" : it.alertStatus === "low" || it.alertStatus === "expiring" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                          {it.alertStatus}
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        <button onClick={() => setAdjItem(it)} className="rounded-lg border px-2 py-1 font-semibold">Adjust</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {adjItem && (
        <Modal open={Boolean(adjItem)} title={`Adjust Stock — ${adjItem.itemName}`} onClose={() => setAdjItem(null)}>
          <form onSubmit={submitAdjustment} className="space-y-3">
            <select value={adjForm.movementType} onChange={(e) => setAdjForm({ ...adjForm, movementType: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
              <option value="adjustment">Audit / Count Adjustment (+/-)</option>
              <option value="waste">Spoilage / Waste</option>
              <option value="transfer">Inter-Store Transfer</option>
            </select>
            <input required type="number" step="0.01" value={adjForm.quantityDelta} onChange={(e) => setAdjForm({ ...adjForm, quantityDelta: e.target.value })} placeholder={`Quantity Delta (${adjItem.unit})`} className="w-full rounded-xl border px-3 py-2 text-sm" />
            <input required minLength={3} value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} placeholder="Mandatory reason" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdjItem(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">Save Movement</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
