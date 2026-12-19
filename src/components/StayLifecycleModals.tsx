"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Modal } from "@/components/Modal";
import { RoomPicker, type PickerRoom } from "@/components/RoomPicker";
import { apiFetch } from "@/lib/api";
import { escapeHtml } from "@/lib/html";

export interface StayFolioItemRow {
  id: string;
  label: string;
  category: string;
  amount: number;
  currency: string;
  isCredit: boolean;
  windowNo: number;
  isVoided: boolean;
  chargeDate: string | null;
  postedBy: string;
}

export interface StayEventRow {
  id: string;
  eventType: string;
  roomNumber: string;
  previousRoom: string;
  previousCheckOut: string | null;
  newCheckOut: string | null;
  feeAmount: number;
  rateDelta: number;
  actorName: string;
  actorRole: string;
  notes: string;
  createdAt: string | null;
}

export interface StaySummaryPayload {
  code: string;
  guestName: string;
  roomNumber: string;
  roomType: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  nights: number;
  nightlyRate: number;
  bookingStatus: string;
  earlyCheckinApproved: boolean;
  earlyCheckinTime: string;
  earlyCheckinFee: number;
  lateCheckoutApproved: boolean;
  lateCheckoutTime: string;
  lateCheckoutFee: number;
  roomMoveCount: number;
  policy: {
    currencyCode: string;
    taxMode: string;
    taxRatePct: number;
    checkInTime: string;
    checkOutTime: string;
    earlyCheckinFeeType: string;
    earlyCheckinFeeValue: number;
    lateCheckoutFeeType: string;
    lateCheckoutFeeValue: number;
    lateCheckoutCutoffTime: string;
  };
  earlyCheckinQuote: {
    isEarly: boolean;
    standardCheckInTime: string;
    evaluatedTime: string;
    suggestedNetAmount: number;
    suggestedTaxAmount: number;
    suggestedGrossAmount: number;
    reason: string;
  };
  lateCheckoutQuote: {
    isLate: boolean;
    tier: "on_time" | "half_day" | "full_night";
    standardCheckOutTime: string;
    cutoffTime: string;
    evaluatedTime: string;
    suggestedNetAmount: number;
    suggestedTaxAmount: number;
    suggestedGrossAmount: number;
    reason: string;
  };
  folio: {
    code: string | null;
    status: string;
    total: number;
    paid: number;
    balance: number;
    items: StayFolioItemRow[];
  };
  events: StayEventRow[];
}

export interface StayTargetRef {
  code: string;
  guestName: string;
  roomNumber: string;
  roomType: string;
  checkInDate?: string | null;
  checkOutDate?: string | null;
  nights?: number;
  nightlyRate?: number;
  balance?: number;
  bookingStatus?: string;
  earlyCheckinTime?: string;
  lateCheckoutTime?: string;
}

