"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { PosKotPanel } from "@/components/PosKotPanel";
import { apiFetch } from "@/lib/api";

interface BillLineItem {
  ingredientName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
  confidence: number;
  needsVerify: boolean;
}

interface KitchenBillSummary {
  id: string;
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string | null;
  category: string;
  currency: string;
  grandTotal: number;
  entryMode: string;
  aiProvider: string;
  aiConfidence: number;
  postedToStock: boolean;
  postedToPnl: boolean;
}

interface InventoryItem {
  id: string;
  ingredientName: string;
  category: string;
  unit: string;
  currentStock: number;
  minParLevel: number;
  lastUnitCost: number;
  prevUnitCost: number | null;
  priceChangePct: number;
  lastSupplier: string;
  status: "healthy" | "low" | "critical";
}

interface KitchenDashboard {
  currency: string;
  kpis: {
    kitchenSpend30d: number;
    billsCount30d: number;
    totalInventoryItems: number;
    lowStockCount: number;
    wasteCost7d: number;
    wasteQty7d: number;
    priceSpikesCount: number;
  };
  priceSpikes: Array<{
    id: string;
    ingredientName: string;
    supplier: string;
    prevUnitCost: number;
    lastUnitCost: number;
    priceChangePct: number;
    unit: string;
  }>;
}

type ViewKey = "scanner" | "stock" | "pos" | "kot";

