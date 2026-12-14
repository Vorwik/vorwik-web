"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { EmeraldUpgradeAdBanner } from "@/components/PlanUpgradeBanner";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";
import { openWhatsAppLink } from "@/lib/whatsapp";

interface LinenItem {
  id: string;
  itemName: string;
  category: string;
  totalStock: number;
  inHouseClean: number;
  inHouseDirty: number;
  atLaundry: number;
  damagedLost: number;
  replacementCost: number;
}

interface LaundryBatch {
  id: string;
  batchCode: string;
  vendorName: string;
  vendorPhone: string;
  sentDate: string | null;
  status: "sent" | "partial_return" | "returned";
  itemsSent: Array<{ linenItemId: string; itemName: string; qty: number }>;
  itemsReturned?: Array<{ linenItemId: string; itemName: string; returnedQty: number }>;
  totalSentQty: number;
  totalReturnedQty: number;
  discrepancyCount: number;
  laundryCost: number;
}

export function LinenLaundryPanel() {
  const { selectedProperty, openSalesModal } = useAppContext();
  const { hasFeature, isSuperadmin, entitlements } = useBackend();
  const linenEnabled = isSuperadmin || hasFeature("linen_tracker");
  const [linen, setLinen] = useState<LinenItem[]>([]);
  const [batches, setBatches] = useState<LaundryBatch[]>([]);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Add Linen modal
  const [addOpen, setAddOpen] = useState(false);
  const [lName, setLName] = useState("");
  const [lCat, setLCat] = useState("Bedding");
  const [lClean, setLClean] = useState("30");
  const [lDirty, setLDirty] = useState("10");

  // Send Laundry modal
  const [sendOpen, setSendOpen] = useState(false);
  const [vendorName, setVendorName] = useState("");
  const [vendorPhone, setVendorPhone] = useState("");
  const [sendQtys, setSendQtys] = useState<Record<string, number>>({});

  // Receive Laundry modal
  const [receiveBatch, setReceiveBatch] = useState<LaundryBatch | null>(null);
  const [retQtys, setRetQtys] = useState<Record<string, number>>({});

  // Edit Laundry Batch modal
  const [editBatch, setEditBatch] = useState<LaundryBatch | null>(null);
  const [editVendorName, setEditVendorName] = useState("");
  const [editVendorPhone, setEditVendorPhone] = useState("");
  const [editQtys, setEditQtys] = useState<Record<string, number>>({});

  function openBatchWhatsApp(b: LaundryBatch) {
    const itemsSummary = b.itemsSent.map((x) => `• ${x.itemName}: ${x.qty} pcs`).join("\n");
    let msg = "";
    if (b.status === "sent") {
      msg = [
        `*${selectedProperty.name} — Laundry Dispatch (${b.batchCode})*`,
        `Vendor: ${b.vendorName}`,
        ``,
        `*Items Sent (${b.totalSentQty} pcs):*`,
        itemsSummary,
        ``,
        `Please confirm pickup & expected return time.`,
      ].join("\n");
    } else {
      const retMap = new Map((b.itemsReturned || []).map((r) => [r.linenItemId, r.returnedQty]));
      const returnLines = b.itemsSent
        .map((x) => {
          const ret = retMap.get(x.linenItemId) ?? 0;
          const diff = x.qty - ret;
          return `• ${x.itemName}: ${ret}/${x.qty} returned${diff > 0 ? ` (⚠️ ${diff} missing)` : " ✓"}`;
        })
        .join("\n");
      msg = [
        `*${selectedProperty.name} — Laundry Return Confirmation (${b.batchCode})*`,
        `Vendor: ${b.vendorName}`,
        `Sent: ${b.totalSentQty} pcs · Returned: ${b.totalReturnedQty} pcs${
          b.discrepancyCount > 0 ? ` · Missing: ${b.discrepancyCount} pcs` : " (Complete)"
        }`,
        ``,
        returnLines,
      ].join("\n");
    }
    openWhatsAppLink(b.vendorPhone, msg, `${b.vendorName} (${b.batchCode})`);
  }

  function openEditBatchModal(b: LaundryBatch) {
    setEditBatch(b);
    setEditVendorName(b.vendorName);
    setEditVendorPhone(b.vendorPhone || "");
    const init: Record<string, number> = {};
    b.itemsSent.forEach((x) => {
      init[x.linenItemId] = x.qty;
    });
    setEditQtys(init);
  }

  async function submitEditBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!editBatch) return;
    setError("");
    const payload: Record<string, unknown> = {
      vendorName: editVendorName.trim(),
      vendorPhone: editVendorPhone.trim(),
    };
    if (editBatch.status === "sent") {
      const lines = linen
        .filter((x) => (editQtys[x.id] || 0) > 0)
        .map((x) => ({ linenItemId: x.id, itemName: x.itemName, qty: editQtys[x.id] }));
      if (lines.length === 0) {
        setError("Batch must have at least one linen item with quantity > 0.");
        return;
      }
      payload.items = lines;
    }
    try {
      await apiFetch(`/housekeeping/laundry-batches/${editBatch.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setEditBatch(null);
      notify(`Updated laundry batch ${editBatch.batchCode}.`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update laundry batch.");
    }
  }

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3500);
  };

  const loadAll = useCallback(async () => {
    if (!linenEnabled) return;
    const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    try {
      const [li, ba] = await Promise.all([
        apiFetch<LinenItem[]>(`/housekeeping/linen${pq}`),
        apiFetch<LaundryBatch[]>(`/housekeeping/laundry-batches${pq}`),
      ]);
      setLinen(li);
      setBatches(ba);
    } catch {
      /* ignore */
    }
  }, [selectedProperty.uuid, linenEnabled]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function submitLinen(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/housekeeping/linen", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          itemName: lName,
          category: lCat,
          inHouseClean: Number(lClean) || 0,
          inHouseDirty: Number(lDirty) || 0,
        }),
      });
      setAddOpen(false);
      setLName("");
      notify("Linen item saved.");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save linen item.");
    }
  }

  async function submitSendBatch(e: React.FormEvent) {
    e.preventDefault();
    const overflow = linen.find((x) => (sendQtys[x.id] || 0) > x.inHouseDirty);
    if (overflow) {
      setError(`Cannot send ${sendQtys[overflow.id]} ${overflow.itemName} — only ${overflow.inHouseDirty} dirty available.`);
      return;
    }
    const lines = linen
      .filter((x) => (sendQtys[x.id] || 0) > 0)
      .map((x) => ({ linenItemId: x.id, itemName: x.itemName, qty: Math.min(x.inHouseDirty, sendQtys[x.id]) }));
    if (lines.length === 0) {
      setError("Enter quantity > 0 for at least one linen item with dirty stock.");
      return;
    }
    setError("");
    try {
      const res = await apiFetch<{ batchCode: string; whatsappUrl: string }>("/housekeeping/laundry-batches", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          vendorName,
          vendorPhone,
          items: lines,
        }),
      });
      setSendOpen(false);
      setSendQtys({});
      notify(`Laundry batch ${res.batchCode} dispatched!`);
      const itemsSummary = lines.map((x) => `• ${x.itemName}: ${x.qty} pcs`).join("\n");
      const totalSent = lines.reduce((acc, x) => acc + x.qty, 0);
      openWhatsAppLink(
        vendorPhone,
        [
          `*${selectedProperty.name} — Laundry Dispatch (${res.batchCode})*`,
          `Vendor: ${vendorName}`,
          ``,
          `*Items Sent (${totalSent} pcs):*`,
          itemsSummary,
          ``,
          `Please confirm pickup & expected return time.`,
        ].join("\n"),
        `${vendorName} (${res.batchCode})`
      );
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not dispatch laundry batch.");
    }
  }

  async function submitReceive(e: React.FormEvent) {
    e.preventDefault();
    if (!receiveBatch) return;
    try {
      const res = await apiFetch<{ discrepancyCount: number; status: string }>(
        `/housekeeping/laundry-batches/${receiveBatch.id}/receive`,
        {
          method: "POST",
          body: JSON.stringify({
            itemsReturned: receiveBatch.itemsSent.map((x) => ({
              linenItemId: x.linenItemId,
              itemName: x.itemName,
              returnedQty: retQtys[x.linenItemId] ?? x.qty,
            })),
          }),
        }
      );
      setReceiveBatch(null);
      notify(
        res.discrepancyCount > 0
          ? `Received with ⚠️ ${res.discrepancyCount} missing piece(s) flagged!`
          : "All linen pieces returned & clean stock updated."
      );
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record return.");
    }
  }

  if (!linenEnabled) {
    return (
      <div className="mt-6">
        <EmeraldUpgradeAdBanner
          tier="pro"
          featureName="Linen Stock & Laundry Vendor Tracker"
          propertyName={selectedProperty.name}
          currentPlan={entitlements?.packageName ?? "Starter"}
          compact
          description="Prevent linen shortages and missing towels with batch tracking, clean/dirty/at-laundry counts, and 1-click WhatsApp vendor dispatch."
          bullets={[
            "Live Clean, Dirty, At-Laundry & Lost/Damaged stock ledger",
            "WhatsApp itemized laundry dispatch & return shortage alerts",
            "Editable sent batches with automatic inventory reconciliation",
            "Stop laundry vendor losses and per-item replacement shrinkage",
          ]}
          onRequestUpgrade={() => openSalesModal("Linen Stock & Laundry Vendor Tracker")}
        />
      </div>
    );
  }

  return (
    <section className="mt-6 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Linen Stock &amp; Laundry Vendor Tracker</h2>
          <p className="text-xs text-slate-500">
            Track clean, dirty, at-laundry, and missing linen pieces—stops laundry vendor shortages &amp; towel loss.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setAddOpen(true)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
            + Add Linen Item
          </button>
          <button type="button" onClick={() => setSendOpen(true)} className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold">
            Send Laundry Batch
          </button>
        </div>
      </div>

      {toast && <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs text-[#065F46]">{toast}</div>}
      {error && <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#B91C1C]">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Stock Table */}
        <div className="rounded-xl border border-slate-200 p-4 space-y-2">
          <h3 className="text-xs font-bold text-slate-700 uppercase">In-House &amp; At-Laundry Stock</h3>
          {linen.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No linen items configured yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="pb-2">Linen</th>
                  <th className="pb-2">Clean</th>
                  <th className="pb-2">Dirty</th>
                  <th className="pb-2">Laundry</th>
                  <th className="pb-2">Lost/Dmg</th>
                  <th className="pb-2 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {linen.map((x) => (
                  <tr key={x.id}>
                    <td className="py-2 font-semibold text-slate-900">{x.itemName}</td>
                    <td className="py-2 text-emerald-700 font-semibold tabular-nums">{x.inHouseClean}</td>
                    <td className="py-2 text-amber-700 tabular-nums">{x.inHouseDirty}</td>
                    <td className="py-2 text-sky-700 font-semibold tabular-nums">{x.atLaundry}</td>
                    <td className="py-2 text-red-700 font-semibold tabular-nums">{x.damagedLost}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setLName(x.itemName);
                          setLCat(x.category || "Bedding");
                          setLClean(String(x.inHouseClean));
                          setLDirty(String(x.inHouseDirty));
                          setAddOpen(true);
                        }}
                        className="text-[11px] font-semibold text-[#0D3B2E] hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Batches */}
        <div className="rounded-xl border border-slate-200 p-4 space-y-2">
          <h3 className="text-xs font-bold text-slate-700 uppercase">Laundry Vendor Batches</h3>
          {batches.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No laundry batches sent yet.</p>
          ) : (
            <div className="space-y-2">
              {batches.map((b) => (
                <div key={b.id} className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700">{b.batchCode}</span>
                      <span className="text-xs font-semibold text-slate-900">{b.vendorName}</span>
                      {b.discrepancyCount > 0 && (
                        <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[10px] font-bold">
                          -{b.discrepancyCount} missing
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Sent: {b.totalSentQty} pcs · Returned: {b.totalReturnedQty} pcs · Status: {b.status}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openBatchWhatsApp(b)}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 text-xs font-semibold text-emerald-800"
                    >
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditBatchModal(b)}
                      className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Edit
                    </button>
                    {b.status === "sent" && (
                      <button
                        type="button"
                        onClick={() => {
                          setReceiveBatch(b);
                          const init: Record<string, number> = {};
                          b.itemsSent.forEach((x) => {
                            init[x.linenItemId] = x.qty;
                          });
                          setRetQtys(init);
                        }}
                        className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold"
                      >
                        Receive &amp; Count
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Add Linen */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add / Update Linen Stock">
        <form onSubmit={submitLinen} className="space-y-3">
          <input type="text" required value={lName} onChange={(e) => setLName(e.target.value)} placeholder="e.g. King Bedsheet, Bath Towel, Pool Towel" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-3 gap-2">
            <select value={lCat} onChange={(e) => setLCat(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-2 text-xs">
              <option>Bedding</option>
              <option>Bath</option>
              <option>Pool &amp; Spa</option>
              <option>Dining</option>
            </select>
            <input type="number" min={0} value={lClean} onChange={(e) => setLClean(e.target.value)} placeholder="Clean" className="rounded-lg border border-slate-300 px-2 py-2 text-xs" />
            <input type="number" min={0} value={lDirty} onChange={(e) => setLDirty(e.target.value)} placeholder="Dirty" className="rounded-lg border border-slate-300 px-2 py-2 text-xs" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Save Linen Item</button>
        </form>
      </Modal>

      {/* Modal: Send Laundry */}
      <Modal open={sendOpen} onClose={() => setSendOpen(false)} title="Send Laundry Batch to Vendor">
        <form onSubmit={submitSendBatch} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input type="text" required value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Laundry Vendor Name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={vendorPhone} onChange={(e) => setVendorPhone(e.target.value)} placeholder="WhatsApp # (opt)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="space-y-2 max-h-52 overflow-y-auto">
            {linen.map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-2 text-xs border-b border-slate-100 pb-1.5">
                <span className={`font-medium ${x.inHouseDirty === 0 ? "text-slate-400" : "text-slate-800"}`}>
                  {x.itemName}{" "}
                  <span className="text-[11px] font-mono text-slate-500">(Dirty: {x.inHouseDirty})</span>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {x.inHouseDirty > 0 && (
                    <button
                      type="button"
                      onClick={() => setSendQtys({ ...sendQtys, [x.id]: x.inHouseDirty })}
                      className="rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                    >
                      Max
                    </button>
                  )}
                  <input
                    type="number"
                    min={0}
                    max={x.inHouseDirty}
                    disabled={x.inHouseDirty === 0}
                    value={Math.min(x.inHouseDirty, sendQtys[x.id] || 0)}
                    onChange={(e) => {
                      const raw = Number(e.target.value) || 0;
                      const clamped = Math.min(x.inHouseDirty, Math.max(0, raw));
                      setSendQtys({ ...sendQtys, [x.id]: clamped });
                    }}
                    className="w-20 rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>
            ))}
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Dispatch Batch &amp; Open WhatsApp</button>
        </form>
      </Modal>

      {/* Modal: Receive & Count */}
      <Modal open={Boolean(receiveBatch)} onClose={() => setReceiveBatch(null)} title={`Receive Batch ${receiveBatch?.batchCode || ""}`}>
        <form onSubmit={submitReceive} className="space-y-3">
          <p className="text-xs text-slate-600">Enter exact returned count per item. Any shortfall is automatically flagged as a vendor discrepancy.</p>
          {receiveBatch?.itemsSent.map((x) => (
            <div key={x.linenItemId} className="flex items-center justify-between text-xs border-b border-slate-100 pb-1.5">
              <span>{x.itemName} (Sent: {x.qty})</span>
              <input
                type="number"
                min={0}
                max={x.qty}
                value={Math.min(x.qty, retQtys[x.linenItemId] ?? x.qty)}
                onChange={(e) => {
                  const raw = Number(e.target.value) || 0;
                  const clamped = Math.min(x.qty, Math.max(0, raw));
                  setRetQtys({ ...retQtys, [x.linenItemId]: clamped });
                }}
                className="w-20 rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right"
              />
            </div>
          ))}
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Confirm Return Count</button>
        </form>
      </Modal>

      {/* Modal: Edit Laundry Batch */}
      <Modal
        open={Boolean(editBatch)}
        onClose={() => setEditBatch(null)}
        title={`Edit Batch ${editBatch?.batchCode || ""}`}
        subtitle={
          editBatch?.status === "sent"
            ? "Adjust vendor details or item quantities (cannot exceed available dirty stock)"
            : "Update vendor name or WhatsApp number for this completed batch"
        }
      >
        <form onSubmit={submitEditBatch} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-600">Laundry Vendor</span>
              <input
                type="text"
                required
                value={editVendorName}
                onChange={(e) => setEditVendorName(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-600">Vendor WhatsApp #</span>
              <input
                type="text"
                value={editVendorPhone}
                onChange={(e) => setEditVendorPhone(e.target.value)}
                placeholder="+94 77 123 4567"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </label>
          </div>
          {editBatch?.status === "sent" && (
            <div className="space-y-2 max-h-52 overflow-y-auto pt-1">
              <div className="text-[11px] font-semibold text-slate-600">Item Quantities</div>
              {linen.map((x) => {
                const origQty = editBatch.itemsSent.find((i) => i.linenItemId === x.id)?.qty || 0;
                const maxAllowed = origQty + x.inHouseDirty;
                return (
                  <div key={x.id} className="flex items-center justify-between gap-2 text-xs border-b border-slate-100 pb-1.5">
                    <span className="font-medium text-slate-800">
                      {x.itemName}{" "}
                      <span className="text-[11px] font-mono text-slate-500">(Max: {maxAllowed})</span>
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={maxAllowed}
                      disabled={maxAllowed === 0}
                      value={Math.min(maxAllowed, editQtys[x.id] ?? origQty)}
                      onChange={(e) => {
                        const raw = Number(e.target.value) || 0;
                        const clamped = Math.min(maxAllowed, Math.max(0, raw));
                        setEditQtys({ ...editQtys, [x.id]: clamped });
                      }}
                      className="w-20 rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right disabled:bg-slate-100"
                    />
                  </div>
                );
              })}
            </div>
          )}
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">
            Save Batch Changes
          </button>
        </form>
      </Modal>
    </section>
  );
}
