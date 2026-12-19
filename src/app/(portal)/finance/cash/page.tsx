"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { FinanceNav, formatMoney } from "@/components/FinanceNav";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface CashRegister {
  id: string;
  code: string;
  name: string;
  department: string;
  location: string;
  hasOpenShift: boolean;
  openShiftId: string | null;
  openShiftCode: string;
  openCashier: string;
  currentBalance: number;
}

interface CashShift {
  id: string;
  shiftCode: string;
  registerId: string;
  registerName: string;
  department: string;
  cashierName: string;
  cashierEmail: string;
  status: string;
  reconciliationStatus: string;
  openingBalance: number;
  cashSales: number;
  cashPaidOut: number;
  cashRefunds: number;
  cashAdjustments: number;
  cashTransfers: number;
  expectedCash: number;
  actualCash: number | null;
  variance: number | null;
  closingNotes: string;
  reviewedBy: string;
  openedAt: string;
  closedAt: string | null;
}

interface ShiftDetailResponse {
  shift: CashShift;
  movements: Array<{ id: string; movementCode: string; direction: string; movementType: string; amount: number; currency: string; description: string; cashierEmail: string; createdAt: string }>;
  reconciliations: Array<{ id: string; actionType: string; expectedCash: number; actualCash: number; variance: number; reconciliationState: string; adjustmentDelta: number; reason: string; actorEmail: string; createdAt: string }>;
}

