"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";
import { billingApi } from "@/lib/billingApi";

interface NightAuditPreview {
  propertyName: string;
  currencyCode: string;
  businessDate: string;
  alreadyRunToday: boolean;
  inHouseCount: number;
  inHouseRooms: { code: string; guestName: string; roomNumber: string; roomType: string; nightlyRate: number }[];
  pendingArrivals: { code: string; guestName: string; roomNumber: string; nightlyRate: number; checkInDate: string | null }[];
  unsettledDepartures: { code: string; guestName: string; roomNumber: string; checkOutDate: string }[];
  estimatedRoomRevenue: number;
  estimatedTax: number;
  history: {
    id: string;
    businessDate: string;
    status: string;
    roomsPosted: number;
    roomRevenuePosted: number;
    taxPosted: number;
    noShowsMarked: number;
    runByEmail: string;
    flashReport: { occupancyPct?: number; adr?: number; revpar?: number };
  }[];
}

interface CashShift {
  id: string;
  staffName: string;
  staffEmail: string;
  status: "Open" | "Closed";
  openingCash: number;
  cashCollected: number;
  cardPosCollected: number;
  bankTransferCollected: number;
  expectedCash: number;
  actualCash: number | null;
  variance: number | null;
  handoverNotes: string;
  openedAt: string | null;
  closedAt: string | null;
}

