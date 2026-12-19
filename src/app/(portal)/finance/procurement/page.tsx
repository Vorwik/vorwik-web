"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { FinanceNav, formatMoney } from "@/components/FinanceNav";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface Supplier {
  id: string;
  supplierCode: string;
  name: string;
  category: string;
  contactName: string;
  phone: string;
  email: string;
  taxNumber: string;
  externalAccountingId: string;
  accountingCode: string;
  paymentTerms: string;
  defaultCurrency: string;
}

interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string | null;
  supplierName: string;
  department: string;
  destinationLocation: string;
  orderDate: string | null;
  expectedDeliveryDate: string | null;
  currency: string;
  subtotal: number;
  totalCost: number;
  status: string;
  items: Array<{ inventoryItemId: string; itemName: string; unit: string; quantity: number; unitPrice: number; receivedQty?: number; acceptedQty?: number }>;
  notes: string;
  createdBy: string;
  approvedBy: string;
}

interface GrnSummary {
  id: string;
  grnNumber: string;
  purchaseOrderId: string;
  poNumber: string;
  supplierName: string;
  destinationLocation: string;
  deliveryNoteNo: string;
  supplierInvoiceRef: string;
  deliveryDate: string | null;
  status: string;
  receivedBy: string;
}

interface InventoryItemOpt {
  id: string;
  itemName: string;
  unit: string;
  lastUnitCost: number;
  storageLocation: string;
}

const SUPPLIER_CATS = ["Food", "Beverage", "Housekeeping", "Maintenance", "Laundry", "General"];
const STORES = ["Main Kitchen", "Bar", "Housekeeping Store", "Maintenance Store", "General Store"];