export default function FinanceCashPage() {
  const { selectedProperty } = useAppContext();
  const { hasPermission } = useBackend();
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [shifts, setShifts] = useState<CashShift[]>([]);
  const [detail, setDetail] = useState<ShiftDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [regModal, setRegModal] = useState(false);
  const [openReg, setOpenReg] = useState<CashRegister | null>(null);
  const [movShift, setMovShift] = useState<CashShift | null>(null);
  const [closeShift, setCloseShift] = useState<CashShift | null>(null);
  const [recShift, setRecShift] = useState<CashShift | null>(null);

  const [regForm, setRegForm] = useState({ code: "", name: "", department: "Reception", location: "" });
  const [openFloat, setOpenFloat] = useState("100");
  const [movForm, setMovForm] = useState({ direction: "OUT", movementType: "petty_cash_expense", amount: "", description: "", targetRegisterId: "" });
  const [closeForm, setCloseForm] = useState({ actualCash: "", closingNotes: "" });
  const [recForm, setRecForm] = useState({ actionType: "manager_review", adjustmentDelta: "0", reason: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rData, sData] = await Promise.all([
        apiFetch<CashRegister[]>("/finance/cash-registers"),
        apiFetch<CashShift[]>("/finance/cash-shifts"),
      ]);
      setRegisters(rData);
      setShifts(sData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed loading cash registers & shifts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, selectedProperty.uuid]);

  const curr = selectedProperty.currencyCode || "USD";

  const createRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/finance/cash-registers", { method: "POST", body: JSON.stringify(regForm) });
      setRegModal(false);
      setRegForm({ code: "", name: "", department: "Reception", location: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed creating register");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openReg) return;
    setBusy(true);
    try {
      await apiFetch(`/finance/cash-registers/${openReg.id}/shifts`, {
        method: "POST",
        body: JSON.stringify({ openingBalance: Number(openFloat), department: openReg.department }),
      });
      setNotice(`Opened shift on ${openReg.name}.`);
      setOpenReg(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed opening shift");
    } finally {
      setBusy(false);
    }
  };

  const handleMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movShift) return;
    setBusy(true);
    try {
      await apiFetch(`/finance/cash-shifts/${movShift.id}/cash-movements`, {
        method: "POST",
        idempotent: true,
        body: JSON.stringify({
          direction: movForm.direction,
          movementType: movForm.movementType,
          amount: Number(movForm.amount),
          description: movForm.description,
          targetRegisterId: movForm.targetRegisterId || null,
        }),
      });
      setNotice(`Cash movement recorded on ${movShift.shiftCode}.`);
      setMovShift(null);
      setMovForm({ direction: "OUT", movementType: "petty_cash_expense", amount: "", description: "", targetRegisterId: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed recording movement");
    } finally {
      setBusy(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeShift) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ shiftCode: string; reconciliationStatus: string; variance: number }>(`/finance/cash-shifts/${closeShift.id}/close`, {
        method: "POST",
        body: JSON.stringify({ actualCash: Number(closeForm.actualCash), closingNotes: closeForm.closingNotes }),
      });
      setNotice(`Closed ${res.shiftCode} — ${res.reconciliationStatus} (variance ${formatMoney(res.variance, curr)}).`);
      setCloseShift(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed closing shift");
    } finally {
      setBusy(false);
    }
  };

  const handleReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recShift) return;
    setBusy(true);
    try {
      await apiFetch(`/finance/cash-shifts/${recShift.id}/reconcile`, {
        method: "POST",
        body: JSON.stringify({
          actionType: recForm.actionType,
          adjustmentDelta: Number(recForm.adjustmentDelta),
          reason: recForm.reason,
        }),
      });
      setNotice(`Reconciliation logged on ${recShift.shiftCode}.`);
      setRecShift(null);
      setRecForm({ actionType: "manager_review", adjustmentDelta: "0", reason: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reconciliation failed");
    } finally {
      setBusy(false);
    }
  };

  const viewShiftDetail = async (id: string) => {
    try {
      const d = await apiFetch<ShiftDetailResponse>(`/finance/cash-shifts/${id}`);
      setDetail(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load shift ledger");
    }
  };

  return (
    <div className="space-y-5">
      <FinanceNav subtitle="E3 Hotel-wide cash registers (Reception, Restaurant, Bar, Stores), shift movements & reconciliation." />

      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">{notice}</div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900">Active Cash Registers</h2>
        {hasPermission("finance:cash:reconcile") && (
          <button onClick={() => setRegModal(true)} className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white">
            + Add Cash Register
          </button>
        )}
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">Loading cash registers...</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {registers.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">{r.department}</span>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{r.name}</h3>
                  <p className="text-xs text-slate-500">{r.code} {r.location ? `• ${r.location}` : ""}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.hasOpenShift ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                  {r.hasOpenShift ? `OPEN (${r.openShiftCode})` : "IDLE"}
                </span>
              </div>
              <p className="mt-3 text-lg font-bold text-slate-900">{formatMoney(r.currentBalance, curr)}</p>
              <div className="mt-3 flex gap-2">
                {!r.hasOpenShift && (
                  <button onClick={() => { setOpenReg(r); setOpenFloat("100"); }} className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
                    Open Shift
                  </button>
                )}
                {r.hasOpenShift && r.openShiftId && (
                  <button onClick={() => viewShiftDetail(r.openShiftId!)} className="rounded-xl border px-3 py-1.5 text-xs font-semibold text-slate-700">
                    Inspect Live Ledger
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Cashier Shifts & Reconciliation Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Cashier Shifts &amp; Reconciliation History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2">Shift</th>
                <th className="py-2">Register &amp; Cashier</th>
                <th className="py-2 text-right">Opening</th>
                <th className="py-2 text-right">Cash Sales</th>
                <th className="py-2 text-right">Paid Out / Ref</th>
                <th className="py-2 text-right">Expected</th>
                <th className="py-2 text-right">Actual</th>
                <th className="py-2 text-right">Variance</th>
                <th className="py-2">Reconciliation</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shifts.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 font-mono font-semibold text-slate-900">{s.shiftCode}</td>
                  <td className="py-2">
                    <p className="font-semibold text-slate-800">{s.registerName}</p>
                    <p className="text-[11px] text-slate-500">{s.cashierName}</p>
                  </td>
                  <td className="py-2 text-right">{formatMoney(s.openingBalance, curr)}</td>
                  <td className="py-2 text-right text-emerald-700">{formatMoney(s.cashSales, curr)}</td>
                  <td className="py-2 text-right text-amber-700">{formatMoney(s.cashPaidOut + s.cashRefunds, curr)}</td>
                  <td className="py-2 text-right font-semibold">{formatMoney(s.expectedCash, curr)}</td>
                  <td className="py-2 text-right">{s.actualCash !== null ? formatMoney(s.actualCash, curr) : "—"}</td>
                  <td className={`py-2 text-right font-bold ${(s.variance || 0) < 0 ? "text-rose-700" : (s.variance || 0) > 0 ? "text-blue-700" : "text-emerald-700"}`}>
                    {s.variance !== null ? formatMoney(s.variance, curr) : "—"}
                  </td>
                  <td className="py-2">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${s.reconciliationStatus === "BALANCED" || s.reconciliationStatus === "REVIEWED" ? "bg-emerald-100 text-emerald-800" : s.reconciliationStatus === "SHORTAGE" ? "bg-rose-100 text-rose-800" : s.reconciliationStatus === "OVERAGE" ? "bg-blue-100 text-blue-800" : "bg-amber-100 text-amber-800"}`}>
                      {s.status === "OPEN" ? "OPEN" : s.reconciliationStatus}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => viewShiftDetail(s.id)} className="rounded-lg border px-2 py-1 font-semibold">Ledger</button>
                      {s.status === "OPEN" && (
                        <>
                          <button onClick={() => setMovShift(s)} className="rounded-lg bg-slate-800 px-2 py-1 font-semibold text-white">Cash In/Out</button>
                          <button onClick={() => { setCloseShift(s); setCloseForm({ actualCash: String(s.expectedCash), closingNotes: "" }); }} className="rounded-lg bg-emerald-700 px-2 py-1 font-semibold text-white">Close</button>
                        </>
                      )}
                      {s.status === "CLOSED" && hasPermission("finance:cash:reconcile") && (
                        <button onClick={() => setRecShift(s)} className="rounded-lg bg-blue-700 px-2 py-1 font-semibold text-white">Reconcile</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Register Modal */}
      {regModal && (
        <Modal open={regModal} title="Add Hotel Cash Register" onClose={() => setRegModal(false)}>
          <form onSubmit={createRegister} className="space-y-3">
            <input required value={regForm.code} onChange={(e) => setRegForm({ ...regForm, code: e.target.value })} placeholder="Register Code (e.g., FO-REG1)" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <input required value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} placeholder="Register Name (e.g., Front Desk Main Drawer)" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <select value={regForm.department} onChange={(e) => setRegForm({ ...regForm, department: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
              {["Reception", "Restaurant", "Bar", "Housekeeping", "General"].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input value={regForm.location} onChange={(e) => setRegForm({ ...regForm, location: e.target.value })} placeholder="Physical Location" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRegModal(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">Save Register</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Open Shift Modal */}
      {openReg && (
        <Modal open={Boolean(openReg)} title={`Open Shift — ${openReg.name}`} onClose={() => setOpenReg(null)}>
          <form onSubmit={handleOpenShift} className="space-y-3">
            <input required type="number" step="0.01" min="0" value={openFloat} onChange={(e) => setOpenFloat(e.target.value)} placeholder={`Opening Float (${curr})`} className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpenReg(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">Open Shift</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cash Movement Modal */}
      {movShift && (
        <Modal open={Boolean(movShift)} title={`Cash Movement — ${movShift.shiftCode}`} onClose={() => setMovShift(null)}>
          <form onSubmit={handleMovement} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <select value={movForm.direction} onChange={(e) => setMovForm({ ...movForm, direction: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                <option value="IN">IN (Cash Deposit / Sale)</option>
                <option value="OUT">OUT (Paid Out / Withdrawal / Transfer)</option>
              </select>
              <select value={movForm.movementType} onChange={(e) => setMovForm({ ...movForm, movementType: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                <option value="cash_sale">Cash Sale</option>
                <option value="cash_deposit">Cash Deposit</option>
                <option value="petty_cash_expense">Petty Cash Paid Out</option>
                <option value="cash_refund">Cash Refund</option>
                <option value="cash_withdrawal">Cash Safe Drop / Withdrawal</option>
                <option value="register_transfer">Register Transfer</option>
              </select>
            </div>
            {movForm.movementType === "register_transfer" && movForm.direction === "OUT" && (
              <select value={movForm.targetRegisterId} onChange={(e) => setMovForm({ ...movForm, targetRegisterId: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
                <option value="">-- Destination Open Register --</option>
                {registers.filter((r) => r.id !== movShift.registerId && r.hasOpenShift).map((r) => (
                  <option key={r.id} value={r.id}>{r.name} ({r.openShiftCode})</option>
                ))}
              </select>
            )}
            <input required type="number" step="0.01" min="0.01" value={movForm.amount} onChange={(e) => setMovForm({ ...movForm, amount: e.target.value })} placeholder={`Amount (${curr})`} className="w-full rounded-xl border px-3 py-2 text-sm" />
            <input required minLength={2} value={movForm.description} onChange={(e) => setMovForm({ ...movForm, description: e.target.value })} placeholder="Reason / Voucher / Receipt Note" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMovShift(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">Post Movement</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Close Shift Modal */}
      {closeShift && (
        <Modal open={Boolean(closeShift)} title={`Close Shift ${closeShift.shiftCode}`} onClose={() => setCloseShift(null)}>
          <form onSubmit={handleCloseShift} className="space-y-3">
            <p className="text-xs text-slate-600">Expected Closing Cash: <strong>{formatMoney(closeShift.expectedCash, curr)}</strong></p>
            <input required type="number" step="0.01" min="0" value={closeForm.actualCash} onChange={(e) => setCloseForm({ ...closeForm, actualCash: e.target.value })} placeholder="Actual Counted Cash" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <textarea value={closeForm.closingNotes} onChange={(e) => setCloseForm({ ...closeForm, closingNotes: e.target.value })} placeholder="Handover / variance notes..." rows={2} className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCloseShift(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">Close &amp; Reconcile</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Manager Reconcile / Adjustment Modal */}
      {recShift && (
        <Modal open={Boolean(recShift)} title={`Manager Reconciliation — ${recShift.shiftCode}`} onClose={() => setRecShift(null)}>
          <form onSubmit={handleReconcile} className="space-y-3">
            <select value={recForm.actionType} onChange={(e) => setRecForm({ ...recForm, actionType: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
              <option value="manager_review">Manager Sign-Off (Preserve Count &amp; Mark Reviewed)</option>
              <option value="approved_adjustment">Audited Cash Adjustment (Append Ledger Entry)</option>
            </select>
            {recForm.actionType === "approved_adjustment" && (
              <input required type="number" step="0.01" value={recForm.adjustmentDelta} onChange={(e) => setRecForm({ ...recForm, adjustmentDelta: e.target.value })} placeholder="Adjustment (+/-)" className="w-full rounded-xl border px-3 py-2 text-sm" />
            )}
            <textarea required minLength={3} value={recForm.reason} onChange={(e) => setRecForm({ ...recForm, reason: e.target.value })} placeholder="Mandatory audit reason..." rows={2} className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRecShift(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Post Audit Entry</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Shift Ledger Detail Modal */}
      {detail && (
        <Modal open={Boolean(detail)} title={`Shift Ledger — ${detail.shift.shiftCode}`} onClose={() => setDetail(null)}>
          <div className="space-y-4 text-xs">
            <div>
              <strong>Immutable Cash Movements ({detail.movements.length})</strong>
              <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
                {detail.movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-lg border px-3 py-1.5">
                    <div>
                      <span className="font-mono font-semibold">{m.movementCode}</span> &bull; {m.movementType} &bull; {m.description}
                    </div>
                    <span className={`font-bold ${m.direction === "IN" ? "text-emerald-700" : "text-rose-700"}`}>
                      {m.direction === "IN" ? "+" : "-"}{formatMoney(m.amount, m.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <strong>Reconciliation Audit Trail ({detail.reconciliations.length})</strong>
              <ul className="mt-1 space-y-1 text-slate-600">
                {detail.reconciliations.map((rec) => (
                  <li key={rec.id}>{rec.createdAt?.slice(0, 16)} &bull; {rec.actorEmail}: {rec.reconciliationState} (var {formatMoney(rec.variance, curr)}) — {rec.reason}</li>
                ))}
              </ul>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