export default function NightAuditAndShiftsPage() {
  const { selectedProperty } = useAppContext();
  const { status: authStatus, activeProperty, hasPermission, reloadProperties } = useBackend();
  const canAudit = hasPermission("operations:manage");
  const canCloseDay = hasPermission("billing:night_audit:close");
  const canReopenDay = hasPermission("billing:night_audit:reopen");
  const canExport = hasPermission("analytics:read");
  const currency = selectedProperty.currencyCode || "USD";

  const [preview, setPreview] = useState<NightAuditPreview | null>(null);
  const [naStatus, setNaStatus] = useState<{
    businessDate: string;
    timezone: string;
    dayStatus: string;
    openCashShiftsCount: number;
    failedPostingsCount: number;
    eligibleStays: { reservationCode: string; guestName: string; roomNumber: string; nightlyRate: number; postedForBusinessDate: boolean }[];
    closuresHistory: { businessDate: string; status: string; roomsPosted: number; closedBy: string; reopenedBy: string; reopenReason: string }[];
  } | null>(null);
  const [reopenDate, setReopenDate] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [shifts, setShifts] = useState<CashShift[]>([]);
  const [selectedNoShows, setSelectedNoShows] = useState<string[]>([]);
  const [chargePenalty, setChargePenalty] = useState(true);
  const [postRoomCharges, setPostRoomCharges] = useState(true);

  // Shift drawer state
  const [openingCash, setOpeningCash] = useState("200.00");
  const [actualCash, setActualCash] = useState("");
  const [handoverNotes, setHandoverNotes] = useState("");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const propUuid = activeProperty?.uuid;

  const loadAll = useCallback(async () => {
    if (authStatus !== "live" || !propUuid) return;
    try {
      const sList = await apiFetch<CashShift[]>("/shifts", { propertyId: propUuid });
      setShifts(sList);
      if (canAudit) {
        const na = await apiFetch<NightAuditPreview>("/night-audit/preview", { propertyId: propUuid });
        setPreview(na);
        billingApi.getNightAuditStatus(propUuid).then((st) => setNaStatus(st as typeof naStatus)).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load audit & shift data");
    }
  }, [authStatus, propUuid, canAudit]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openShift = shifts.find((s) => s.status === "Open") ?? null;

  const toggleNoShow = (code: string) => {
    setSelectedNoShows((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleRunNightAudit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ businessDate: string; nextBusinessDate: string; flashReport: { roomsPosted: number; roomRevenuePosted: number } }>(
        "/night-audit/run",
        {
          method: "POST",
          propertyId: propUuid,
          body: JSON.stringify({
            businessDate: preview?.businessDate,
            noShowCodes: selectedNoShows,
            chargeNoShowPenalty: chargePenalty,
            postNightlyRoomCharges: postRoomCharges,
          }),
        }
      );
      setSelectedNoShows([]);
      await Promise.all([loadAll(), reloadProperties()]);
      setNotice(
        `Night Audit closed ${res.businessDate} → advanced hotel date to ${res.nextBusinessDate}. Posted ${res.flashReport.roomsPosted} room(s) (${currency} ${res.flashReport.roomRevenuePosted.toFixed(2)}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Night Audit failed");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ id: string }>("/shifts/open", {
        method: "POST",
        body: JSON.stringify({ openingCash: Number(openingCash) || 0 }),
      });
      await loadAll();
      setNotice(`Opened cash drawer shift ${res.id}. All Cash / POS / Bank payments will now track to this shift.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open shift");
    } finally {
      setBusy(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openShift) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ id: string; variance: number }>(
        `/shifts/${openShift.id}/close`,
        {
          method: "POST",
          body: JSON.stringify({
            actualCash: Number(actualCash),
            handoverNotes: handoverNotes.trim(),
          }),
        }
      );
      setActualCash("");
      setHandoverNotes("");
      await loadAll();
      setNotice(`Closed shift ${res.id}. Cash variance: ${currency} ${res.variance.toFixed(2)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not close shift");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCsv = async (slug: string, filename: string) => {
    setError(null);
    try {
      const token = getAccessToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (propUuid) headers["X-Property-ID"] = propUuid;
      const res = await fetch(`${API_BASE_URL}/exports/${slug}`, {
        headers,
        credentials: "include",
      });
      if (!res.ok) {
        let msg = `Export failed (${res.status})`;
        try {
          const errBody = await res.json();
          if (errBody?.detail) msg = String(errBody.detail);
        } catch {
          /* ignore */
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Exported ${filename}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSV export failed");
    }
  };

  const handleMarkSingleNoShow = async (code: string, nightlyRate: number) => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/front-desk/${encodeURIComponent(code)}/no-show`, {
        method: "POST",
        body: JSON.stringify({
          feeAmount: chargePenalty ? nightlyRate : 0,
          reason: "Unarrived guest flagged during Night Audit review",
        }),
      });
      await loadAll();
      setNotice(`Marked ${code} as No-Show and released room dates.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark No-Show");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Night Audit, Shift Cash Drawer &amp; Accountant Exports
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Close daily business dates idempotently, reconcile front-desk cash &amp; POS terminals, and export legal/accounting CSV ledgers for {selectedProperty.name}.
        </p>
      </div>

      {notice && (
        <div className="rounded-md border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Night Audit Control Card */}
        {canAudit && preview && (
          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
              <div>
                <div className="font-mono text-mono-sm text-light-primary">
                  Current Business Date: {preview.businessDate}
                </div>
                <h2 className="font-headline text-title-md mt-0.5">End-of-Day Night Audit</h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 font-label text-label-sm ${
                  preview.alreadyRunToday
                    ? "bg-success-container text-on-success-container"
                    : "bg-light-primary-container text-light-on-primary-container"
                }`}
              >
                {preview.alreadyRunToday ? "Locked / Done" : "Ready to Run"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded bg-light-surface-container-low p-3">
                <div className="text-[11px] text-light-on-surface-variant">In-House Rooms</div>
                <div className="font-headline text-headline-md">{preview.inHouseCount}</div>
              </div>
              <div className="rounded bg-light-surface-container-low p-3">
                <div className="text-[11px] text-light-on-surface-variant">Est. Room Rev</div>
                <div className="font-mono text-title-md">
                  {currency} {preview.estimatedRoomRevenue.toFixed(0)}
                </div>
              </div>
              <div className="rounded bg-light-surface-container-low p-3">
                <div className="text-[11px] text-light-on-surface-variant">Pending Arrivals</div>
                <div className="font-headline text-headline-md text-warning">
                  {preview.pendingArrivals.length}
                </div>
              </div>
            </div>

            {preview.pendingArrivals.length > 0 && (
              <div className="space-y-2 rounded-lg border border-warning/40 bg-warning-container/30 p-3">
                <div className="font-label text-label-sm text-on-warning-container">
                  Unarrived Bookings (select any to mark No-Show during audit):
                </div>
                {preview.pendingArrivals.map((p) => (
                  <label key={p.code} className="flex items-center justify-between gap-2 text-body-sm">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedNoShows.includes(p.code)}
                        onChange={() => toggleNoShow(p.code)}
                      />
                      <strong>{p.code}</strong> · {p.guestName} ({p.roomNumber})
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-mono-sm">
                        {currency} {p.nightlyRate.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleMarkSingleNoShow(p.code, p.nightlyRate)}
                        className="rounded border border-red-300 bg-red-50 text-red-900 px-2 py-0.5 text-[11px] font-label hover:bg-red-100 disabled:opacity-50"
                      >
                        No-Show Now
                      </button>
                    </span>
                  </label>
                ))}
                <label className="flex items-center gap-2 text-[12px] pt-1">
                  <input
                    type="checkbox"
                    checked={chargePenalty}
                    onChange={(e) => setChargePenalty(e.target.checked)}
                  />
                  <span>Post 1-night No-Show penalty to selected folios</span>
                </label>
              </div>
            )}

            <label className="flex items-center gap-2 text-body-sm">
              <input
                type="checkbox"
                checked={postRoomCharges}
                onChange={(e) => setPostRoomCharges(e.target.checked)}
              />
              <span>Auto-post tonight&apos;s room charge &amp; tax to every In-House guest folio</span>
            </label>

            {preview.unsettledDepartures && preview.unsettledDepartures.length > 0 && (
              <div className="rounded-lg border border-light-error/40 bg-light-error-container/40 p-3 space-y-1">
                <div className="font-label text-label-sm text-light-on-error-container">
                  Unsettled Expected Departures ({preview.unsettledDepartures.length})
                </div>
                {preview.unsettledDepartures.map((d) => (
                  <div key={d.code} className="text-[12px] text-light-on-error-container">
                    {d.code} · {d.guestName} (Room {d.roomNumber} · Due Out {d.checkOutDate})
                  </div>
                ))}
              </div>
            )}

            {naStatus && (
              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span>
                    Property TZ: <strong>{naStatus.timezone}</strong> · Day State: <strong>{naStatus.dayStatus}</strong> · Open Shifts Blocker:{" "}
                    <strong className={naStatus.openCashShiftsCount > 0 ? "text-warning" : "text-success"}>{naStatus.openCashShiftsCount}</strong>
                  </span>
                  {canCloseDay && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy || naStatus.dayStatus === "CLOSED"}
                        onClick={async () => {
                          setBusy(true);
                          setError(null);
                          try {
                            const r = await billingApi.executeNightAudit({ businessDate: naStatus.businessDate }, propUuid);
                            setNotice(`Idempotent Room-Night Execution complete: ${String(r.roomsPosted)} posted, ${String(r.roomsSkipped)} skipped.`);
                            await loadAll();
                          } catch (e2) {
                            setError(e2 instanceof Error ? e2.message : "Execution failed");
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded border border-light-primary text-light-primary px-2.5 py-1 text-[11px]"
                      >
                        Run Room-Night Posting (Idempotent)
                      </button>
                      <button
                        type="button"
                        disabled={busy || naStatus.dayStatus === "CLOSED"}
                        onClick={async () => {
                          setBusy(true);
                          setError(null);
                          try {
                            const r = await billingApi.closeBusinessDay({ businessDate: naStatus.businessDate, acknowledgeOpenShifts: naStatus.openCashShiftsCount > 0 }, propUuid);
                            setNotice(`Business Day ${String(r.closedBusinessDate)} CLOSED & locked. Advanced to ${String(r.nextBusinessDate)}.`);
                            await Promise.all([loadAll(), reloadProperties()]);
                          } catch (e2) {
                            setError(e2 instanceof Error ? e2.message : "Day close blocked");
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded bg-light-primary text-light-on-primary px-2.5 py-1 text-[11px]"
                      >
                        Close &amp; Lock Business Day
                      </button>
                    </div>
                  )}
                </div>
                {canReopenDay && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-light-outline-variant">
                    <input type="date" value={reopenDate} onChange={(e) => setReopenDate(e.target.value)} className="rounded border px-2 py-1 text-[11px]" />
                    <input placeholder="Manager reopen reason (min 5 chars)" value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} className="flex-1 rounded border px-2 py-1 text-[11px]" />
                    <button
                      type="button"
                      disabled={!reopenDate || reopenReason.trim().length < 5 || busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await billingApi.reopenBusinessDay({ businessDate: reopenDate, reason: reopenReason }, propUuid);
                          setNotice(`Reopened business date ${reopenDate} (audited).`);
                          setReopenReason("");
                          await Promise.all([loadAll(), reloadProperties()]);
                        } catch (e2) {
                          setError(e2 instanceof Error ? e2.message : "Reopen failed");
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="rounded border border-light-error text-light-error px-2.5 py-1 text-[11px]"
                    >
                      Audited Reopen
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={busy || preview.alreadyRunToday}
              onClick={handleRunNightAudit}
              className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md hover:opacity-95 disabled:opacity-50"
            >
              {busy
                ? "Running ACID Night Audit..."
                : `Close ${preview.businessDate} & Run Night Audit →`}
            </button>
          </section>
        )}

        {/* Front-Desk Shift Cash Drawer Card */}
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
            <div>
              <h2 className="font-headline text-title-md">Front-Desk Shift Cash Drawer</h2>
              <p className="text-body-sm text-light-on-surface-variant">
                Reconcile Cash, Card POS terminals, and Bank Transfers per shift.
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 font-label text-label-sm ${
                openShift
                  ? "bg-success-container text-on-success-container"
                  : "bg-light-secondary-container text-light-on-secondary-container"
              }`}
            >
              {openShift ? `Open · ${openShift.id}` : "Drawer Closed"}
            </span>
          </div>

          {!openShift ? (
            <form onSubmit={handleOpenShift} className="space-y-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Opening Cash Float ({currency})</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md"
              >
                Open Cash Drawer Shift
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="rounded bg-light-surface-container-low p-2.5">
                  <div className="text-[11px] text-light-on-surface-variant">Opening</div>
                  <div className="font-mono text-mono-sm">{currency} {openShift.openingCash.toFixed(2)}</div>
                </div>
                <div className="rounded bg-light-surface-container-low p-2.5">
                  <div className="text-[11px] text-light-on-surface-variant">Cash In</div>
                  <div className="font-mono text-mono-sm text-success">{currency} {openShift.cashCollected.toFixed(2)}</div>
                </div>
                <div className="rounded bg-light-surface-container-low p-2.5">
                  <div className="text-[11px] text-light-on-surface-variant">Card POS</div>
                  <div className="font-mono text-mono-sm">{currency} {openShift.cardPosCollected.toFixed(2)}</div>
                </div>
                <div className="rounded bg-light-surface-container-low p-2.5">
                  <div className="text-[11px] text-light-on-surface-variant">Bank Transfer</div>
                  <div className="font-mono text-mono-sm">{currency} {openShift.bankTransferCollected.toFixed(2)}</div>
                </div>
              </div>

              <div className="rounded bg-light-primary-container/50 p-3 flex justify-between font-label text-label-md">
                <span>Expected Cash in Drawer:</span>
                <span className="font-mono">
                  {currency} {openShift.expectedCash.toFixed(2)}
                </span>
              </div>

              <form onSubmit={handleCloseShift} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder={`Actual Cash Counted (${currency})`}
                    value={actualCash}
                    onChange={(e) => setActualCash(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                  />
                  <input
                    placeholder="Shift handover notes..."
                    value={handoverNotes}
                    onChange={(e) => setHandoverNotes(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded bg-light-secondary text-light-on-secondary py-2 font-label text-label-md"
                >
                  Close Shift &amp; Log Variance
                </button>
              </form>
            </div>
          )}
        </section>
      </div>

      {/* Accountant & Compliance CSV Export Center */}
      {canExport && (
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-3">
          <h2 className="font-headline text-title-md">Accountant &amp; Legal Compliance CSV Exports</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => handleDownloadCsv("arrivals.csv", `${selectedProperty.slug}-arrivals.csv`)}
              className="rounded-lg border border-light-outline-variant p-3.5 text-left hover:bg-light-surface-container-low"
            >
              <div className="font-label text-label-md text-light-primary">Daily Arrivals Sheet</div>
              <div className="text-[12px] text-light-on-surface-variant mt-0.5">Confirmed upcoming guests &amp; balances</div>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCsv("in-house.csv", `${selectedProperty.slug}-in-house-register.csv`)}
              className="rounded-lg border border-light-outline-variant p-3.5 text-left hover:bg-light-surface-container-low"
            >
              <div className="font-label text-label-md text-light-primary">In-House Police / Fire Register</div>
              <div className="text-[12px] text-light-on-surface-variant mt-0.5">Room, Passport/ID #, Nationality &amp; Phone</div>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCsv("revenue-ledger.csv", `${selectedProperty.slug}-revenue-ledger.csv`)}
              className="rounded-lg border border-light-outline-variant p-3.5 text-left hover:bg-light-surface-container-low"
            >
              <div className="font-label text-label-md text-light-primary">Itemized Revenue Ledger</div>
              <div className="text-[12px] text-light-on-surface-variant mt-0.5">All non-voided folio charges, taxes &amp; windows</div>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCsv("tax-summary.csv", `${selectedProperty.slug}-tax-payments-summary.csv`)}
              className="rounded-lg border border-light-outline-variant p-3.5 text-left hover:bg-light-surface-container-low"
            >
              <div className="font-label text-label-md text-light-primary">Payment &amp; Tax Summary</div>
              <div className="text-[12px] text-light-on-surface-variant mt-0.5">Totals grouped by Cash, Card POS &amp; Bank</div>
            </button>
          </div>
        </section>
      )}

      {/* Daily Manager Flash Report History */}
      {canAudit && preview && preview.history.length > 0 && (
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
          <div className="px-4 py-3 border-b border-light-outline-variant font-headline text-title-md">
            Completed Night Audits &amp; Manager Flash Reports
          </div>
          <table className="w-full text-left border-collapse text-body-sm">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                <th className="py-2.5 px-4">Business Date</th>
                <th className="py-2.5 px-4">Rooms Posted</th>
                <th className="py-2.5 px-4">Occupancy</th>
                <th className="py-2.5 px-4">ADR / RevPAR</th>
                <th className="py-2.5 px-4">Room Rev Posted</th>
                <th className="py-2.5 px-4">No-Shows</th>
                <th className="py-2.5 px-4">Closed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {preview.history.map((h) => (
                <tr key={h.id}>
                  <td className="py-2.5 px-4 font-mono text-mono-sm font-semibold">{h.businessDate}</td>
                  <td className="py-2.5 px-4 font-mono">{h.roomsPosted}</td>
                  <td className="py-2.5 px-4 font-mono">{h.flashReport.occupancyPct ?? 0}%</td>
                  <td className="py-2.5 px-4 font-mono">
                    {currency} {(h.flashReport.adr ?? 0).toFixed(2)} / {(h.flashReport.revpar ?? 0).toFixed(2)}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-success">
                    {currency} {h.roomRevenuePosted.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-4 font-mono">{h.noShowsMarked}</td>
                  <td className="py-2.5 px-4 text-light-on-surface-variant">{h.runByEmail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