export default function FinanceProcurementPage() {
  const { selectedProperty } = useAppContext();
  const { hasPermission } = useBackend();
  const [tab, setTab] = useState<"pos" | "suppliers" | "grns">("pos");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [grns, setGrns] = useState<GrnSummary[]>([]);
  const [invItems, setInvItems] = useState<InventoryItemOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [supModal, setSupModal] = useState(false);
  const [supDetail, setSupDetail] = useState<{ supplier: Supplier; purchaseOrders: PurchaseOrder[]; goodsReceived: GrnSummary[]; expenses: Array<{ code: string; title: string; amount: number; paymentStatus: string }> } | null>(null);
  const [poModal, setPoModal] = useState(false);
  const [receivePo, setReceivePo] = useState<PurchaseOrder | null>(null);
  const [grnDetail, setGrnDetail] = useState<{ grn: GrnSummary & { receivingNotes: string; attachmentUrl: string }; items: Array<{ id: string; itemName: string; unit: string; orderedQty: number; receivedQty: number; acceptedQty: number; rejectedQty: number; damagedQty: number; missingQty: number }> } | null>(null);

  const [supForm, setSupForm] = useState({ name: "", supplierCode: "", category: "Food", contactName: "", phone: "", email: "", taxNumber: "", externalAccountingId: "", accountingCode: "", paymentTerms: "Net 15", address: "", city: "", country: "Sri Lanka" });
  const [poForm, setPoForm] = useState({ supplierId: "", department: "Kitchen & F&B", destinationLocation: "Main Kitchen", expectedDeliveryDate: "", notes: "", submitImmediately: true });
  const [poLines, setPoLines] = useState<Array<{ inventoryItemId: string; itemName: string; unit: string; quantity: string; unitPrice: string }>>([]);
  const [grnForm, setGrnForm] = useState({ destinationLocation: "Main Kitchen", deliveryNoteNo: "", supplierInvoiceRef: "", receivingNotes: "", attachmentDataUri: "" });
  const [grnLines, setGrnLines] = useState<Array<{ inventoryItemId: string; itemName: string; unit: string; ordered: number; prevReceived: number; receivedQty: string; acceptedQty: string; rejectedQty: string; damagedQty: string }>>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sData, pData, gData, iData] = await Promise.all([
        apiFetch<Supplier[]>("/finance/suppliers"),
        apiFetch<PurchaseOrder[]>("/finance/purchase-orders"),
        apiFetch<GrnSummary[]>("/finance/goods-received"),
        apiFetch<{ items: InventoryItemOpt[] }>("/finance/inventory"),
      ]);
      setSuppliers(sData);
      setPos(pData);
      setGrns(gData);
      setInvItems(iData.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed loading procurement data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, selectedProperty.uuid]);

  const curr = selectedProperty.currencyCode || "USD";

  const createSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/finance/suppliers", { method: "POST", body: JSON.stringify(supForm) });
      setSupModal(false);
      setSupForm({ name: "", supplierCode: "", category: "Food", contactName: "", phone: "", email: "", taxNumber: "", externalAccountingId: "", accountingCode: "", paymentTerms: "Net 15", address: "", city: "", country: "Sri Lanka" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed creating supplier");
    } finally {
      setBusy(false);
    }
  };

  const openPoBuilder = () => {
    const firstInv = invItems[0];
    setPoForm({
      supplierId: suppliers[0]?.id || "",
      department: "Kitchen & F&B",
      destinationLocation: "Main Kitchen",
      expectedDeliveryDate: "",
      notes: "",
      submitImmediately: true,
    });
    setPoLines(
      firstInv
        ? [{ inventoryItemId: firstInv.id, itemName: firstInv.itemName, unit: firstInv.unit, quantity: "10", unitPrice: String(firstInv.lastUnitCost || 10) }]
        : []
    );
    setPoModal(true);
  };

  const createPo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (poLines.length === 0) {
      setError("Add at least one stock item line to the Purchase Order.");
      return;
    }
    setBusy(true);
    try {
      const created = await apiFetch<PurchaseOrder>("/finance/purchase-orders", {
        method: "POST",
        body: JSON.stringify({
          ...poForm,
          expectedDeliveryDate: poForm.expectedDeliveryDate || null,
          items: poLines.map((l) => ({
            inventoryItemId: l.inventoryItemId,
            itemName: l.itemName,
            unit: l.unit,
            quantity: Number(l.quantity),
            unitPrice: Number(l.unitPrice),
          })),
        }),
      });
      setNotice(`Created ${created.poNumber} (${created.status}).`);
      setPoModal(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed creating purchase order");
    } finally {
      setBusy(false);
    }
  };

  const openReceiveModal = (po: PurchaseOrder) => {
    setReceivePo(po);
    setGrnForm({ destinationLocation: po.destinationLocation || "Main Kitchen", deliveryNoteNo: "", supplierInvoiceRef: "", receivingNotes: "", attachmentDataUri: "" });
    setGrnLines(
      po.items.map((it) => {
        const rem = Math.max(0, Number(it.quantity) - Number(it.receivedQty || 0));
        return {
          inventoryItemId: it.inventoryItemId,
          itemName: it.itemName,
          unit: it.unit,
          ordered: Number(it.quantity),
          prevReceived: Number(it.receivedQty || 0),
          receivedQty: String(rem),
          acceptedQty: String(rem),
          rejectedQty: "0",
          damagedQty: "0",
        };
      })
    );
  };

  const submitGrn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivePo) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ grnNumber: string; poStatus: string }>(`/finance/purchase-orders/${receivePo.id}/receive`, {
        method: "POST",
        idempotent: true,
        body: JSON.stringify({
          ...grnForm,
          attachmentDataUri: grnForm.attachmentDataUri || null,
          items: grnLines.map((l) => ({
            inventoryItemId: l.inventoryItemId,
            receivedQty: Number(l.receivedQty),
            acceptedQty: Number(l.acceptedQty),
            rejectedQty: Number(l.rejectedQty),
            damagedQty: Number(l.damagedQty),
          })),
        }),
      });
      setNotice(`Posted ${res.grnNumber} — PO ${receivePo.poNumber} is now ${res.poStatus}. Accepted goods added to stock.`);
      setReceivePo(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "GRN posting failed");
    } finally {
      setBusy(false);
    }
  };

  const poAction = async (poId: string, action: "submit" | "approve" | "reject" | "send" | "close") => {
    try {
      const body = action === "reject" ? JSON.stringify({ reason: "Rejected by approver" }) : JSON.stringify({});
      await apiFetch(`/finance/purchase-orders/${poId}/${action}`, { method: "POST", body });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "PO action failed");
    }
  };

  return (
    <div className="space-y-5">
      <FinanceNav subtitle="E5 Suppliers, Tax & Accounting IDs, Purchase Orders, Partial/Full Goods Receiving (GRN) & Inventory Sync." />

      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">{notice}</div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex gap-1.5">
          <button onClick={() => setTab("pos")} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === "pos" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>Purchase Orders ({pos.length})</button>
          <button onClick={() => setTab("grns")} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === "grns" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>Goods Received ({grns.length})</button>
          <button onClick={() => setTab("suppliers")} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === "suppliers" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>Suppliers ({suppliers.length})</button>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setSupModal(true)} className="rounded-xl border border-emerald-700 px-3.5 py-2 text-xs font-semibold text-emerald-800">+ Add Supplier</button>
          <button onClick={openPoBuilder} className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white">+ New Purchase Order</button>
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading procurement records...</p>
      ) : tab === "pos" ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {pos.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No purchase orders created yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b text-slate-500">
                  <tr><th className="py-2">PO #</th><th className="py-2">Supplier &amp; Store</th><th className="py-2">Lines</th><th className="py-2">Status</th><th className="py-2 text-right">Total</th><th className="py-2 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y">
                  {pos.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 font-mono font-bold text-slate-900">{p.poNumber}</td>
                      <td className="py-2"><p className="font-semibold">{p.supplierName}</p><p className="text-[11px] text-slate-500">{p.department} &rarr; {p.destinationLocation}</p></td>
                      <td className="py-2">{p.items.map((i) => `${i.itemName} (${i.receivedQty || 0}/${i.quantity} ${i.unit})`).join(", ")}</td>
                      <td className="py-2"><span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-800">{p.status}</span></td>
                      <td className="py-2 text-right font-bold">{formatMoney(p.totalCost, p.currency || curr)}</td>
                      <td className="py-2 text-right">
                        <div className="flex justify-end gap-1">
                          {p.status === "DRAFT" && <button onClick={() => poAction(p.id, "submit")} className="rounded-lg bg-slate-900 px-2 py-1 text-white">Submit</button>}
                          {p.status === "PENDING_APPROVAL" && hasPermission("finance:procurement:approve") && (
                            <>
                              <button onClick={() => poAction(p.id, "approve")} className="rounded-lg bg-emerald-700 px-2 py-1 text-white">Approve</button>
                              <button onClick={() => poAction(p.id, "reject")} className="rounded-lg bg-rose-700 px-2 py-1 text-white">Reject</button>
                            </>
                          )}
                          {p.status === "APPROVED" && <button onClick={() => poAction(p.id, "send")} className="rounded-lg border px-2 py-1">Mark Sent</button>}
                          {["APPROVED", "SENT", "PARTIALLY_RECEIVED", "ordered"].includes(p.status) && hasPermission("finance:procurement:receive") && (
                            <button onClick={() => openReceiveModal(p)} className="rounded-lg bg-blue-700 px-2 py-1 font-semibold text-white">Receive (GRN)</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === "grns" ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {grns.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No Goods Received Notes recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b text-slate-500">
                <tr><th className="py-2">GRN #</th><th className="py-2">PO #</th><th className="py-2">Supplier</th><th className="py-2">Location</th><th className="py-2">Delivery Note / Inv</th><th className="py-2">Date</th><th className="py-2 text-right">Details</th></tr>
              </thead>
              <tbody className="divide-y">
                {grns.map((g) => (
                  <tr key={g.id}>
                    <td className="py-2 font-mono font-bold text-emerald-800">{g.grnNumber}</td>
                    <td className="py-2 font-mono">{g.poNumber}</td>
                    <td className="py-2 font-semibold">{g.supplierName}</td>
                    <td className="py-2">{g.destinationLocation}</td>
                    <td className="py-2">{g.deliveryNoteNo || "—"} {g.supplierInvoiceRef ? `/ Inv ${g.supplierInvoiceRef}` : ""}</td>
                    <td className="py-2">{g.deliveryDate}</td>
                    <td className="py-2 text-right">
                      <button
                        onClick={async () => { const d = await apiFetch<typeof grnDetail>(`/finance/goods-received/${g.id}`); setGrnDetail(d); }}
                        className="rounded-lg border px-2 py-1 font-semibold"
                      >
                        Inspect GRN
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((s) => (
            <div key={s.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">{s.category}</span>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{s.name}</h3>
                  <p className="font-mono text-[11px] text-slate-500">{s.supplierCode} {s.accountingCode ? `• Acct ${s.accountingCode}` : ""}</p>
                </div>
                <span className="text-xs font-semibold text-slate-600">{s.paymentTerms}</span>
              </div>
              <p className="mt-2 text-xs text-slate-600">{s.contactName} &bull; {s.phone || s.email}</p>
              {s.taxNumber && <p className="mt-1 text-[11px] text-slate-500">Tax/VAT: {s.taxNumber}</p>}
              <button
                onClick={async () => { const d = await apiFetch<typeof supDetail>(`/finance/suppliers/${s.id}`); setSupDetail(d); }}
                className="mt-3 rounded-xl border px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Supplier Ledger &amp; History
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Supplier Modal */}
      {supModal && (
        <Modal open={supModal} title="Add Hotel Supplier" onClose={() => setSupModal(false)}>
          <form onSubmit={createSupplier} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} placeholder="Supplier Company Name" className="rounded-xl border px-3 py-2 text-sm" />
              <select value={supForm.category} onChange={(e) => setSupForm({ ...supForm, category: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                {SUPPLIER_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input value={supForm.contactName} onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })} placeholder="Contact Person" className="rounded-xl border px-3 py-2 text-sm" />
              <input value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} placeholder="Phone" className="rounded-xl border px-3 py-2 text-sm" />
              <input value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} placeholder="Email" className="rounded-xl border px-3 py-2 text-sm" />
              <input value={supForm.taxNumber} onChange={(e) => setSupForm({ ...supForm, taxNumber: e.target.value })} placeholder="Tax / VAT Reg #" className="rounded-xl border px-3 py-2 text-sm" />
              <input value={supForm.externalAccountingId} onChange={(e) => setSupForm({ ...supForm, externalAccountingId: e.target.value })} placeholder="External Accounting ID (Xero/QB)" className="rounded-xl border px-3 py-2 text-sm" />
              <input value={supForm.accountingCode} onChange={(e) => setSupForm({ ...supForm, accountingCode: e.target.value })} placeholder="GL / Accounting Code" className="rounded-xl border px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSupModal(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">Create Supplier</button>
            </div>
          </form>
        </Modal>
      )}

      {/* New Purchase Order Modal */}
      {poModal && (
        <Modal open={poModal} title="Create Purchase Order" onClose={() => setPoModal(false)}>
          <form onSubmit={createPo} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <select required value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                <option value="">-- Select Supplier --</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.category})</option>)}
              </select>
              <select value={poForm.destinationLocation} onChange={(e) => setPoForm({ ...poForm, destinationLocation: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                {STORES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              {poLines.map((ln, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <select
                    value={ln.inventoryItemId}
                    onChange={(e) => {
                      const found = invItems.find((i) => i.id === e.target.value);
                      if (!found) return;
                      const copy = [...poLines];
                      copy[idx] = { inventoryItemId: found.id, itemName: found.itemName, unit: found.unit, quantity: ln.quantity, unitPrice: String(found.lastUnitCost || 0) };
                      setPoLines(copy);
                    }}
                    className="col-span-6 rounded-xl border px-2 py-1.5 text-xs"
                  >
                    {invItems.map((i) => <option key={i.id} value={i.id}>{i.itemName} ({i.unit})</option>)}
                  </select>
                  <input type="number" step="0.01" min="0.01" value={ln.quantity} onChange={(e) => { const c = [...poLines]; c[idx].quantity = e.target.value; setPoLines(c); }} placeholder="Qty" className="col-span-3 rounded-xl border px-2 py-1.5 text-xs" />
                  <input type="number" step="0.01" min="0" value={ln.unitPrice} onChange={(e) => { const c = [...poLines]; c[idx].unitPrice = e.target.value; setPoLines(c); }} placeholder="Price" className="col-span-3 rounded-xl border px-2 py-1.5 text-xs" />
                </div>
              ))}
              {invItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => { const f = invItems[0]; setPoLines([...poLines, { inventoryItemId: f.id, itemName: f.itemName, unit: f.unit, quantity: "5", unitPrice: String(f.lastUnitCost || 0) }]); }}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  + Add Line Item
                </button>
              )}
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={poForm.submitImmediately} onChange={(e) => setPoForm({ ...poForm, submitImmediately: e.target.checked })} />
              Submit immediately for approval
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPoModal(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">Save Purchase Order</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Receive Goods (GRN) Modal */}
      {receivePo && (
        <Modal open={Boolean(receivePo)} title={`Receive Goods (GRN) — ${receivePo.poNumber}`} onClose={() => setReceivePo(null)}>
          <form onSubmit={submitGrn} className="space-y-3 text-xs">
            <div className="grid gap-2 sm:grid-cols-3">
              <select value={grnForm.destinationLocation} onChange={(e) => setGrnForm({ ...grnForm, destinationLocation: e.target.value })} className="rounded-xl border px-2.5 py-2">
                {STORES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              <input value={grnForm.deliveryNoteNo} onChange={(e) => setGrnForm({ ...grnForm, deliveryNoteNo: e.target.value })} placeholder="Delivery Note #" className="rounded-xl border px-2.5 py-2" />
              <input value={grnForm.supplierInvoiceRef} onChange={(e) => setGrnForm({ ...grnForm, supplierInvoiceRef: e.target.value })} placeholder="Supplier Invoice #" className="rounded-xl border px-2.5 py-2" />
            </div>
            <div className="space-y-2">
              {grnLines.map((gl, idx) => (
                <div key={gl.inventoryItemId} className="rounded-xl border bg-slate-50 p-2.5">
                  <p className="font-bold text-slate-900">{gl.itemName} (Ordered: {gl.ordered} {gl.unit} &bull; Prev Rec&apos;d: {gl.prevReceived})</p>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    <div><label className="text-[10px]">Received</label><input type="number" step="0.01" value={gl.receivedQty} onChange={(e) => { const c = [...grnLines]; c[idx].receivedQty = e.target.value; setGrnLines(c); }} className="w-full rounded-lg border bg-white px-2 py-1" /></div>
                    <div><label className="text-[10px]">Accepted (+Stock)</label><input type="number" step="0.01" value={gl.acceptedQty} onChange={(e) => { const c = [...grnLines]; c[idx].acceptedQty = e.target.value; setGrnLines(c); }} className="w-full rounded-lg border bg-white px-2 py-1" /></div>
                    <div><label className="text-[10px]">Rejected</label><input type="number" step="0.01" value={gl.rejectedQty} onChange={(e) => { const c = [...grnLines]; c[idx].rejectedQty = e.target.value; setGrnLines(c); }} className="w-full rounded-lg border bg-white px-2 py-1" /></div>
                    <div><label className="text-[10px]">Damaged</label><input type="number" step="0.01" value={gl.damagedQty} onChange={(e) => { const c = [...grnLines]; c[idx].damagedQty = e.target.value; setGrnLines(c); }} className="w-full rounded-lg border bg-white px-2 py-1" /></div>
                  </div>
                </div>
              ))}
            </div>
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const rd = new FileReader();
              rd.onload = () => setGrnForm((p) => ({ ...p, attachmentDataUri: String(rd.result || "") }));
              rd.readAsDataURL(f);
            }} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReceivePo(null)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white">Post GRN &amp; Update Stock</button>
            </div>
          </form>
        </Modal>
      )}

      {supDetail && (
        <Modal open={Boolean(supDetail)} title={`Supplier — ${supDetail.supplier.name}`} onClose={() => setSupDetail(null)}>
          <div className="space-y-3 text-xs">
            <p><strong>Tax / VAT:</strong> {supDetail.supplier.taxNumber || "—"} &bull; <strong>Accounting:</strong> {supDetail.supplier.accountingCode || "—"} / {supDetail.supplier.externalAccountingId || "—"}</p>
            <div><strong>Purchase Orders ({supDetail.purchaseOrders.length}):</strong> {supDetail.purchaseOrders.map((p) => `${p.poNumber} (${p.status})`).join(", ") || "None"}</div>
            <div><strong>GRNs ({supDetail.goodsReceived.length}):</strong> {supDetail.goodsReceived.map((g) => g.grnNumber).join(", ") || "None"}</div>
            <div><strong>Linked Expenses ({supDetail.expenses.length}):</strong> {supDetail.expenses.map((e) => `${e.code} (${e.paymentStatus})`).join(", ") || "None"}</div>
          </div>
        </Modal>
      )}

      {grnDetail && (
        <Modal open={Boolean(grnDetail)} title={`${grnDetail.grn.grnNumber} (PO ${grnDetail.grn.poNumber})`} onClose={() => setGrnDetail(null)}>
          <div className="space-y-3 text-xs">
            <p><strong>Store:</strong> {grnDetail.grn.destinationLocation} &bull; <strong>Received By:</strong> {grnDetail.grn.receivedBy}</p>
            <table className="w-full text-left">
              <thead className="border-b"><tr><th className="py-1">Item</th><th className="py-1">Ord</th><th className="py-1">Rec&apos;d</th><th className="py-1">Accepted</th><th className="py-1">Rej/Dmg</th></tr></thead>
              <tbody className="divide-y">
                {grnDetail.items.map((it) => (
                  <tr key={it.id}><td className="py-1 font-semibold">{it.itemName}</td><td className="py-1">{it.orderedQty}</td><td className="py-1">{it.receivedQty}</td><td className="py-1 font-bold text-emerald-700">{it.acceptedQty}</td><td className="py-1 text-rose-700">{it.rejectedQty + it.damagedQty}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </div>
  );
}
