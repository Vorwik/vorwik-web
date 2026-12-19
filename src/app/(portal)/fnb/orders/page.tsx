"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { apiFetch, createIdempotencyKey } from "@/lib/api";
import { collectSettledErrors, type FnbOrder, type FnbOrderItem, type FnbOutlet, useFnbRealtime } from "@/lib/fnbRealtime";

interface SimpleTable {
  id: string;
  tableNumber: string;
  status: string;
  outletId: string | null;
}

export default function FnbOrdersManagementPage() {
  const { selectedProperty, globalSearch } = useAppContext();
  const propId = selectedProperty.uuid;

  const [orders, setOrders] = useState<FnbOrder[]>([]);
  const [outlets, setOutlets] = useState<FnbOutlet[]>([]);
  const [tables, setTables] = useState<SimpleTable[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [outletFilter, setOutletFilter] = useState("");
  const [selected, setSelected] = useState<FnbOrder | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Void Item Modal
  const [voidItem, setVoidItem] = useState<FnbOrderItem | null>(null);
  const [voidReason, setVoidReason] = useState("");

  // Table Transfer Modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [targetTableId, setTargetTableId] = useState("");
  const [transferReason, setTransferReason] = useState("Guest moved table");

  // Discount Modal
  const [discOpen, setDiscOpen] = useState(false);
  const [discType, setDiscType] = useState<"percentage" | "fixed" | "complimentary">("percentage");
  const [discValue, setDiscValue] = useState("10");
  const [discReason, setDiscReason] = useState("");

  const loadData = useCallback(async () => {
    if (!propId) return;
    const qs = new URLSearchParams({ limit: "80" });
    if (outletFilter) qs.set("outlet_id", outletFilter);
    if (statusFilter !== "ALL") qs.set("order_status", statusFilter);
    const results = await Promise.allSettled([
      apiFetch<FnbOrder[]>(`/fnb/orders?${qs.toString()}`, { propertyId: propId }),
      apiFetch<FnbOutlet[]>("/fnb/outlets", { propertyId: propId }),
      apiFetch<SimpleTable[]>("/fnb/tables", { propertyId: propId }),
    ]);
    const [ordsR, outsR, tblsR] = results;
    if (ordsR.status === "fulfilled") {
      const ords = ordsR.value;
      setOrders(ords);
      if (selected) {
        const refreshed = ords.find((x) => x.id === selected.id);
        if (refreshed) setSelected(refreshed);
      } else if (ords.length > 0) {
        setSelected(ords[0]);
      }
    }
    if (outsR.status === "fulfilled") setOutlets(outsR.value);
    if (tblsR.status === "fulfilled") setTables(tblsR.value);
    setError(collectSettledErrors(results, "Failed to load orders"));
  }, [propId, outletFilter, statusFilter, selected]);

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propId, outletFilter, statusFilter]);

  useFnbRealtime({
    enabled: Boolean(propId),
    propertyId: propId,
    onEvents: () => void loadData(),
  });

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.guestName.toLowerCase().includes(q) ||
        o.tableLabel.toLowerCase().includes(q) ||
        o.roomNumber.toLowerCase().includes(q)
    );
  }, [orders, globalSearch]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  const handleVoidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !voidItem || voidReason.trim().length < 2) return;
    setError(null);
    try {
      const updated = await apiFetch<FnbOrder>(
        `/fnb/orders/${encodeURIComponent(selected.id)}/items/${encodeURIComponent(voidItem.id)}`,
        {
          method: "PATCH",
          propertyId: propId,
          body: JSON.stringify({ action: "cancel", reason: voidReason.trim() }),
        }
      );
      setSelected(updated);
      setVoidItem(null);
      setVoidReason("");
      showToast(`Voided '${voidItem.itemName}' with audit trail.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not void item");
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !targetTableId) return;
    setError(null);
    try {
      const updated = await apiFetch<FnbOrder>(`/fnb/orders/${encodeURIComponent(selected.id)}/transfer-table`, {
        method: "POST",
        propertyId: propId,
        body: JSON.stringify({ targetTableId, reason: transferReason.trim() || "Table change" }),
      });
      setSelected(updated);
      setTransferOpen(false);
      showToast(`Transferred ${selected.orderNumber} to ${updated.tableLabel}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not transfer table");
    }
  };

  const handleDiscountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || discReason.trim().length < 2) return;
    setError(null);
    try {
      const updated = await apiFetch<FnbOrder>(`/fnb/orders/${encodeURIComponent(selected.id)}/apply-discount`, {
        method: "POST",
        propertyId: propId,
        body: JSON.stringify({
          discountType: discType,
          discountValue: Number(discValue) || 0,
          reason: discReason.trim(),
        }),
      });
      setSelected(updated);
      setDiscOpen(false);
      setDiscReason("");
      showToast(`Applied ${discType} discount with approval record.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply discount");
    }
  };

  const handleRequestBill = async () => {
    if (!selected) return;
    try {
      await apiFetch(`/fnb/orders/${encodeURIComponent(selected.id)}/request-bill`, {
        method: "POST",
        propertyId: propId,
      });
      showToast(`Bill requested for ${selected.orderNumber}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request bill");
    }
  };

  const handleQuickCashSettle = async () => {
    if (!selected || selected.balanceDue <= 0) return;
    const idem = createIdempotencyKey();
    try {
      await apiFetch(`/fnb/orders/${encodeURIComponent(selected.id)}/settle`, {
        method: "POST",
        propertyId: propId,
        headers: { "Idempotency-Key": idem },
        body: JSON.stringify({
          idempotencyKey: idem,
          payments: [{ paymentMethod: "Cash", amount: selected.balanceDue, referenceNo: "Desk Cash" }],
        }),
      });
      showToast(`Settled ${selected.orderNumber} cleanly!`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Settlement failed");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-sm">Central F&amp;B Order Management</h1>
          <p className="text-body-md text-light-on-surface-variant">
            Manage Waiter POS, Mobile, QR, and Room Service orders with live KOT/BOT status, item voids, table transfers &amp; approvals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={outletFilter}
            onChange={(e) => setOutletFilter(e.target.value)}
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-xs font-medium"
          >
            <option value="">All Outlets</option>
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-xs font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUBMITTED">SUBMITTED</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="PARTIALLY_READY">PARTIALLY_READY</option>
            <option value="READY">READY</option>
            <option value="SERVED">SERVED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>
      </div>

      {toast && <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-950">✓ {toast}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Order List */}
        <div className="lg:col-span-7 divide-y divide-light-outline-variant rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
          {filtered.length === 0 ? (
            <p className="p-8 text-center text-sm text-light-on-surface-variant">No F&amp;B orders match your filter.</p>
          ) : (
            filtered.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSelected(o)}
                className={`w-full text-left p-4 flex items-center justify-between gap-3 transition-colors ${
                  selected?.id === o.id ? "bg-light-primary-container/40" : "hover:bg-light-surface-container-low"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm">{o.orderNumber}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold">
                      {o.tableLabel || o.orderType}
                    </span>
                    <span className="rounded-full bg-indigo-50 text-indigo-900 px-2 py-0.5 text-[11px] font-bold">
                      {o.orderStatus}
                    </span>
                    <span className="rounded-full bg-emerald-50 text-emerald-900 px-2 py-0.5 text-[11px] font-mono">
                      {o.paymentStatus}
                    </span>
                  </div>
                  <div className="text-xs text-light-on-surface-variant mt-1">
                    {o.outletName} · {o.guestName || "Walk-in"} · Source: {o.source}
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold text-sm">
                    {o.currency} {o.totalAmount.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-light-on-surface-variant">
                    Bal: {o.balanceDue.toFixed(2)}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Order Detail Inspector */}
        <aside className="lg:col-span-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
          {!selected ? (
            <p className="text-sm text-light-on-surface-variant text-center py-8">Select an order to inspect items, KOT/BOT tickets, and actions.</p>
          ) : (
            <>
              <div className="flex items-start justify-between border-b border-light-outline-variant pb-3">
                <div>
                  <h2 className="font-mono text-lg font-bold">{selected.orderNumber}</h2>
                  <p className="text-xs text-light-on-surface-variant">
                    {selected.outletName} · {selected.tableLabel || selected.orderType}
                    {selected.folioCode ? ` · Folio ${selected.folioCode}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-indigo-100 text-indigo-900 px-2.5 py-0.5 text-xs font-bold">
                  {selected.orderStatus}
                </span>
              </div>

              {/* Ticket Progress Badges */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase text-light-on-surface-variant">Preparation Tickets</div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.tickets.map((t) => (
                    <span
                      key={t.id}
                      className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 text-xs font-mono"
                    >
                      <strong>{t.ticketNumber}</strong> ({t.stationName}): {t.ticketStatus}
                    </span>
                  ))}
                </div>
              </div>

              {/* Line Items with Void Control */}
              <div className="divide-y divide-light-outline-variant border-y border-light-outline-variant">
                {selected.items.map((it) => (
                  <div key={it.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className={it.itemStatus === "CANCELLED" ? "line-through opacity-60" : ""}>
                      <div className="font-semibold">
                        {it.quantity}× {it.itemName}
                        {it.variantName ? ` (${it.variantName})` : ""}
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant">
                        Status: {it.itemStatus}
                        {it.voidReason ? ` · Voided: ${it.voidReason}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-semibold">
                        {selected.currency} {it.lineTotal.toFixed(2)}
                      </span>
                      {it.itemStatus !== "CANCELLED" && selected.orderStatus !== "COMPLETED" && (
                        <button
                          type="button"
                          onClick={() => {
                            setVoidItem(it);
                            setVoidReason("");
                          }}
                          className="rounded border border-red-200 bg-red-50 text-red-800 px-2 py-0.5 text-[11px] font-semibold"
                        >
                          Void
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-xs font-mono">
                <div className="flex justify-between">
                  <span>Subtotal + Modifiers</span>
                  <span>{selected.currency} {(selected.subtotal + selected.modifierTotal).toFixed(2)}</span>
                </div>
                {selected.discountTotal > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount ({selected.appliedDiscountLabel})</span>
                    <span>-{selected.currency} {selected.discountTotal.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Service + Tax</span>
                  <span>{selected.currency} {(selected.serviceChargeTotal + selected.taxTotal).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-1 border-t">
                  <span>Balance Due ({selected.paymentStatus})</span>
                  <span>{selected.currency} {selected.balanceDue.toFixed(2)}</span>
                </div>
              </div>

              {selected.orderStatus !== "COMPLETED" && selected.orderStatus !== "CANCELLED" && (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetTableId("");
                      setTransferOpen(true);
                    }}
                    className="rounded-lg border border-light-outline-variant py-2 text-xs font-semibold hover:bg-light-surface-container-low"
                  >
                    Transfer Table
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscOpen(true)}
                    className="rounded-lg border border-light-outline-variant py-2 text-xs font-semibold hover:bg-light-surface-container-low"
                  >
                    Apply Discount / Comp
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestBill}
                    className="rounded-lg border border-amber-300 bg-amber-50 text-amber-950 py-2 text-xs font-bold"
                  >
                    Request Bill
                  </button>
                  {selected.balanceDue > 0 && (
                    <button
                      type="button"
                      onClick={handleQuickCashSettle}
                      className="rounded-lg bg-light-primary text-light-on-primary py-2 text-xs font-bold"
                    >
                      Quick Settle Cash
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {/* Void Modal */}
      {voidItem && (
        <Modal open={Boolean(voidItem)} onClose={() => setVoidItem(null)} title={`Void ${voidItem.itemName}`}>
          <form onSubmit={handleVoidSubmit} className="space-y-3">
            <p className="text-xs text-light-on-surface-variant">
              Retains cancellation instruction in preparation ticket history and records an immutable audit trail.
            </p>
            <input
              required
              minLength={2}
              placeholder="Mandatory reason for void *"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full rounded-lg bg-light-error text-white py-2 text-xs font-bold">
              Confirm Void Item
            </button>
          </form>
        </Modal>
      )}

      {/* Table Transfer Modal */}
      <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title="Transfer Order to Another Table">
        <form onSubmit={handleTransferSubmit} className="space-y-3">
          <select
            required
            value={targetTableId}
            onChange={(e) => setTargetTableId(e.target.value)}
            className="w-full rounded-lg border border-light-outline-variant px-3 py-2 text-sm"
          >
            <option value="">Select open target table...</option>
            {tables
              .filter((t) => t.id !== selected?.tableId && t.status === "AVAILABLE")
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tableNumber} ({t.status})
                </option>
              ))}
          </select>
          <input
            required
            placeholder="Reason"
            value={transferReason}
            onChange={(e) => setTransferReason(e.target.value)}
            className="w-full rounded-lg border border-light-outline-variant px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-lg bg-light-primary text-white py-2 text-xs font-bold">
            Transfer Active Order
          </button>
        </form>
      </Modal>

      {/* Discount Modal */}
      <Modal open={discOpen} onClose={() => setDiscOpen(false)} title="Apply Authorized Discount / Comp">
        <form onSubmit={handleDiscountSubmit} className="space-y-3">
          <select
            value={discType}
            onChange={(e) => setDiscType(e.target.value as typeof discType)}
            className="w-full rounded-lg border border-light-outline-variant px-3 py-2 text-sm"
          >
            <option value="percentage">Percentage Discount (%)</option>
            <option value="fixed">Fixed Amount Off</option>
            <option value="complimentary">100% Complimentary</option>
          </select>
          {discType !== "complimentary" && (
            <input
              type="number"
              min="0"
              step="0.01"
              value={discValue}
              onChange={(e) => setDiscValue(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant px-3 py-2 font-mono text-sm"
            />
          )}
          <input
            required
            minLength={2}
            placeholder="Approval Reason (e.g. Guest recovery, VIP comp) *"
            value={discReason}
            onChange={(e) => setDiscReason(e.target.value)}
            className="w-full rounded-lg border border-light-outline-variant px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-lg bg-light-primary text-white py-2 text-xs font-bold">
            Approve &amp; Apply Discount
          </button>
        </form>
      </Modal>
    </div>
  );
}