function addDaysIso(iso: string, days: number): string {
  const dt = new Date(`${iso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/* ---------------------------------------------------------------------------
 * 1. ENTERPRISE CHECK-OUT SETTLEMENT MODAL (Late C/O Fee + Collect + Print)
 * --------------------------------------------------------------------------- */
export function CheckOutSettlementModal({
  open,
  target,
  currency,
  propertyName,
  canOverrideUnsettled,
  onClose,
  onCompleted,
}: {
  open: boolean;
  target: StayTargetRef | null;
  currency: string;
  propertyName: string;
  canOverrideUnsettled: boolean;
  onClose: () => void;
  onCompleted: (result: {
    code: string;
    guestName: string;
    room: string;
    lateCheckoutFee: number;
    collectedPayment: number;
    finalTotal: number;
    paidAmount: number;
    remainingBalance: number;
    housekeepingTask?: string | null;
  }) => void;
}) {
  const [summary, setSummary] = useState<StaySummaryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [lateAction, setLateAction] = useState<"none" | "charge" | "waive">("none");
  const [lateAmount, setLateAmount] = useState("0");
  const [lateTime, setLateTime] = useState("");
  const [lateReason, setLateReason] = useState("");

  const [collectPayment, setCollectPayment] = useState(false);
  const [payAmount, setPayAmount] = useState("0");
  const [payMethod, setPayMethod] = useState("Card");
  const [payRef, setPayRef] = useState("");
  const [cityLedger, setCityLedger] = useState(false);
  const [cityLedgerReason, setCityLedgerReason] = useState("");
  const [activeSubTab, setActiveSubTab] = useState<"settlement" | "folio" | "timeline">("settlement");
  const [receiptReady, setReceiptReady] = useState<{
    finalTotal: number;
    paidAmount: number;
    remainingBalance: number;
    lateCheckoutFee: number;
    housekeepingTask?: string | null;
  } | null>(null);

  useEffect(() => {
    if (!open || !target) return;
    let cancelled = false;
    setLoading(true);
    setErr(null);
    setReceiptReady(null);
    setActiveSubTab("settlement");
    setCityLedger(false);
    setCityLedgerReason("");
    setPayRef("");
    apiFetch<StaySummaryPayload>(`/front-desk/${encodeURIComponent(target.code)}/stay-summary`)
      .then((res) => {
        if (cancelled) return;
        setSummary(res);
        const alreadyCharged = res.lateCheckoutFee > 0;
        if (res.lateCheckoutQuote.isLate && !alreadyCharged && res.lateCheckoutQuote.suggestedGrossAmount > 0) {
          setLateAction("charge");
          setLateAmount(res.lateCheckoutQuote.suggestedNetAmount.toFixed(2));
        } else {
          setLateAction("none");
          setLateAmount("0");
        }
        setLateTime(res.lateCheckoutTime || res.lateCheckoutQuote.evaluatedTime);
        const projBal =
          res.folio.balance +
          (res.lateCheckoutQuote.isLate && !alreadyCharged ? res.lateCheckoutQuote.suggestedGrossAmount : 0);
        setCollectPayment(projBal > 0.01);
        setPayAmount(projBal.toFixed(2));
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Could not load stay folio");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, target]);

  const baseBalance = summary ? summary.folio.balance : target?.balance ?? 0;
  const estLateFeeGross = useMemo(() => {
    if (lateAction !== "charge" || !summary || summary.lateCheckoutFee > 0) return 0;
    const raw = Math.max(0, Number(lateAmount) || 0);
    if (summary.policy.taxMode === "exclusive" && summary.policy.taxRatePct > 0) {
      return Number((raw * (1 + summary.policy.taxRatePct / 100)).toFixed(2));
    }
    return raw;
  }, [lateAction, lateAmount, summary]);

  const projectedBalance = Math.max(0, Number((baseBalance + estLateFeeGross).toFixed(2)));
  const payingNow = collectPayment ? Math.max(0, Number(payAmount) || 0) : 0;
  const balanceAfterPay = Math.max(0, Number((projectedBalance - payingNow).toFixed(2)));

  useEffect(() => {
    if (!receiptReady && collectPayment) {
      setPayAmount(projectedBalance.toFixed(2));
    }
  }, [projectedBalance, collectPayment, receiptReady]);

  const submitCheckOut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await apiFetch<{
        status: string;
        housekeepingTask?: string | null;
        lateCheckoutFee: number;
        collectedPayment: number;
        finalTotal: number;
        paidAmount: number;
        remainingBalance: number;
      }>(`/front-desk/${encodeURIComponent(target.code)}/check-out`, {
        method: "POST",
        body: JSON.stringify({
          allowUnsettled: cityLedger,
          reason: cityLedger ? cityLedgerReason.trim() || "City Ledger / Post-Checkout Settlement" : "",
          lateCheckoutAction: lateAction,
          lateCheckoutAmount: lateAction === "charge" ? Math.max(0, Number(lateAmount) || 0) : null,
          lateCheckoutTime: lateTime,
          lateCheckoutReason: lateReason.trim(),
          collectPaymentAmount: payingNow,
          paymentMethod: payMethod,
          paymentReference: payRef.trim(),
        }),
      });
      setReceiptReady(res);
      onCompleted({
        code: target.code,
        guestName: target.guestName,
        room: target.roomNumber,
        lateCheckoutFee: res.lateCheckoutFee,
        collectedPayment: res.collectedPayment,
        finalTotal: res.finalTotal,
        paidAmount: res.paidAmount,
        remainingBalance: res.remainingBalance,
        housekeepingTask: res.housekeepingTask,
      });
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Check-out failed");
    } finally {
      setBusy(false);
    }
  };

  const printTaxInvoice = () => {
    if (!target || !summary) return;
    const win = window.open("", "_blank", "width=760,height=880");
    if (!win) return;
    win.opener = null;
    const h = escapeHtml;
    const finalTot = receiptReady?.finalTotal ?? summary.folio.total + estLateFeeGross;
    const finalPaid = receiptReady?.paidAmount ?? summary.folio.paid + payingNow;
    const finalBal = receiptReady?.remainingBalance ?? balanceAfterPay;
    const rowsHtml = summary.folio.items
      .filter((i) => !i.isVoided)
      .map(
        (i) =>
          `<tr><td>${h(i.chargeDate || "—")}</td><td>${h(i.label)}</td><td style="text-align:right">${h(
            currency
          )} ${i.amount.toFixed(2)}</td></tr>`
      )
      .join("");
    win.document.write(`
      <html><head><title>Final Guest Invoice — ${h(target.code)}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 36px; color: #111827; font-size: 13px; }
        .hdr { border-bottom: 2px solid #066839; padding-bottom: 12px; margin-bottom: 18px; display:flex; justify-content:space-between; }
        table { width:100%; border-collapse:collapse; margin: 14px 0; }
        th, td { border-bottom:1px solid #e5e7eb; padding:8px; text-align:left; }
        th { background:#f8fafc; font-size:11px; text-transform:uppercase; }
        .tot { margin-top: 16px; width: 280px; margin-left: auto; }
        .tot div { display:flex; justify-content:space-between; padding:4px 0; }
      </style></head><body>
      <div class="hdr">
        <div><h2 style="margin:0;color:#066839">${h(propertyName)}</h2><div>Tax Invoice &amp; Checkout Folio</div></div>
        <div style="text-align:right"><strong>${h(target.code)}</strong><br/>Room ${h(target.roomNumber)}</div>
      </div>
      <p><strong>Guest:</strong> ${h(summary.guestName)} &nbsp;|&nbsp; <strong>Stay:</strong> ${h(
        summary.checkInDate || "—"
      )} → ${h(summary.checkOutDate || "—")} (${summary.nights} night(s))</p>
      <table>
        <thead><tr><th>Date</th><th>Description</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="tot">
        <div><span>Total Charges:</span><strong>${h(currency)} ${finalTot.toFixed(2)}</strong></div>
        <div><span>Payments Received:</span><strong>${h(currency)} ${finalPaid.toFixed(2)}</strong></div>
        <div style="border-top:1px solid #111;padding-top:6px"><span>Balance Due:</span><strong>${h(currency)} ${finalBal.toFixed(2)}</strong></div>
      </div>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  if (!target) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Checkout & Folio Settlement · ${target.guestName}`}
      subtitle={`${target.code} · Room ${target.roomNumber} (${target.roomType})`}
    >
      {loading ? (
        <div className="py-10 text-center text-body-sm text-light-on-surface-variant">
          Loading live folio, itemized charges, and late check-out policy...
        </div>
      ) : receiptReady ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 space-y-1.5">
            <div className="font-headline text-title-md">✓ Guest Checked Out Successfully</div>
            <p className="text-body-sm">
              Room <strong>{target.roomNumber}</strong> transitioned to <strong>Dirty</strong>.
              {receiptReady.housekeepingTask && (
                <> Auto-created urgent turnover task <strong>{receiptReady.housekeepingTask}</strong>.</>
              )}
            </p>
            <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
              <div className="rounded bg-white/80 p-2">
                <div className="text-slate-500">Final Charges</div>
                <div className="font-mono font-semibold">{currency} {receiptReady.finalTotal.toFixed(2)}</div>
              </div>
              <div className="rounded bg-white/80 p-2">
                <div className="text-slate-500">Total Paid</div>
                <div className="font-mono font-semibold text-emerald-700">{currency} {receiptReady.paidAmount.toFixed(2)}</div>
              </div>
              <div className="rounded bg-white/80 p-2">
                <div className="text-slate-500">Balance Remaining</div>
                <div className="font-mono font-semibold">{currency} {receiptReady.remainingBalance.toFixed(2)}</div>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={printTaxInvoice}
              className="rounded border border-light-outline px-4 py-2 font-label text-label-md inline-flex items-center gap-1.5 hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              Print Final Tax Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-md"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submitCheckOut} className="space-y-4">
          {err && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
              {err}
            </div>
          )}

          <div className="flex gap-2 border-b border-light-outline-variant pb-2">
            {(
              [
                ["settlement", "Settlement & Late C/O"],
                ["folio", `Folio Items (${summary?.folio.items.length ?? 0})`],
                ["timeline", `Stay Log (${summary?.events.length ?? 0})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setActiveSubTab(k)}
                className={`px-3 py-1 rounded text-xs font-semibold ${
                  activeSubTab === k
                    ? "bg-light-primary text-light-on-primary"
                    : "text-light-on-surface-variant hover:bg-light-surface-container-low"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {activeSubTab === "folio" && summary && (
            <div className="max-h-64 overflow-y-auto rounded-lg border border-light-outline-variant divide-y divide-light-outline-variant/60 text-xs">
              {summary.folio.items.length === 0 ? (
                <div className="p-4 text-center text-light-on-surface-variant">No itemized charges posted yet.</div>
              ) : (
                summary.folio.items.map((fi) => (
                  <div key={fi.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-light-on-surface">{fi.label}</div>
                      <div className="text-[11px] text-light-on-surface-variant">
                        {fi.category} · {fi.chargeDate || "—"}
                      </div>
                    </div>
                    <span className={`font-mono font-semibold ${fi.amount < 0 ? "text-emerald-700" : ""}`}>
                      {currency} {fi.amount.toFixed(2)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeSubTab === "timeline" && summary && (
            <div className="max-h-64 overflow-y-auto rounded-lg border border-light-outline-variant p-3 space-y-2.5 text-xs">
              {summary.events.length === 0 ? (
                <div className="text-center text-light-on-surface-variant py-4">No stay lifecycle events yet.</div>
              ) : (
                summary.events.map((ev) => (
                  <div key={ev.id} className="border-l-2 border-light-primary/40 pl-2.5">
                    <div className="font-semibold capitalize">{ev.eventType.replace(/_/g, " ")}</div>
                    {ev.notes && <div className="text-light-on-surface-variant">{ev.notes}</div>}
                    <div className="text-[11px] text-light-on-surface-variant/80">
                      {ev.actorName} ({ev.actorRole})
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeSubTab === "settlement" && (
            <div className="space-y-4">
              {/* Late Check-Out Policy Detector */}
              {summary && (
                <div
                  className={`rounded-xl border p-3.5 space-y-2.5 ${
                    summary.lateCheckoutQuote.isLate && summary.lateCheckoutFee === 0
                      ? "border-amber-300 bg-amber-50/70"
                      : "border-light-outline-variant bg-light-surface-container-low"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-light-on-surface">
                      Late Check-Out Check (Std: {summary.policy.checkOutTime} · Cutoff: {summary.policy.lateCheckoutCutoffTime})
                    </div>
                    {summary.lateCheckoutFee > 0 ? (
                      <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-semibold">
                        Already Charged ({currency} {summary.lateCheckoutFee.toFixed(2)})
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-amber-900">
                        {summary.lateCheckoutQuote.reason}
                      </span>
                    )}
                  </div>

                  {summary.lateCheckoutFee === 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          ["none", "No Late Fee"],
                          ["charge", `Charge (${summary.lateCheckoutQuote.tier === "full_night" ? "Full Night" : "Policy Fee"})`],
                          ["waive", "Waive / VIP Comp"],
                        ] as const
                      ).map(([act, lbl]) => (
                        <button
                          key={act}
                          type="button"
                          onClick={() => {
                            setLateAction(act);
                            if (act === "charge" && Number(lateAmount) <= 0) {
                              setLateAmount(
                                (summary.lateCheckoutQuote.suggestedNetAmount || Math.round(summary.nightlyRate * 0.5)).toFixed(2)
                              );
                            }
                          }}
                          className={`py-1.5 px-2.5 rounded border text-xs font-semibold ${
                            lateAction === act
                              ? "border-light-primary bg-light-primary text-light-on-primary"
                              : "border-light-outline bg-light-surface text-light-on-surface"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  )}

                  {lateAction === "charge" && summary.lateCheckoutFee === 0 && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="text-xs space-y-1">
                        <span className="text-light-on-surface-variant font-medium">
                          Pre-Tax Fee ({currency})
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={lateAmount}
                          onChange={(e) => setLateAmount(e.target.value)}
                          className="w-full rounded border border-light-outline px-2.5 py-1.5 bg-white font-mono text-xs"
                        />
                      </label>
                      <label className="text-xs space-y-1">
                        <span className="text-light-on-surface-variant font-medium">Actual Departure Time</span>
                        <input
                          type="time"
                          value={lateTime}
                          onChange={(e) => setLateTime(e.target.value)}
                          className="w-full rounded border border-light-outline px-2.5 py-1.5 bg-white font-mono text-xs"
                        />
                      </label>
                    </div>
                  )}
                  {lateAction === "waive" && (
                    <input
                      type="text"
                      value={lateReason}
                      onChange={(e) => setLateReason(e.target.value)}
                      placeholder="Complimentary / Loyalty reason (audited)..."
                      className="w-full rounded border border-light-outline px-2.5 py-1.5 bg-white text-xs"
                    />
                  )}
                </div>
              )}

              {/* Folio Balance + Instant Collection */}
              <div className="rounded-xl border border-light-outline-variant p-3.5 space-y-3">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded bg-light-surface-container-low p-2.5">
                    <div className="text-light-on-surface-variant">Current Balance</div>
                    <div className="font-mono font-semibold text-sm">{currency} {baseBalance.toFixed(2)}</div>
                  </div>
                  <div className="rounded bg-light-surface-container-low p-2.5">
                    <div className="text-light-on-surface-variant">+ New Late C/O Fee</div>
                    <div className="font-mono font-semibold text-sm">{currency} {estLateFeeGross.toFixed(2)}</div>
                  </div>
                  <div className="rounded bg-light-primary-container/30 p-2.5">
                    <div className="text-light-on-surface-variant font-semibold">Total Due Now</div>
                    <div className="font-mono font-bold text-sm text-light-primary">
                      {currency} {projectedBalance.toFixed(2)}
                    </div>
                  </div>
                </div>

                {projectedBalance > 0.01 && (
                  <div className="space-y-2.5 pt-1 border-t border-light-outline-variant">
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={collectPayment}
                        onChange={(e) => {
                          setCollectPayment(e.target.checked);
                          if (e.target.checked) setCityLedger(false);
                        }}
                      />
                      Collect Final Settlement Payment Now
                    </label>

                    {collectPayment && (
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="text-light-on-surface-variant">Amount ({currency})</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            className="w-full rounded border border-light-outline px-2.5 py-1.5 font-mono"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-light-on-surface-variant">Method</span>
                          <select
                            value={payMethod}
                            onChange={(e) => setPayMethod(e.target.value)}
                            className="w-full rounded border border-light-outline px-2 py-1.5 bg-light-surface"
                          >
                            <option value="Card">Card / POS Terminal</option>
                            <option value="Cash">Cash</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-light-on-surface-variant">Auth / Ref #</span>
                          <input
                            type="text"
                            value={payRef}
                            onChange={(e) => setPayRef(e.target.value)}
                            placeholder="Optional"
                            className="w-full rounded border border-light-outline px-2.5 py-1.5"
                          />
                        </label>
                      </div>
                    )}

                    {balanceAfterPay > 0.01 && canOverrideUnsettled && (
                      <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 space-y-1.5 text-xs">
                        <label className="flex items-center gap-2 font-semibold text-amber-900">
                          <input
                            type="checkbox"
                            checked={cityLedger}
                            onChange={(e) => setCityLedger(e.target.checked)}
                          />
                          Authorize City Ledger / Corporate Checkout with Remaining Balance ({currency} {balanceAfterPay.toFixed(2)})
                        </label>
                        {cityLedger && (
                          <input
                            type="text"
                            value={cityLedgerReason}
                            onChange={(e) => setCityLedgerReason(e.target.value)}
                            placeholder="Company billing approval / invoice reference..."
                            className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-2 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={printTaxInvoice}
              disabled={!summary}
              className="rounded border border-light-outline px-3.5 py-2 text-xs font-semibold hover:bg-light-surface-container-low inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[16px]">receipt_long</span>
              Preview Folio
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-light-outline px-4 py-2 font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || (balanceAfterPay > 0.01 && !cityLedger)}
                className="rounded bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-md disabled:opacity-50"
              >
                {busy ? "Finalizing Checkout..." : "Finalize Check-Out"}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}

/* ---------------------------------------------------------------------------
 * 2. ENTERPRISE ROOM CHANGE / UPGRADE / DOWNGRADE MODAL
 * --------------------------------------------------------------------------- */
export function RoomChangeModal({
  open,
  target,
  currency,
  rooms,
  onClose,
  onMoved,
}: {
  open: boolean;
  target: StayTargetRef | null;
  currency: string;
  rooms?: PickerRoom[];
  onClose: () => void;
  onMoved: (res: { oldRoom: string; newRoom: string; grossDelta: number }) => void;
}) {
  const [newRoom, setNewRoom] = useState("");
  const [pickedRoom, setPickedRoom] = useState<PickerRoom | undefined>(undefined);
  const [strategy, setStrategy] = useState<"keep_original" | "use_target_rate" | "custom_rate">("keep_original");
  const [customRate, setCustomRate] = useState("");
  const [overrideDirty, setOverrideDirty] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !target) return;
    setNewRoom("");
    setPickedRoom(undefined);
    setStrategy("keep_original");
    setCustomRate(String(target.nightlyRate ?? ""));
    setOverrideDirty(false);
    setReason("");
    setErr(null);
  }, [open, target]);

  if (!target) return null;

  const isTargetNotInspected =
    target.bookingStatus === "Checked In" &&
    pickedRoom &&
    pickedRoom.housekeeping &&
    !["Inspected", "Clean"].includes(pickedRoom.housekeeping);

  const submitMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoom.trim() || reason.trim().length < 2) {
      setErr("A reason (minimum 2 characters) is required to move rooms.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await apiFetch<{
        oldRoom: string;
        newRoom: string;
        grossDelta: number;
      }>(`/reservations/${encodeURIComponent(target.code)}/move-room`, {
        method: "POST",
        body: JSON.stringify({
          newRoomNumber: newRoom.trim(),
          reason: reason.trim(),
          rateStrategy: strategy,
          customNightlyRate: strategy === "custom_rate" ? Number(customRate) || 0 : null,
          overrideDirtyRoom: overrideDirty,
        }),
      });
      onMoved(res);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Room move failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Room Change / Upgrade · ${target.guestName}`}
      subtitle={`${target.code} · Currently in ${target.roomNumber || "Unassigned"} (${target.roomType})`}
    >
      <form onSubmit={submitMove} className="space-y-4">
        {err && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            {err}
          </div>
        )}
        <div>
          <label className="block text-label-sm font-medium mb-1">Select Target Room / Villa / Dorm Bed *</label>
          <RoomPicker
            value={newRoom}
            onChange={(num, rm) => {
              setNewRoom(num);
              setPickedRoom(rm);
            }}
            rooms={rooms}
            filterRoom={(r) => r.number !== target.roomNumber}
            showAvailableToggle
            defaultOnlyAvailable
            required
          />
          {pickedRoom && (
            <div className="mt-1.5 text-xs text-light-on-surface-variant flex items-center justify-between">
              <span>
                {pickedRoom.type} · Base Rate: <strong>{currency} {(pickedRoom.baseRate ?? 0).toFixed(2)}/nt</strong>
              </span>
              <span>Status: {pickedRoom.operationalStatus || pickedRoom.housekeeping || pickedRoom.occupancy}</span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-label-sm font-medium">Rate Strategy for Remaining Nights</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                ["keep_original", "Keep Original Rate", "Complimentary upgrade"],
                ["use_target_rate", "New Room Rate", "Re-price & post delta"],
                ["custom_rate", "Custom Rate", "Manual override"],
              ] as const
            ).map(([val, title, sub]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStrategy(val)}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  strategy === val
                    ? "border-light-primary bg-light-primary-container/25"
                    : "border-light-outline-variant bg-light-surface"
                }`}
              >
                <div className="text-xs font-semibold text-light-on-surface">{title}</div>
                <div className="text-[11px] text-light-on-surface-variant">{sub}</div>
              </button>
            ))}
          </div>
          {strategy === "custom_rate" && (
            <input
              type="number"
              step="0.01"
              min="0"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder={`Negotiated nightly rate (${currency})`}
              className="w-full rounded border border-light-outline px-3 py-2 text-sm font-mono"
            />
          )}
        </div>

        {isTargetNotInspected && (
          <label className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-900">
            <input
              type="checkbox"
              checked={overrideDirty}
              onChange={(e) => setOverrideDirty(e.target.checked)}
            />
            Target unit is currently <strong>{pickedRoom?.housekeeping}</strong> — Override housekeeping inspection gate
          </label>
        )}

        <div>
          <label className="block text-label-sm font-medium mb-1">
            Mandatory Audit Reason <span className="text-light-error">*</span>
          </label>
          <input
            type="text"
            required
            minLength={2}
            placeholder="e.g. Guest upgrade request, AC fault relocation..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded border border-light-outline px-3 py-2 text-body-sm bg-light-surface"
          />
          <div className="flex flex-wrap gap-1 pt-1">
            {["Guest upgrade request", "Guest room preference", "Maintenance relocation", "Group proximity"].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setReason(chip)}
                className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2 py-0.5 text-[11px] hover:border-light-primary"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded border border-light-outline px-4 py-2 text-label-md">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !newRoom || reason.trim().length < 2}
            className="rounded bg-light-primary text-light-on-primary px-5 py-2 text-label-md font-medium disabled:opacity-50"
          >
            {busy ? "Moving..." : "Confirm Room Change"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------------------------------------------------------------------
 * 3. ENTERPRISE STAY EXTENSION / EARLY DEPARTURE MODAL
 * --------------------------------------------------------------------------- */
export function StayExtensionModal({
  open,
  target,
  currency,
  onClose,
  onExtended,
}: {
  open: boolean;
  target: StayTargetRef | null;
  currency: string;
  onClose: () => void;
  onExtended: (res: { checkOutDate: string; nights: number; netTotalDelta: number }) => void;
}) {
  const [newCo, setNewCo] = useState("");
  const [rateMode, setRateMode] = useState<"original_rate" | "current_rate" | "custom_rate">("original_rate");
  const [customRate, setCustomRate] = useState("");
  const [earlyDepFee, setEarlyDepFee] = useState("0");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !target) return;
    const baseCo = target.checkOutDate || addDaysIso(new Date().toISOString().slice(0, 10), 1);
    setNewCo(baseCo);
    setRateMode("original_rate");
    setCustomRate(String(target.nightlyRate ?? ""));
    setEarlyDepFee("0");
    setReason("");
    setErr(null);
  }, [open, target]);

  if (!target) return null;

  const ciIso = target.checkInDate || "";
  const oldCoIso = target.checkOutDate || "";
  const deltaDays =
    oldCoIso && newCo
      ? Math.round((new Date(`${newCo}T00:00:00Z`).getTime() - new Date(`${oldCoIso}T00:00:00Z`).getTime()) / 86400000)
      : 0;
  const estRate =
    rateMode === "custom_rate" ? Math.max(0, Number(customRate) || 0) : Number(target.nightlyRate || 0);
  const estDelta = deltaDays * estRate + (deltaDays < 0 ? Math.max(0, Number(earlyDepFee) || 0) : 0);

  const submitExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCo) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await apiFetch<{
        checkOutDate: string;
        nights: number;
        netTotalDelta: number;
      }>(`/reservations/${encodeURIComponent(target.code)}/extend-stay`, {
        method: "POST",
        body: JSON.stringify({
          newCheckOutDate: newCo,
          rateMode,
          customNightlyRate: rateMode === "custom_rate" ? Number(customRate) || 0 : null,
          earlyDepartureFee: deltaDays < 0 ? Math.max(0, Number(earlyDepFee) || 0) : 0,
          reason: reason.trim(),
        }),
      });
      onExtended(res);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Could not update stay dates");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Extend or Shorten Stay · ${target.guestName}`}
      subtitle={`${target.code} · Room ${target.roomNumber || "TBD"} · Current Checkout: ${oldCoIso || "—"}`}
    >
      <form onSubmit={submitExtension} className="space-y-4">
        {err && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            {err}
          </div>
        )}

        <div>
          <label className="block text-label-sm font-medium mb-1">New Check-Out Date</label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              required
              min={ciIso ? addDaysIso(ciIso, 1) : undefined}
              value={newCo}
              onChange={(e) => setNewCo(e.target.value)}
              className="rounded border border-light-outline px-3 py-2 font-mono text-sm bg-light-surface"
            />
            {[1, 2, 3, -1].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => oldCoIso && setNewCo(addDaysIso(oldCoIso, d))}
                className="px-2.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-xs font-semibold hover:bg-light-surface-container"
              >
                {d > 0 ? `+${d} Nt` : `${d} Nt`}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-label-sm font-medium">Extension Pricing Policy</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["original_rate", "Booked Rate"],
                ["current_rate", "Live BAR Rate"],
                ["custom_rate", "Custom Rate"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRateMode(k)}
                className={`py-2 px-2.5 rounded border text-xs font-semibold ${
                  rateMode === k
                    ? "border-light-primary bg-light-primary text-light-on-primary"
                    : "border-light-outline-variant bg-light-surface"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {rateMode === "custom_rate" && (
            <input
              type="number"
              step="0.01"
              min="0"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder={`Custom rate per night (${currency})`}
              className="w-full rounded border border-light-outline px-3 py-2 text-sm font-mono"
            />
          )}
        </div>

        {deltaDays < 0 && (
          <div>
            <label className="block text-label-sm font-medium mb-1">
              Early Departure Penalty Fee ({currency}, optional)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={earlyDepFee}
              onChange={(e) => setEarlyDepFee(e.target.value)}
              className="w-full rounded border border-light-outline px-3 py-2 font-mono text-sm"
            />
          </div>
        )}

        <div className="rounded-lg bg-light-surface-container-low p-3 text-xs flex items-center justify-between">
          <span>
            Change: <strong>{deltaDays >= 0 ? `+${deltaDays}` : deltaDays} night(s)</strong>
          </span>
          <span>
            Est. Folio Adjustment (excl. tax):{" "}
            <strong className={estDelta >= 0 ? "text-light-primary" : "text-emerald-700"}>
              {estDelta >= 0 ? "+" : ""}{currency} {estDelta.toFixed(2)}
            </strong>
          </span>
        </div>

        <div>
          <label className="block text-label-sm font-medium mb-1">Note / Reason (Optional)</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Guest extended beach holiday by 2 nights"
            className="w-full rounded border border-light-outline px-3 py-2 text-body-sm bg-light-surface"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded border border-light-outline px-4 py-2 text-label-md">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || deltaDays === 0}
            className="rounded bg-light-primary text-light-on-primary px-5 py-2 text-label-md font-medium disabled:opacity-50"
          >
            {busy ? "Updating Folio..." : "Confirm Date Change"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------------------------------------------------------------------
 * 4. EARLY CHECK-IN / LATE CHECK-OUT PRE-APPROVAL & FEE MODAL
 * --------------------------------------------------------------------------- */
export function EarlyLateTimeModal({
  open,
  mode,
  target,
  currency,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: "early_checkin" | "late_checkout";
  target: StayTargetRef | null;
  currency: string;
  onClose: () => void;
  onSaved: (res: { requestedTime: string; feePosted: number }) => void;
}) {
  const [reqTime, setReqTime] = useState(mode === "early_checkin" ? "10:00" : "16:00");
  const [feeAction, setFeeAction] = useState<"charge" | "waive" | "none">("charge");
  const [feeAmount, setFeeAmount] = useState("");
  const [reason, setReason] = useState("");
  const [summary, setSummary] = useState<StaySummaryPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !target) return;
    setReqTime(mode === "early_checkin" ? target.earlyCheckinTime || "10:00" : target.lateCheckoutTime || "16:00");
    setFeeAction("charge");
    setReason("");
    setErr(null);
    apiFetch<StaySummaryPayload>(`/front-desk/${encodeURIComponent(target.code)}/stay-summary`)
      .then((res) => {
        setSummary(res);
        const suggested =
          mode === "early_checkin"
            ? res.earlyCheckinQuote.suggestedNetAmount
            : res.lateCheckoutQuote.suggestedNetAmount;
        setFeeAmount((suggested || Math.round(res.nightlyRate * 0.5)).toFixed(2));
      })
      .catch(() => {
        setFeeAmount(target.nightlyRate ? (target.nightlyRate * 0.5).toFixed(2) : "0.00");
      });
  }, [open, mode, target]);

  if (!target) return null;

  const submitTimeReq = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await apiFetch<{ requestedTime: string; feePosted: number }>(
        `/front-desk/${encodeURIComponent(target.code)}/time-request`,
        {
          method: "POST",
          body: JSON.stringify({
            requestType: mode,
            requestedTime: reqTime,
            feeAction,
            feeAmount: feeAction === "charge" ? Math.max(0, Number(feeAmount) || 0) : null,
            reason: reason.trim(),
          }),
        }
      );
      onSaved(res);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Could not save request");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${mode === "early_checkin" ? "Early Check-In" : "Late Check-Out"} Approval · ${target.guestName}`}
      subtitle={`${target.code} · Room ${target.roomNumber || "Unassigned"}${
        mode === "early_checkin" ? " (Also prioritizes Housekeeping turnaround to Urgent)" : ""
      }`}
    >
      <form onSubmit={submitTimeReq} className="space-y-4">
        {err && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            {err}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-label-sm font-medium mb-1">
              {mode === "early_checkin" ? "Approved Arrival Time" : "Approved Departure Time"}
            </label>
            <input
              type="time"
              required
              value={reqTime}
              onChange={(e) => setReqTime(e.target.value)}
              className="w-full rounded border border-light-outline px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-label-sm font-medium mb-1">Quick Presets</label>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(mode === "early_checkin" ? ["09:00", "11:00", "12:30"] : ["13:00", "15:00", "18:00"]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setReqTime(t)}
                  className={`px-2.5 py-1.5 rounded border text-xs font-mono ${
                    reqTime === t ? "border-light-primary bg-light-primary text-light-on-primary" : "border-light-outline"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["charge", "Post Fee to Folio"],
              ["waive", "Complimentary / VIP"],
              ["none", "Approve Time Only"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFeeAction(k)}
              className={`py-2 px-2 rounded border text-xs font-semibold ${
                feeAction === k
                  ? "border-light-primary bg-light-primary text-light-on-primary"
                  : "border-light-outline bg-light-surface"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {feeAction === "charge" && (
          <div>
            <label className="block text-label-sm font-medium mb-1">
              Pre-Tax Fee Amount ({currency})
              {summary ? ` · Std ${mode === "early_checkin" ? summary.policy.checkInTime : summary.policy.checkOutTime}` : ""}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={feeAmount}
              onChange={(e) => setFeeAmount(e.target.value)}
              className="w-full rounded border border-light-outline px-3 py-2 font-mono text-sm"
            />
          </div>
        )}

        <div>
          <label className="block text-label-sm font-medium mb-1">Audit Note</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Early morning international flight arrival / VIP late request"
            className="w-full rounded border border-light-outline px-3 py-2 text-body-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded border border-light-outline px-4 py-2 text-label-md">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded bg-light-primary text-light-on-primary px-5 py-2 text-label-md font-medium"
          >
            {busy ? "Saving..." : "Confirm & Sync"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------------------------------------------------------------------
 * 5. GUEST STAY PASS QR MODAL (Scannable Self-Service Portal QR + Print Sheet)
 * --------------------------------------------------------------------------- */
export function StayQrPassModal({
  open,
  target,
  propertyName,
  onClose,
}: {
  open: boolean;
  target: StayTargetRef | null;
  propertyName: string;
  onClose: () => void;
}) {
  const [stayUrl, setStayUrl] = useState("");
  const [checkinUrl, setCheckinUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !target) return;
    let cancelled = false;
    setLoading(true);
    setErr(null);
    setQrDataUrl("");
    apiFetch<{ checkinToken: string }>(`/reservations/${encodeURIComponent(target.code)}/checkin-link`, {
      method: "POST",
    })
      .then(async (res) => {
        if (cancelled) return;
        const origin = typeof window !== "undefined" ? window.location.origin : "https://vorwik.com";
        const sUrl = `${origin}/stay/${encodeURIComponent(res.checkinToken)}`;
        const cUrl = `${origin}/checkin/${encodeURIComponent(res.checkinToken)}`;
        setStayUrl(sUrl);
        setCheckinUrl(cUrl);
        const png = await QRCode.toDataURL(sUrl, {
          width: 240,
          margin: 1,
          color: { dark: "#0D3B2E", light: "#FFFFFF" },
        });
        if (!cancelled) setQrDataUrl(png);
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Could not generate Stay Pass QR");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, target]);

  if (!target) return null;

  const printQrCard = () => {
    if (!qrDataUrl) return;
    const win = window.open("", "_blank", "width=540,height=700");
    if (!win) return;
    win.opener = null;
    const h = escapeHtml;
    win.document.write(`
      <html><head><title>Guest Stay Pass QR — ${h(target.code)}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 36px; text-align:center; color:#111827; }
        .card { border:2px solid #0D3B2E; border-radius:16px; padding:28px; max-width:360px; margin:0 auto; }
        .hotel { font-size:18px; font-weight:700; color:#0D3B2E; }
        .sub { font-size:12px; color:#4b5563; margin:4px 0 16px; }
        img { width:220px; height:220px; margin:10px auto; display:block; }
        .bullets { text-align:left; font-size:12px; margin-top:14px; color:#374151; line-height:1.6; }
      </style></head><body>
      <div class="card">
        <div class="hotel">${h(propertyName)}</div>
        <div class="sub">${h(target.guestName)} · ${h(target.code)} ${target.roomNumber ? `· Rm ${h(target.roomNumber)}` : ""}</div>
        <img src="${qrDataUrl}" alt="Stay Pass QR" />
        <div style="font-size:13px;font-weight:700;color:#066839">Scan to Manage Your Stay</div>
        <ul class="bullets">
          <li>Extend your stay &amp; check live availability</li>
          <li>Request Early Check-In or Late Check-Out</li>
          <li>Request room upgrades &amp; view live folio</li>
          <li>Express Self Check-Out &amp; digital receipt</li>
        </ul>
      </div>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Guest Stay Pass QR · ${target.guestName}`}
      subtitle={`${target.code}${target.roomNumber ? ` · Room ${target.roomNumber}` : ""} — Guests scan for self-service Extensions, Late C/O, Upgrades & Express C/O`}
    >
      <div className="space-y-4 text-center">
        {loading ? (
          <div className="py-10 text-sm text-light-on-surface-variant">Generating secure QR token...</div>
        ) : err ? (
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900">{err}</div>
        ) : (
          <>
            {qrDataUrl && (
              <div className="inline-block rounded-2xl border-2 border-[#0D3B2E]/20 bg-white p-4 shadow-sm">
                <img src={qrDataUrl} alt="Guest Stay Pass QR" className="w-52 h-52 mx-auto" />
              </div>
            )}
            <div className="text-xs text-light-on-surface-variant space-y-1">
              <div className="font-mono break-all bg-light-surface-container-low rounded px-3 py-1.5 border border-light-outline-variant">
                {stayUrl}
              </div>
              {checkinUrl && (
                <div className="text-[11px]">Pre-Check-In Link: <span className="font-mono">{checkinUrl}</span></div>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(stayUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="rounded border border-light-outline px-4 py-2 text-xs font-semibold hover:bg-light-surface-container-low"
              >
                {copied ? "Copied Link ✓" : "Copy Stay Pass URL"}
              </button>
              <a
                href={stayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-light-primary text-light-primary px-4 py-2 text-xs font-semibold hover:bg-light-primary-container/20"
              >
                Preview Portal ↗
              </a>
              <button
                type="button"
                onClick={printQrCard}
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">print</span>
                Print Stay QR Card
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ---------------------------------------------------------------------------
 * 6. FRONT DESK GUEST QR SELF-SERVICE REQUESTS APPROVAL QUEUE
 * --------------------------------------------------------------------------- */
export interface StayQrRequestRow {
  id: string;
  reservationCode: string;
  guestName: string;
  roomNumber: string;
  source: string;
  requestType: "stay_extension" | "early_checkin" | "late_checkout" | "room_change" | "express_checkout" | string;
  requestedCheckOut: string | null;
  deltaNights: number;
  requestedTime: string;
  targetRoomType: string;
  targetRoomNumber: string;
  quotedAmount: number;
  currency: string;
  guestNotes: string;
  status: string;
  feeWaived: boolean;
  reviewedBy: string;
  staffNotes: string;
  createdAt: string | null;
}

export function GuestQrRequestsPanel({
  requests,
  rooms,
  onChanged,
  onTriggerExpressCheckout,
}: {
  requests: StayQrRequestRow[];
  rooms: PickerRoom[];
  onChanged: (notice: string) => Promise<void> | void;
  onTriggerExpressCheckout?: (req: StayQrRequestRow) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [roomAssignMap, setRoomAssignMap] = useState<Record<string, string>>({});

  const pending = requests.filter((r) => r.status === "pending");
  const recent = requests.filter((r) => r.status !== "pending").slice(0, 6);

  const decide = async (
    req: StayQrRequestRow,
    decision: "approve" | "decline",
    waiveFee = false
  ) => {
    if (req.requestType === "express_checkout" && decision === "approve" && onTriggerExpressCheckout) {
      await apiFetch(`/front-desk/qr-requests/${encodeURIComponent(req.id)}/decide`, {
        method: "POST",
        body: JSON.stringify({ decision: "approve", waiveFee: false, staffNotes: "Opened settlement drawer" }),
      });
      await onChanged(`Express Check-Out acknowledged for ${req.guestName}.`);
      onTriggerExpressCheckout(req);
      return;
    }

    setBusyId(req.id);
    setErr(null);
    try {
      const targetRm = roomAssignMap[req.id] || "";
      const res = await apiFetch<{ appliedCharge?: number; feeWaived?: boolean }>(
        `/front-desk/qr-requests/${encodeURIComponent(req.id)}/decide`,
        {
          method: "POST",
          body: JSON.stringify({
            decision,
            waiveFee,
            targetRoomNumber: req.requestType === "room_change" ? targetRm : "",
            staffNotes:
              decision === "decline"
                ? "Declined due to availability / policy"
                : waiveFee
                ? "Approved (Complimentary fee waiver)"
                : "Approved & synced to folio",
          }),
        }
      );
      const label = req.requestType.replace(/_/g, " ");
      const amtText =
        decision === "approve" && res.appliedCharge && res.appliedCharge > 0
          ? ` (${req.currency} ${res.appliedCharge.toFixed(2)} posted)`
          : res.feeWaived
          ? " (Fee waived)"
          : "";
      await onChanged(
        `${decision === "approve" ? "Approved" : "Declined"} ${req.guestName}'s ${label}${amtText}.`
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not process guest QR request");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-title-lg text-light-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-light-primary">qr_code_scanner</span>
            Guest QR Self-Service Queue
            {pending.length > 0 && (
              <span className="rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 text-xs font-bold">
                {pending.length} Pending
              </span>
            )}
          </h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Stay Extensions, Early Check-In, Late Check-Out, Room Upgrades &amp; Express Check-Out scanned from Guest Stay Pass or In-Room QR.
          </p>
        </div>
      </div>

      {err && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">{err}</div>
      )}

      {pending.length === 0 ? (
        <div className="rounded-lg bg-light-surface-container-low p-4 text-xs text-light-on-surface-variant text-center">
          No pending guest QR requests right now. Print or share any guest&apos;s Stay Pass QR from Arrivals or In-House.
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((q) => (
            <div
              key={q.id}
              className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-light-primary">{q.reservationCode}</span>
                  <span className="font-semibold text-sm text-light-on-surface">{q.guestName}</span>
                  <span className="rounded-full bg-white border border-light-outline-variant px-2 py-0.5 text-[11px] font-semibold capitalize">
                    {q.requestType.replace(/_/g, " ")}
                  </span>
                  {q.roomNumber && (
                    <span className="text-xs text-light-on-surface-variant">Room {q.roomNumber}</span>
                  )}
                </div>
                <div className="text-xs text-light-on-surface-variant">
                  {q.requestedCheckOut && (
                    <span>New Check-Out: <strong>{q.requestedCheckOut}</strong> ({q.deltaNights >= 0 ? `+${q.deltaNights}` : q.deltaNights} nt) · </span>
                  )}
                  {q.requestedTime && <span>Requested Time: <strong>{q.requestedTime}</strong> · </span>}
                  {q.targetRoomType && <span>Requested Room Type: <strong>{q.targetRoomType}</strong> · </span>}
                  {q.quotedAmount > 0 && (
                    <span>Quote: <strong className="font-mono">{q.currency} {q.quotedAmount.toFixed(2)}</strong></span>
                  )}
                  {q.guestNotes && <span> · Note: &ldquo;{q.guestNotes}&rdquo;</span>}
                </div>
                {q.requestType === "room_change" && (
                  <div className="pt-1.5 max-w-xs">
                    <RoomPicker
                      compact
                      value={roomAssignMap[q.id] || ""}
                      onChange={(rm) => setRoomAssignMap((prev) => ({ ...prev, [q.id]: rm }))}
                      rooms={rooms}
                      filterRoom={(r) => r.number !== q.roomNumber}
                      showAvailableToggle
                      defaultOnlyAvailable
                      placeholder="Select target room for upgrade..."
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === q.id || (q.requestType === "room_change" && !roomAssignMap[q.id])}
                  onClick={() => decide(q, "approve", false)}
                  className="rounded-lg bg-light-primary text-light-on-primary px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  {q.requestType === "express_checkout" ? "Open Settlement →" : "Approve & Post"}
                </button>
                {["early_checkin", "late_checkout", "room_change"].includes(q.requestType) && (
                  <button
                    type="button"
                    disabled={busyId === q.id || (q.requestType === "room_change" && !roomAssignMap[q.id])}
                    onClick={() => decide(q, "approve", true)}
                    className="rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    Approve (Waive Fee)
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === q.id}
                  onClick={() => decide(q, "decline", false)}
                  className="rounded-lg border border-rose-300 bg-rose-50 text-rose-900 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <div className="pt-2 border-t border-light-outline-variant space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-variant">
            Recently Processed QR Requests
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {recent.map((q) => (
              <div
                key={q.id}
                className="rounded-lg bg-light-surface-container-low px-3 py-2 flex items-center justify-between gap-2"
              >
                <span className="truncate">
                  <strong>{q.guestName}</strong> ({q.reservationCode}) · {q.requestType.replace(/_/g, " ")}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                    q.status === "approved" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {q.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