export default function KitchenManagementPage() {
  const { selectedProperty, openSalesModal } = useAppContext();
  const { hasFeature } = useBackend();
  const allowed = hasFeature("kitchen_ai");

  const [view, setView] = useState<ViewKey>("scanner");
  const [entryMode, setEntryMode] = useState<"ai_scan" | "manual">("ai_scan");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Dashboard & lists
  const [dash, setDash] = useState<KitchenDashboard | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [bills, setBills] = useState<KitchenBillSummary[]>([]);

  // Bill scanner / form state
  const [receiptPreview, setReceiptPreview] = useState<string>("");
  const [scanning, setScanning] = useState(false);
  const [scanProvider, setScanProvider] = useState("manual");
  const [scanConfidence, setScanConfidence] = useState(1.0);
  const [scanWarning, setScanWarning] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState("Produce & Vegetables");
  const [taxAmount, setTaxAmount] = useState(0);
  const [postToStock, setPostToStock] = useState(true);
  const [postToPnl, setPostToPnl] = useState(true);
  const [items, setItems] = useState<BillLineItem[]>([
    { ingredientName: "", quantity: 1, unit: "kg", unitPrice: 0, lineTotal: 0, confidence: 1, needsVerify: false },
  ]);
  const [posting, setPosting] = useState(false);

  // Stock usage/waste modal
  const [logItem, setLogItem] = useState<InventoryItem | null>(null);
  const [logType, setLogType] = useState<"usage" | "waste">("waste");
  const [logQty, setLogQty] = useState(1);
  const [logReason, setLogReason] = useState("");

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3800);
  };

  const loadKitchen = useCallback(async () => {
    if (!allowed) return;
    const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    try {
      const [d, inv, b] = await Promise.all([
        apiFetch<KitchenDashboard>(`/kitchen/dashboard${pq}`),
        apiFetch<InventoryItem[]>(`/kitchen/inventory${pq}`),
        apiFetch<KitchenBillSummary[]>(`/kitchen/bills${pq}`),
      ]);
      setDash(d);
      setInventory(inv);
      setBills(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Kitchen Intelligence.");
    }
  }, [allowed, selectedProperty.uuid]);

  useEffect(() => {
    loadKitchen();
  }, [loadKitchen]);

  if (!allowed) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold">
          Pro Plan Feature
        </div>
        <h1 className="text-2xl font-bold text-slate-900">VORWIK Kitchen AI &amp; Bill Scanner</h1>
        <p className="text-sm text-slate-600">
          Snap supplier bill photos for AI record extraction, auto-update kitchen stock &amp; Live P&amp;L,
          and catch supplier price spikes automatically.
        </p>
        <button
          type="button"
          onClick={() => openSalesModal("AI Kitchen Management, Supplier Bill Scanner & Stock Watchdog")}
          className="px-5 py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold"
        >
          Upgrade to Unlock Kitchen AI
        </button>
      </div>
    );
  }

  const subtotal = Number(items.reduce((acc, i) => acc + (Number(i.lineTotal) || 0), 0).toFixed(2));
  const grandTotal = Number((subtotal + (Number(taxAmount) || 0)).toFixed(2));
  const currency = dash?.currency || selectedProperty.currencyCode || "USD";

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setScanWarning("");
    setError("");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read receipt file."));
        reader.readAsDataURL(file);
      });
      setReceiptPreview(dataUrl);
      const res = await apiFetch<{
        provider: string;
        overallConfidence: number;
        supplierName: string;
        invoiceNumber: string;
        invoiceDate: string;
        category: string;
        taxAmount: number;
        items: BillLineItem[];
        warning?: string;
      }>("/kitchen/bills/scan", {
        method: "POST",
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type || "image/jpeg",
        }),
      });
      setScanProvider(res.provider);
      setScanConfidence(res.overallConfidence || 0.9);
      if (res.supplierName) setSupplierName(res.supplierName);
      if (res.invoiceNumber) setInvoiceNumber(res.invoiceNumber);
      if (res.invoiceDate) setInvoiceDate(res.invoiceDate);
      if (res.category) setCategory(res.category);
      setTaxAmount(res.taxAmount || 0);
      if (res.items && res.items.length > 0) setItems(res.items);
      if (res.warning) setScanWarning(res.warning);
      if (res.items?.length) notify(`AI extracted ${res.items.length} line item(s) (${Math.round((res.overallConfidence || 0.9) * 100)}% confidence).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI bill scan failed.");
    } finally {
      setScanning(false);
    }
  }

  function updateItem(idx: number, patch: Partial<BillLineItem>) {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if ("quantity" in patch || "unitPrice" in patch) {
          next.lineTotal = Number(((Number(next.quantity) || 0) * (Number(next.unitPrice) || 0)).toFixed(2));
        }
        return next;
      })
    );
  }

  async function handleConfirmBill(e: React.FormEvent) {
    e.preventDefault();
    const validItems = items.filter((i) => i.ingredientName.trim() && i.quantity > 0);
    if (!supplierName.trim()) {
      setError("Please enter a supplier name.");
      return;
    }
    setPosting(true);
    setError("");
    try {
      const res = await apiFetch<{
        postedToPnl: boolean;
        priceSpikesDetected: Array<{ ingredient: string; priceChangePct: number }>;
      }>("/kitchen/bills", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          supplierName: supplierName.trim(),
          invoiceNumber: invoiceNumber.trim(),
          invoiceDate,
          category,
          subtotal,
          taxAmount,
          grandTotal,
          entryMode,
          aiProvider: entryMode === "manual" ? "manual" : scanProvider,
          aiConfidence: entryMode === "manual" ? 1.0 : scanConfidence,
          postToStock,
          postToPnl,
          items: validItems,
        }),
      });
      const spikeMsg = res.priceSpikesDetected?.length
        ? ` ⚠️ ${res.priceSpikesDetected.length} supplier price spike(s) detected!`
        : "";
      notify(`Bill posted to Kitchen Stock${res.postedToPnl ? " & Live P&L" : ""}.${spikeMsg}`);
      setSupplierName("");
      setInvoiceNumber("");
      setReceiptPreview("");
      setItems([{ ingredientName: "", quantity: 1, unit: "kg", unitPrice: 0, lineTotal: 0, confidence: 1, needsVerify: false }]);
      loadKitchen();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post kitchen bill.");
    } finally {
      setPosting(false);
    }
  }

  async function handleLogStock(e: React.FormEvent) {
    e.preventDefault();
    if (!logItem) return;
    try {
      await apiFetch("/kitchen/stock-logs", {
        method: "POST",
        body: JSON.stringify({
          inventoryItemId: logItem.id,
          logType,
          quantity: logQty,
          reason: logReason,
        }),
      });
      setLogItem(null);
      setLogReason("");
      notify(`Logged ${logQty} ${logItem.unit} ${logType} for ${logItem.ingredientName}.`);
      loadKitchen();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log stock update.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kitchen Management &amp; AI Bill Scanner</h1>
          <p className="text-sm text-slate-500">
            Scan supplier bills with AI (or enter manually) to update kitchen inventory, track food waste, and sync Live P&amp;L.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
          <button
            type="button"
            onClick={() => setView("scanner")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              view === "scanner" ? "bg-[#0D3B2E] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            ✨ AI Bill Scanner
          </button>
          <button
            type="button"
            onClick={() => setView("stock")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              view === "stock" ? "bg-[#0D3B2E] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Stock, Waste &amp; Watchdog ({inventory.length})
          </button>
          <button
            type="button"
            onClick={() => setView("pos")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              view === "pos" ? "bg-[#0D3B2E] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Restaurant &amp; Bar POS
          </button>
          <button
            type="button"
            onClick={() => setView("kot")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              view === "kot" ? "bg-[#0D3B2E] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            KOT Display &amp; Recipes
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-2.5 text-sm font-medium text-[#065F46]">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* VIEW 1: AI BILL SCANNER & MANUAL ENTRY */}
      {view === "scanner" && (
        <div className="space-y-6">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setEntryMode("ai_scan")}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${
                entryMode === "ai_scan" ? "bg-[#0D3B2E] text-white" : "text-slate-600"
              }`}
            >
              ✨ Scan Bill with AI (Preferred)
            </button>
            <button
              type="button"
              onClick={() => setEntryMode("manual")}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${
                entryMode === "manual" ? "bg-[#0D3B2E] text-white" : "text-slate-600"
              }`}
            >
              Manual Bill Entry
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 5 cols: Receipt Photo Upload / Preview */}
            {entryMode === "ai_scan" && (
              <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Supplier Receipt / Invoice</h2>
                  {scanProvider !== "manual" && (
                    <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] px-2.5 py-0.5 text-[11px] font-semibold">
                      AI Extracted · {Math.round(scanConfidence * 100)}%
                    </span>
                  )}
                </div>

                <label className="block rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] hover:border-[#0D3B2E] p-6 text-center cursor-pointer transition">
                  {receiptPreview ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={receiptPreview}
                      alt="Uploaded supplier receipt"
                      className="max-h-72 mx-auto rounded-lg object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-6">
                      <span className="w-11 h-11 rounded-full bg-[#ECFDF5] text-[#065F46] flex items-center justify-center">
                        <span className="material-symbols-outlined text-[24px]">receipt_long</span>
                      </span>
                      <span className="text-sm font-semibold text-slate-800">
                        {scanning ? "AI is reading your supplier bill..." : "Upload or snap receipt photo / PDF"}
                      </span>
                      <span className="text-xs text-slate-500">
                        Extracts supplier, items, quantities, unit prices &amp; total automatically
                      </span>
                    </div>
                  )}
                  <input type="file" accept="image/*,.pdf" onChange={handleReceiptUpload} className="sr-only" />
                </label>

                {scanWarning && (
                  <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-3 text-xs text-[#92400E]">
                    {scanWarning}
                  </div>
                )}
              </div>
            )}

            {/* Right 7 cols (or full 12 in manual mode): Verification Form */}
            <form
              onSubmit={handleConfirmBill}
              className={`${entryMode === "ai_scan" ? "lg:col-span-7" : "lg:col-span-12"} rounded-2xl bg-white border border-slate-200 p-5 space-y-4`}
            >
              <h2 className="text-sm font-bold text-slate-900">
                {entryMode === "ai_scan" ? "Verify AI-Extracted Bill Details" : "Enter Kitchen Supplier Bill Manually"}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Supplier Name *</label>
                  <input
                    type="text"
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. Lanka Fresh Produce"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option>Produce &amp; Vegetables</option>
                    <option>Meat &amp; Seafood</option>
                    <option>Dairy &amp; Eggs</option>
                    <option>Dry Goods</option>
                    <option>Beverages</option>
                    <option>Cooking Gas &amp; Fuel</option>
                    <option>Kitchen &amp; F&amp;B Supplies</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Invoice #</label>
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="INV-2026-041"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Invoice Date</label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Line items table */}
              <div className="rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="p-2.5">Ingredient</th>
                      <th className="p-2.5 w-20">Qty</th>
                      <th className="p-2.5 w-20">Unit</th>
                      <th className="p-2.5 w-24">Unit Cost</th>
                      <th className="p-2.5 w-24">Total</th>
                      <th className="p-2.5 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((row, idx) => (
                      <tr key={idx} className={row.needsVerify ? "bg-[#FFFBEB]" : ""}>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.ingredientName}
                            onChange={(e) => updateItem(idx, { ingredientName: e.target.value })}
                            placeholder="Ingredient"
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="0.01"
                            value={row.quantity}
                            onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs tabular-nums"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.unit}
                            onChange={(e) => updateItem(idx, { unit: e.target.value })}
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="0.01"
                            value={row.unitPrice}
                            onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })}
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs tabular-nums"
                          />
                        </td>
                        <td className="p-2 font-semibold tabular-nums text-slate-800">
                          {currency} {row.lineTotal.toFixed(2)}
                        </td>
                        <td className="p-2">
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-red-600"
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { ingredientName: "", quantity: 1, unit: "kg", unitPrice: 0, lineTotal: 0, confidence: 1, needsVerify: false },
                  ])
                }
                className="text-xs font-semibold text-[#0D3B2E] hover:underline"
              >
                + Add Line Item
              </button>

              {/* Totals & Auto-Post Toggles */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={postToStock} onChange={(e) => setPostToStock(e.target.checked)} />
                    <span>Auto-update Kitchen Stock &amp; Price Spike Watchdog</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={postToPnl} onChange={(e) => setPostToPnl(e.target.checked)} />
                    <span>Auto-post to Live Hotel P&amp;L (/expenses)</span>
                  </label>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">Grand Total</div>
                    <div className="text-xl font-bold text-slate-900 tabular-nums">
                      {currency} {grandTotal.toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={posting}
                    className="rounded-xl bg-[#0D3B2E] hover:bg-[#145240] text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                  >
                    {posting ? "Posting..." : "Confirm & Post Record"}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Recent Bills */}
          {bills.length > 0 && (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Recent Kitchen Supplier Bills</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="pb-2">Date</th>
                      <th className="pb-2">Supplier</th>
                      <th className="pb-2">Category</th>
                      <th className="pb-2">Mode</th>
                      <th className="pb-2">Total</th>
                      <th className="pb-2">Synced</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bills.slice(0, 10).map((b) => (
                      <tr key={b.id}>
                        <td className="py-2 text-slate-600 tabular-nums">{b.invoiceDate}</td>
                        <td className="py-2 font-semibold text-slate-900">{b.supplierName}</td>
                        <td className="py-2 text-slate-600">{b.category}</td>
                        <td className="py-2 capitalize text-slate-600">{b.entryMode.replace("_", " ")}</td>
                        <td className="py-2 font-semibold tabular-nums">
                          {b.currency} {b.grandTotal.toFixed(2)}
                        </td>
                        <td className="py-2">
                          <span className="rounded-full bg-[#ECFDF5] text-[#065F46] px-2 py-0.5 text-[11px] font-semibold">
                            {b.postedToPnl ? "Stock + P&L" : "Stock"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: STOCK, WASTE & PRICE SPIKE WATCHDOG */}
      {view === "stock" && dash && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Kitchen Spend (30d)</div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {currency} {dash.kpis.kitchenSpend30d.toFixed(2)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{dash.kpis.billsCount30d} bills recorded</div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Low-Stock Items</div>
              <div className="text-2xl font-bold text-[#92400E] mt-1 tabular-nums">{dash.kpis.lowStockCount}</div>
              <div className="text-xs text-slate-500 mt-1">of {dash.kpis.totalInventoryItems} tracked ingredients</div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Food Waste (7d)</div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {currency} {dash.kpis.wasteCost7d.toFixed(2)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{dash.kpis.wasteQty7d} units logged</div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Price Spikes</div>
              <div className="text-2xl font-bold text-[#B91C1C] mt-1 tabular-nums">{dash.kpis.priceSpikesCount}</div>
              <div className="text-xs text-slate-500 mt-1">Ingredients up &ge;15% vs last bill</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Inventory Table */}
            <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Kitchen Inventory &amp; Par Levels</h2>
              {inventory.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Scan or enter your first supplier bill to populate kitchen stock automatically.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="pb-2">Ingredient</th>
                        <th className="pb-2">In Stock / Par</th>
                        <th className="pb-2">Last Unit Cost</th>
                        <th className="pb-2">Status</th>
                        <th className="pb-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {inventory.map((it) => (
                        <tr key={it.id}>
                          <td className="py-2.5">
                            <div className="font-semibold text-slate-900">{it.ingredientName}</div>
                            <div className="text-[11px] text-slate-500">{it.category}</div>
                          </td>
                          <td className="py-2.5 tabular-nums font-medium">
                            {it.currentStock} / {it.minParLevel} {it.unit}
                          </td>
                          <td className="py-2.5 tabular-nums">
                            {currency} {it.lastUnitCost.toFixed(2)}
                            {it.priceChangePct >= 15 && (
                              <span className="ml-1 text-[10px] font-bold text-[#B91C1C]">+{it.priceChangePct}%</span>
                            )}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                                it.status === "healthy"
                                  ? "bg-[#ECFDF5] text-[#065F46]"
                                  : it.status === "low"
                                    ? "bg-[#FFFBEB] text-[#92400E]"
                                    : "bg-[#FEF2F2] text-[#B91C1C]"
                              }`}
                            >
                              {it.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setLogItem(it);
                                setLogQty(1);
                                setLogType("waste");
                              }}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Log Usage / Waste
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Price Spike Watchdog */}
            <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-[#B91C1C]">trending_up</span>
                <h2 className="text-sm font-bold text-slate-900">Supplier Price Spike Watchdog</h2>
              </div>
              {dash.priceSpikes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No abnormal supplier price jumps (&ge;15%) detected across recent kitchen bills.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {dash.priceSpikes.map((sp) => (
                    <div key={sp.id} className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#B91C1C]">{sp.ingredientName}</span>
                        <span className="rounded-full bg-[#DC2626] text-white px-2 py-0.5 text-[10px] font-bold tabular-nums">
                          +{sp.priceChangePct}%
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-700 tabular-nums">
                        {currency} {sp.prevUnitCost.toFixed(2)} &rarr; {currency} {sp.lastUnitCost.toFixed(2)} / {sp.unit}
                      </div>
                      <div className="text-[11px] text-slate-500">Supplier: {sp.supplier}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3 & 4: RESTAURANT POS, KOT & DISH RECIPES */}
      {(view === "pos" || view === "kot") && (
        <PosKotPanel
          initialSection={view === "kot" ? "kot" : "pos"}
          inventory={inventory}
          onInventoryChanged={loadKitchen}
        />
      )}

      {/* Modal: Log Usage / Waste */}
      <Modal
        open={Boolean(logItem)}
        onClose={() => setLogItem(null)}
        title={`Log Stock ${logItem?.ingredientName || ""}`}
      >
        <form onSubmit={handleLogStock} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
              <select
                value={logType}
                onChange={(e) => setLogType(e.target.value as "usage" | "waste")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="waste">Food Waste / Spoilage</option>
                <option value="usage">Kitchen Daily Usage</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantity ({logItem?.unit})
              </label>
              <input
                type="number"
                step="0.1"
                min={0.1}
                required
                value={logQty}
                onChange={(e) => setLogQty(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Note</label>
            <input
              type="text"
              value={logReason}
              onChange={(e) => setLogReason(e.target.value)}
              placeholder="e.g. Breakfast buffet leftover"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">
            Save Stock Log
          </button>
        </form>
      </Modal>
    </div>
  );
}
