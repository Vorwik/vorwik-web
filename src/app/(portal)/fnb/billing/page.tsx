"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { apiFetch, createIdempotencyKey } from "@/lib/api";
import { collectSettledErrors, type FnbOrder } from "@/lib/fnbRealtime";

interface CashRegister {
  id: string;
  code: string;
  name: string;
  location: string;
}

interface CashierShift {
  id: string;
  shiftCode: string;
  registerName: string;
  cashierName: string;
  status: "OPEN" | "CLOSED";
  openingBalance: number;
  cashSales: number;
  cardSales: number;
  bankTransferSales: number;
  roomChargeSales: number;
  cashRefunds: number;
  expectedCash: number;
  actualCash: number | null;
  variance: number | null;
}

export default function FnbBillingAndShiftsPage() {
  const { selectedProperty } = useAppContext();
  const propId = selectedProperty.uuid;
  const currency = selectedProperty.currencyCode || "USD";

  const [tab, setTab] = useState<"settle" | "shifts">("settle");
  const [orders, setOrders] = useState<FnbOrder[]>([]);
  const [selected, setSelected] = useState<FnbOrder | null>(null);
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [shifts, setShifts] = useState<CashierShift[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Split & Multi-payment Form
  const [splitParts, setSplitParts] = useState("2");
  const [pay1Method, setPay1Method] = useState<"Cash" | "Card" | "Bank Transfer" | "Room Charge">("Cash");
  const [pay1Amt, setPay1Amt] = useState("");
  const [pay2Method, setPay2Method] = useState<"Cash" | "Card" | "Bank Transfer" | "Room Charge">("Card");
  const [pay2Amt, setPay2Amt] = useState("0");
  const [roomCode, setRoomCode] = useState("");

  // Cash Shift Forms
  const [openRegId, setOpenRegId] = useState("");
  const [openFloat, setOpenFloat] = useState("100");
  const [closeActual, setCloseActual] = useState("");
  const [closeNotes, setCloseNotes] = useState("");

  const loadAll = useCallback(async () => {
    if (!propId) return;
    const results = await Promise.allSettled([
      apiFetch<FnbOrder[]>("/fnb/orders?limit=60", { propertyId: propId }),
      apiFetch<CashRegister[]>("/fnb/registers", { propertyId: propId }),
      apiFetch<CashierShift[]>("/fnb/shifts", { propertyId: propId }),
    ]);
    const [ordsR, regsR, shfsR] = results;
    if (ordsR.status === "fulfilled") {
      const ords = ordsR.value;
      setOrders(ords);
      if (!selected && ords.length) {
        const firstUnpaid = ords.find((o) => o.balanceDue > 0) || ords[0];
        setSelected(firstUnpaid);
        setPay1Amt(String(firstUnpaid.balanceDue));
      }
    }
    if (regsR.status === "fulfilled") {
      const regs = regsR.value;
      setRegisters(regs);
      if (!openRegId && regs.length) setOpenRegId(regs[0].id);
    }
    if (shfsR.status === "fulfilled") setShifts(shfsR.value);
    setError(collectSettledErrors(results, "Failed to load billing"));
  }, [propId, openRegId, selected]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-sm">F&amp;B Billing, Split Settlements &amp; Cash Shifts</h1>
          <p className="text-body-md text-light-on-surface-variant">
            Multi-method split payments, PMS Room Folio charges, refunds, cash drawers &amp; shift variance reconciliation.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("settle")}
            className={`rounded-lg border px-4 py-2 text-xs font-bold ${
              tab === "settle" ? "bg-light-primary text-white border-light-primary" : "bg-white border-light-outline-variant"
            }`}
          >
            Checks &amp; Split Billing
          </button>
          <button
            type="button"
            onClick={() => setTab("shifts")}
            className={`rounded-lg border px-4 py-2 text-xs font-bold ${
              tab === "shifts" ? "bg-light-primary text-white border-light-primary" : "bg-white border-light-outline-variant"
            }`}
          >
            Cash Registers &amp; Shifts ({shifts.filter((s) => s.status === "OPEN").length} Open)
          </button>
        </div>
      </div>

      {toast && <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-950">✓ {toast}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900">{error}</div>}

      {tab === "settle" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 rounded-xl border bg-white divide-y divide-light-outline-variant">
            {orders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelected(o);
                  setPay1Amt(String(o.balanceDue));
                  setPay2Amt("0");
                  setRoomCode(o.roomNumber || o.reservationCode || "");
                }}
                className={`w-full text-left p-3.5 flex items-center justify-between text-xs ${
                  selected?.id === o.id ? "bg-light-primary-container/40" : "hover:bg-light-surface-container-low"
                }`}
              >
                <div>
                  <div className="font-mono font-bold text-sm">{o.orderNumber} · {o.tableLabel || o.orderType}</div>
                  <div className="text-light-on-surface-variant">{o.outletName} · {o.paymentStatus}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold">Total {currency} {o.totalAmount.toFixed(2)}</div>
                  <div className={o.balanceDue > 0 ? "text-amber-700 font-bold" : "text-emerald-700"}>
                    Bal: {o.balanceDue.toFixed(2)}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-6 rounded-xl border bg-white p-5 space-y-4 text-xs">
            {!selected ? (
              <p className="text-center py-6 text-light-on-surface-variant">Select an order check to split or settle.</p>
            ) : (
              <>
                <div className="flex justify-between items-center border-b pb-3">
                  <div>
                    <div className="font-mono text-lg font-bold">{selected.orderNumber}</div>
                    <div>Paid {currency} {selected.paidAmount.toFixed(2)} · Balance {currency} {selected.balanceDue.toFixed(2)}</div>
                  </div>
                  <span className="rounded-full bg-indigo-100 text-indigo-900 px-3 py-0.5 font-mono font-bold">{selected.paymentStatus}</span>
                </div>

                {/* Split Bill Generator */}
                <div className="flex items-center gap-2 bg-light-surface-container-low p-3 rounded-lg">
                  <span className="font-semibold">Split Check Equally:</span>
                  <input type="number" min={2} max={12} value={splitParts} onChange={(e) => setSplitParts(e.target.value)} className="w-16 rounded border px-2 py-1 font-mono" />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await apiFetch<{ splits: Array<{ amountDue: number }> }>(
                          `/fnb/orders/${selected.id}/split-bills`,
                          { method: "POST", propertyId: propId, body: JSON.stringify({ mode: "equal", parts: Number(splitParts) || 2 }) }
                        );
                        notify(`Created ${res.splits.length} equal splits (${currency} ${res.splits[0]?.amountDue.toFixed(2)} ea).`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Failed");
                      }
                    }}
                    className="rounded bg-slate-800 text-white px-3 py-1 font-bold"
                  >
                    Create Split Bills
                  </button>
                </div>

                {/* Multi-Method Settlement Form */}
                {selected.balanceDue > 0 && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const payments: Array<{ paymentMethod: string; amount: number }> = [];
                      if (Number(pay1Amt) > 0) payments.push({ paymentMethod: pay1Method, amount: Number(pay1Amt) });
                      if (Number(pay2Amt) > 0) payments.push({ paymentMethod: pay2Method, amount: Number(pay2Amt) });
                      if (payments.length === 0) return;
                      const idem = createIdempotencyKey();
                      try {
                        await apiFetch(`/fnb/orders/${selected.id}/settle`, {
                          method: "POST",
                          propertyId: propId,
                          headers: { "Idempotency-Key": idem },
                          body: JSON.stringify({ payments, roomNumber: roomCode.trim() || null, idempotencyKey: idem }),
                        });
                        notify(`Settled ${selected.orderNumber} cleanly.`);
                        await loadAll();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Settlement failed");
                      }
                    }}
                    className="space-y-3 border rounded-lg p-3.5"
                  >
                    <div className="font-bold text-sm">Split / Multi-Method Collection</div>
                    <div className="grid grid-cols-2 gap-2">
                      <select value={pay1Method} onChange={(e) => setPay1Method(e.target.value as typeof pay1Method)} className="rounded border px-2 py-1.5">
                        <option value="Cash">Cash</option>
                        <option value="Card">Card</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Room Charge">Room Charge (Guest Folio)</option>
                      </select>
                      <input type="number" step="0.01" placeholder="Amount 1" value={pay1Amt} onChange={(e) => setPay1Amt(e.target.value)} className="rounded border px-2 py-1.5 font-mono" />
                      <select value={pay2Method} onChange={(e) => setPay2Method(e.target.value as typeof pay2Method)} className="rounded border px-2 py-1.5">
                        <option value="Card">Card (2nd Method)</option>
                        <option value="Cash">Cash (2nd Method)</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Room Charge">Room Charge</option>
                      </select>
                      <input type="number" step="0.01" placeholder="Amount 2 (0 if single)" value={pay2Amt} onChange={(e) => setPay2Amt(e.target.value)} className="rounded border px-2 py-1.5 font-mono" />
                    </div>
                    {(pay1Method === "Room Charge" || pay2Method === "Room Charge") && (
                      <input placeholder="Checked-In Room # (e.g. 101)" value={roomCode} onChange={(e) => setRoomCode(e.target.value)} className="w-full rounded border px-2.5 py-1.5" />
                    )}
                    <button type="submit" className="w-full rounded-lg bg-light-primary text-white py-2.5 font-bold">
                      Collect Payment(s)
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/fnb/shifts/open", {
                  method: "POST",
                  propertyId: propId,
                  body: JSON.stringify({ registerId: openRegId, openingBalance: Number(openFloat) || 0 }),
                });
                notify("Opened cashier shift.");
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed to open shift");
              }
            }}
            className="lg:col-span-4 rounded-xl border bg-white p-4 space-y-3 text-xs h-fit"
          >
            <div className="font-bold text-sm">Open Cashier Shift</div>
            <select value={openRegId} onChange={(e) => setOpenRegId(e.target.value)} className="w-full rounded border px-3 py-2">
              {registers.map((r) => (
                <option key={r.id} value={r.id}>{r.code} · {r.name}</option>
              ))}
            </select>
            <input type="number" step="0.01" placeholder={`Opening Float (${currency})`} value={openFloat} onChange={(e) => setOpenFloat(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
            <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">Open Cash Shift</button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {shifts.map((s) => (
              <div key={s.id} className="rounded-xl border bg-white p-4 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-sm">{s.shiftCode}</span> · {s.registerName} · {s.cashierName}
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 font-bold ${s.status === "OPEN" ? "bg-emerald-100 text-emerald-900" : "bg-slate-200"}`}>
                    {s.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono bg-light-surface-container-low p-2.5 rounded">
                  <div>Open: {s.openingBalance.toFixed(2)}</div>
                  <div>Cash: {s.cashSales.toFixed(2)}</div>
                  <div>Card: {s.cardSales.toFixed(2)}</div>
                  <div>Room Chg: {s.roomChargeSales.toFixed(2)}</div>
                  <div className="font-bold">Exp Cash: {s.expectedCash.toFixed(2)}</div>
                </div>
                {s.status === "OPEN" ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Counted Actual Cash"
                      value={closeActual}
                      onChange={(e) => setCloseActual(e.target.value)}
                      className="rounded border px-2.5 py-1.5 font-mono"
                    />
                    <input
                      placeholder="Closing notes"
                      value={closeNotes}
                      onChange={(e) => setCloseNotes(e.target.value)}
                      className="flex-1 rounded border px-2.5 py-1.5"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/fnb/shifts/${s.id}/close`, {
                          method: "POST",
                          propertyId: propId,
                          body: JSON.stringify({ actualCash: Number(closeActual) || 0, closingNotes: closeNotes }),
                        });
                        notify(`Closed shift ${s.shiftCode}.`);
                        await loadAll();
                      }}
                      className="rounded bg-slate-800 text-white px-4 py-1.5 font-bold"
                    >
                      Close Shift
                    </button>
                  </div>
                ) : (
                  <div className="font-mono text-light-on-surface-variant">
                    Actual Cash: {currency} {(s.actualCash ?? 0).toFixed(2)} · Variance: {currency} {(s.variance ?? 0).toFixed(2)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
