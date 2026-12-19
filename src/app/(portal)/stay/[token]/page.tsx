"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import { sanitizeExternalUrl } from "@/lib/html";

interface FolioItemRow {
  label: string;
  category: string;
  amount: number;
  chargeDate: string | null;
}

interface RoomTypeOption {
  id: string;
  name: string;
  category: string;
  baseRate: number;
  nightlyDiff: number;
}

interface GuestQrRequestItem {
  id: string;
  requestType: string;
  requestedCheckOut: string | null;
  deltaNights: number;
  requestedTime: string;
  targetRoomType: string;
  quotedAmount: number;
  currency: string;
  guestNotes: string;
  status: "pending" | "approved" | "declined" | "cancelled" | string;
  feeWaived: boolean;
  staffNotes: string;
  createdAt: string | null;
}

interface ExtensionQuote {
  available: boolean;
  conflictReason: string;
  oldCheckOutDate: string;
  newCheckOutDate: string;
  deltaNights: number;
  newNights: number;
  roomNetDelta: number;
  roomTaxDelta: number;
  roomGrossDelta: number;
  newProjectedTotal: number;
  currencyCode: string;
}

interface StayPortalPayload {
  reservationCode: string;
  guestName: string;
  roomType: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  nightlyRate: number;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  currencyCode: string;
  bookingStatus: string;
  preCheckinCompleted: boolean;
  earlyCheckinApproved: boolean;
  earlyCheckinTime: string;
  lateCheckoutApproved: boolean;
  lateCheckoutTime: string;
  checkInTime: string;
  checkOutTime: string;
  lateCheckoutCutoffTime: string;
  earlyCheckinQuote?: { suggestedGrossAmount: number };
  lateCheckoutQuote?: { suggestedGrossAmount: number };
  folioItems: FolioItemRow[];
  roomTypes: RoomTypeOption[];
  requests: GuestQrRequestItem[];
  propertySlug: string;
  propertyName: string;
  city: string;
  country: string;
  googleReviewUrl: string;
  mapUrl: string;
  returningPromoCode: string;
  rebookUrl: string;
}

function addDaysIso(iso: string, days: number): string {
  const dt = new Date(`${iso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function reqBadge(status: string) {
  switch (status) {
    case "approved":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "declined":
      return "bg-rose-100 text-rose-800 border-rose-200";
    default:
      return "bg-amber-100 text-amber-800 border-amber-200";
  }
}

export default function PublicStaySummaryPage() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || "").trim();

  const [stay, setStay] = useState<StayPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const [actionTab, setActionTab] = useState<
    "extend" | "time" | "upgrade" | "checkout"
  >("extend");
  const [newCoDate, setNewCoDate] = useState("");
  const [extQuote, setExtQuote] = useState<ExtensionQuote | null>(null);
  const [quotingExt, setQuotingExt] = useState(false);
  const [reqTime, setReqTime] = useState("15:00");
  const [targetRoomType, setTargetRoomType] = useState("");
  const [guestNotes, setGuestNotes] = useState("");
  const [showFolio, setShowFolio] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null
  );

  const loadStay = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/public/stay/${encodeURIComponent(token)}`);
      if (!res.ok) {
        setStay(null);
        return;
      }
      const data = (await res.json()) as StayPortalPayload;
      setStay(data);
      if (data.checkOutDate && !newCoDate) {
        setNewCoDate(addDaysIso(data.checkOutDate, 1));
      }
      if (data.bookingStatus === "Confirmed") {
        setReqTime("11:00");
      } else {
        setReqTime("15:00");
      }
    } catch {
      setStay(null);
    } finally {
      setLoading(false);
    }
  }, [token, newCoDate]);

  useEffect(() => {
    void loadStay();
  }, [loadStay]);

  // Live server availability + price quote whenever guest changes desired check-out date
  useEffect(() => {
    if (!stay || !newCoDate || newCoDate === stay.checkOutDate || actionTab !== "extend") {
      setExtQuote(null);
      return;
    }
    let cancelled = false;
    setQuotingExt(true);
    fetch(
      `${API_BASE_URL}/public/stay/${encodeURIComponent(token)}/quote-extension?new_check_out=${encodeURIComponent(newCoDate)}`
    )
      .then((res) => (res.ok ? (res.json() as Promise<ExtensionQuote>) : null))
      .then((q) => {
        if (!cancelled) setExtQuote(q);
      })
      .catch(() => {
        if (!cancelled) setExtQuote(null);
      })
      .finally(() => {
        if (!cancelled) setQuotingExt(false);
      });
    return () => {
      cancelled = true;
    };
  }, [stay, newCoDate, token, actionTab]);

  const submitQrRequest = async (
    requestType: "stay_extension" | "early_checkin" | "late_checkout" | "room_change" | "express_checkout"
  ) => {
    if (!stay) return;
    setSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/stay/${encodeURIComponent(token)}/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType,
          newCheckOutDate: requestType === "stay_extension" ? newCoDate : null,
          requestedTime: requestType === "early_checkin" || requestType === "late_checkout" ? reqTime : "",
          targetRoomType: requestType === "room_change" ? targetRoomType : "",
          notes: guestNotes.trim(),
          source: "stay_qr",
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.detail || "Could not submit request.");
      }
      setGuestNotes("");
      setFeedbackMsg({
        kind: "ok",
        text: body.message || "Request sent to Front Desk!",
      });
      await loadStay();
    } catch (err) {
      setFeedbackMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to submit request.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const copyPromo = async () => {
    if (!stay?.returningPromoCode) return;
    try {
      await navigator.clipboard.writeText(stay.returningPromoCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const isActiveStay =
    stay && !["Checked Out", "Cancelled", "No-Show"].includes(stay.bookingStatus);

  return (
    <main className="min-h-screen bg-[#F5F7F5] py-8 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        {loading ? (
          <div className="rounded-xl bg-white border border-black/10 p-8 text-center text-sm text-gray-600">
            Loading your digital guest stay portal...
          </div>
        ) : !stay ? (
          <div className="rounded-xl bg-white border border-red-200 p-8 text-center text-sm text-gray-700">
            Stay pass link not found or expired.
          </div>
        ) : (
          <>
            <header className="rounded-xl bg-gradient-to-r from-[#0F5132] to-[#1B7D4F] text-white p-6 space-y-2 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-block rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold uppercase">
                  {isActiveStay ? "Digital Guest Stay Pass" : "Digital Stay Receipt"}
                </span>
                <span className="rounded-full bg-black/20 px-2.5 py-0.5 text-[11px] font-semibold">
                  {stay.bookingStatus}
                </span>
              </div>
              <h1 className="text-2xl font-bold">
                {isActiveStay ? `Welcome, ${stay.guestName}` : `Thank you, ${stay.guestName}!`}
              </h1>
              <p className="text-sm text-white/85">
                <strong>{stay.propertyName}</strong>
                {stay.city ? ` (${stay.city})` : ""} · Ref:{" "}
                <span className="font-mono font-semibold">{stay.reservationCode}</span>
              </p>
              <div className="pt-2 flex flex-wrap gap-2 text-[11px]">
                {stay.earlyCheckinApproved && (
                  <span className="rounded-full bg-sky-500/30 border border-white/30 px-2.5 py-0.5 font-semibold">
                    Early C/I {stay.earlyCheckinTime || "Approved"} ✓
                  </span>
                )}
                {stay.lateCheckoutApproved && (
                  <span className="rounded-full bg-amber-400/30 border border-white/30 px-2.5 py-0.5 font-semibold">
                    Late C/O {stay.lateCheckoutTime || "Approved"} ✓
                  </span>
                )}
              </div>
            </header>

            {/* Stay & Running Folio Overview */}
            <section className="rounded-xl bg-white border border-black/10 p-5 space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between text-sm border-b border-gray-100 pb-2">
                <span className="text-gray-500">Accommodation</span>
                <strong className="text-gray-900">
                  {stay.roomType} {stay.roomNumber ? `(${stay.roomNumber})` : ""}
                </strong>
              </div>
              <div className="flex items-center justify-between text-sm border-b border-gray-100 pb-2">
                <span className="text-gray-500">Booked Dates</span>
                <strong className="text-gray-900">
                  {stay.checkInDate} → {stay.checkOutDate} ({stay.nights} nt)
                </strong>
              </div>
              <div className="flex items-center justify-between text-sm border-b border-gray-100 pb-2">
                <span className="text-gray-500">Total Charges / Paid</span>
                <span className="font-mono text-gray-900">
                  {stay.currencyCode} {stay.totalAmount.toFixed(2)} · Paid {stay.currencyCode}{" "}
                  {stay.paidAmount.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-base pt-1">
                <span className="font-semibold text-gray-700">Current Balance Due</span>
                <strong className={`font-mono ${stay.balanceAmount > 0 ? "text-amber-700" : "text-[#066839]"}`}>
                  {stay.currencyCode} {stay.balanceAmount.toFixed(2)}
                </strong>
              </div>

              {stay.folioItems.length > 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowFolio((v) => !v)}
                    className="text-xs font-semibold text-[#066839] underline"
                  >
                    {showFolio ? "Hide Itemized Folio ▲" : `View Itemized Folio (${stay.folioItems.length} items) ▼`}
                  </button>
                  {showFolio && (
                    <div className="mt-2 rounded-lg border border-gray-200 divide-y divide-gray-100 text-xs">
                      {stay.folioItems.map((fi, idx) => (
                        <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                          <span className="text-gray-700">{fi.label}</span>
                          <span className={`font-mono font-semibold ${fi.amount < 0 ? "text-emerald-700" : ""}`}>
                            {stay.currencyCode} {fi.amount.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {stay.bookingStatus === "Confirmed" && !stay.preCheckinCompleted && (
                <Link
                  href={`/checkin/${encodeURIComponent(token)}`}
                  className="mt-2 inline-block w-full text-center rounded-lg bg-[#066839] text-white py-2.5 text-sm font-semibold hover:bg-[#0F5132]"
                >
                  Complete Express Online Check-In →
                </Link>
              )}
            </section>

            {/* LIVE SELF-SERVICE QR ACTIONS (Mews / Cloudbeds / OPERA Digital Guest Style) */}
            {isActiveStay && (
              <section className="rounded-xl bg-white border border-black/10 p-5 space-y-4 shadow-sm">
                <div>
                  <h2 className="text-base font-bold text-gray-900">Manage Your Stay via QR</h2>
                  <p className="text-xs text-gray-500">
                    Instant quotes &amp; live requests synced directly to Front Desk.
                  </p>
                </div>

                {feedbackMsg && (
                  <div
                    className={`rounded-lg px-3.5 py-2.5 text-xs font-medium ${
                      feedbackMsg.kind === "ok"
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-900"
                        : "bg-rose-50 border border-rose-200 text-rose-900"
                    }`}
                  >
                    {feedbackMsg.text}
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1.5 text-xs">
                  {(
                    [
                      ["extend", "Extend Stay"],
                      ["time", stay.bookingStatus === "Confirmed" ? "Early C/I" : "Late C/O"],
                      ["upgrade", "Upgrade"],
                      ["checkout", "Check-Out"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setActionTab(k);
                        setFeedbackMsg(null);
                      }}
                      className={`py-2 px-1 rounded-lg border font-semibold transition-colors ${
                        actionTab === k
                          ? "border-[#066839] bg-[#066839] text-white"
                          : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {/* Tab 1: Extend Stay */}
                {actionTab === "extend" && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Select New Check-Out Date (Currently {stay.checkOutDate})
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="date"
                          min={stay.checkOutDate ? addDaysIso(stay.checkOutDate, 1) : undefined}
                          value={newCoDate}
                          onChange={(e) => setNewCoDate(e.target.value)}
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono"
                        />
                        {[1, 2, 3].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => stay.checkOutDate && setNewCoDate(addDaysIso(stay.checkOutDate, d))}
                            className="px-2.5 py-2 rounded-lg border border-gray-300 text-xs font-semibold hover:bg-gray-50"
                          >
                            +{d} Night{d > 1 ? "s" : ""}
                          </button>
                        ))}
                      </div>
                    </div>

                    {quotingExt ? (
                      <div className="text-xs text-gray-500">Checking real-time room availability...</div>
                    ) : extQuote ? (
                      <div
                        className={`rounded-lg border p-3 text-xs space-y-1 ${
                          extQuote.available
                            ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                            : "border-rose-200 bg-rose-50 text-rose-900"
                        }`}
                      >
                        {extQuote.available ? (
                          <>
                            <div className="font-semibold">
                              Room {stay.roomNumber || stay.roomType} is AVAILABLE (+{extQuote.deltaNights} night
                              {extQuote.deltaNights !== 1 ? "s" : ""}) ✓
                            </div>
                            <div className="flex justify-between">
                              <span>Estimated Extension Cost (incl. tax):</span>
                              <strong className="font-mono">
                                {extQuote.currencyCode} {extQuote.roomGrossDelta.toFixed(2)}
                              </strong>
                            </div>
                          </>
                        ) : (
                          <div>
                            <strong>Not available in {stay.roomNumber}:</strong> {extQuote.conflictReason}
                          </div>
                        )}
                      </div>
                    ) : null}

                    <input
                      type="text"
                      value={guestNotes}
                      onChange={(e) => setGuestNotes(e.target.value)}
                      placeholder="Optional note (e.g. Flight changed to Friday evening)"
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={submitting || !extQuote?.available}
                      onClick={() => submitQrRequest("stay_extension")}
                      className="w-full rounded-lg bg-[#066839] text-white py-2.5 text-sm font-semibold hover:bg-[#0F5132] disabled:opacity-50"
                    >
                      {submitting ? "Sending Request..." : "Request Stay Extension →"}
                    </button>
                  </div>
                )}

                {/* Tab 2: Early C/I or Late C/O */}
                {actionTab === "time" && (
                  <div className="space-y-3 text-xs">
                    <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 space-y-1">
                      {stay.bookingStatus === "Confirmed" ? (
                        <>
                          <div>
                            Standard Check-In: <strong>{stay.checkInTime}</strong>
                          </div>
                          <div className="text-gray-600">
                            Estimated Early Check-In Fee:{" "}
                            <strong className="font-mono">
                              {stay.currencyCode}{" "}
                              {(stay.earlyCheckinQuote?.suggestedGrossAmount ?? 0).toFixed(2)}
                            </strong>
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            Standard Check-Out: <strong>{stay.checkOutTime}</strong> (Full-night cutoff:{" "}
                            <strong>{stay.lateCheckoutCutoffTime}</strong>)
                          </div>
                          <div className="text-gray-600">
                            Policy Late Check-Out Fee:{" "}
                            <strong className="font-mono">
                              {stay.currencyCode}{" "}
                              {(stay.lateCheckoutQuote?.suggestedGrossAmount ?? 0).toFixed(2)}
                            </strong>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="time"
                        value={reqTime}
                        onChange={(e) => setReqTime(e.target.value)}
                        className="rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm"
                      />
                      {(stay.bookingStatus === "Confirmed"
                        ? ["09:00", "11:00", "12:30"]
                        : ["13:00", "15:00", "18:00"]
                      ).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setReqTime(t)}
                          className={`px-2.5 py-2 rounded-lg border font-mono ${
                            reqTime === t ? "border-[#066839] bg-emerald-50 text-[#066839]" : "border-gray-300"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={guestNotes}
                      onChange={(e) => setGuestNotes(e.target.value)}
                      placeholder="Optional arrival/flight detail..."
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        submitQrRequest(
                          stay.bookingStatus === "Confirmed" ? "early_checkin" : "late_checkout"
                        )
                      }
                      className="w-full rounded-lg bg-[#066839] text-white py-2.5 text-sm font-semibold hover:bg-[#0F5132] disabled:opacity-50"
                    >
                      {submitting
                        ? "Sending..."
                        : stay.bookingStatus === "Confirmed"
                        ? "Request Early Check-In →"
                        : "Request Late Check-Out →"}
                    </button>
                  </div>
                )}

                {/* Tab 3: Room Upgrade / Move */}
                {actionTab === "upgrade" && (
                  <div className="space-y-3 text-xs">
                    <div className="space-y-2 max-h-52 overflow-y-auto">
                      {stay.roomTypes
                        .filter((rt) => rt.name !== stay.roomType)
                        .map((rt) => (
                          <button
                            key={rt.id}
                            type="button"
                            onClick={() => setTargetRoomType(rt.name)}
                            className={`w-full text-left p-3 rounded-lg border flex items-center justify-between ${
                              targetRoomType === rt.name
                                ? "border-[#066839] bg-emerald-50"
                                : "border-gray-200 hover:bg-gray-50"
                            }`}
                          >
                            <div>
                              <div className="font-semibold text-gray-900">{rt.name}</div>
                              <div className="text-[11px] text-gray-500 capitalize">
                                {rt.category.replace(/_/g, " ")}
                              </div>
                            </div>
                            <span className="font-mono font-semibold text-[#066839]">
                              {rt.nightlyDiff >= 0 ? "+" : ""}
                              {stay.currencyCode} {rt.nightlyDiff.toFixed(2)}/nt
                            </span>
                          </button>
                        ))}
                    </div>
                    <input
                      type="text"
                      value={guestNotes}
                      onChange={(e) => setGuestNotes(e.target.value)}
                      placeholder="Preference (e.g. Higher floor, sea view, quiet wing)..."
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={submitting || !targetRoomType}
                      onClick={() => submitQrRequest("room_change")}
                      className="w-full rounded-lg bg-[#066839] text-white py-2.5 text-sm font-semibold hover:bg-[#0F5132] disabled:opacity-50"
                    >
                      {submitting ? "Sending..." : "Request Room Upgrade / Change →"}
                    </button>
                  </div>
                )}

                {/* Tab 4: Express Check-Out */}
                {actionTab === "checkout" && (
                  <div className="space-y-3 text-xs">
                    {stay.bookingStatus !== "Checked In" ? (
                      <p className="text-gray-600">
                        Express Self Check-Out unlocks once you have checked into your room.
                      </p>
                    ) : (
                      <>
                        <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 space-y-1">
                          <div>
                            Folio Balance Due:{" "}
                            <strong className="font-mono">
                              {stay.currencyCode} {stay.balanceAmount.toFixed(2)}
                            </strong>
                          </div>
                          <p className="text-gray-600">
                            Submitting notifies Front Desk to prepare your final invoice and key return.
                          </p>
                        </div>
                        <input
                          type="text"
                          value={guestNotes}
                          onChange={(e) => setGuestNotes(e.target.value)}
                          placeholder="Departure time / airport taxi needed? (optional)"
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => submitQrRequest("express_checkout")}
                          className="w-full rounded-lg bg-[#066839] text-white py-2.5 text-sm font-semibold hover:bg-[#0F5132] disabled:opacity-50"
                        >
                          {submitting ? "Notifying Reception..." : "Request Express Check-Out →"}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Live Guest QR Requests Status Feed */}
                {stay.requests.length > 0 && (
                  <div className="pt-3 border-t border-gray-100 space-y-2">
                    <h3 className="text-xs font-bold text-gray-800">Your Recent Requests</h3>
                    {stay.requests.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-lg border border-gray-200 p-2.5 text-xs flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-gray-900 capitalize">
                            {r.requestType.replace(/_/g, " ")}
                            {r.requestedCheckOut ? ` → ${r.requestedCheckOut}` : ""}
                            {r.requestedTime ? ` (${r.requestedTime})` : ""}
                            {r.targetRoomType ? ` → ${r.targetRoomType}` : ""}
                          </div>
                          {r.staffNotes && (
                            <div className="text-gray-600 mt-0.5">Front Desk: {r.staffNotes}</div>
                          )}
                          {r.quotedAmount > 0 && (
                            <div className="text-gray-500 mt-0.5">
                              {r.feeWaived
                                ? "Complimentary (Fee Waived ✓)"
                                : `Quote: ${r.currency} ${r.quotedAmount.toFixed(2)}`}
                            </div>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold capitalize ${reqBadge(r.status)}`}>
                          {r.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* 5-Star Google Review Booster */}
            {sanitizeExternalUrl(stay.googleReviewUrl, "") && (
              <section className="rounded-xl bg-amber-50 border border-amber-200 p-6 text-center space-y-3">
                <div className="text-2xl tracking-widest text-amber-500">★★★★★</div>
                <h2 className="text-lg font-bold text-gray-900">Enjoyed Your Stay?</h2>
                <p className="text-xs text-gray-600">
                  A 30-second Google review helps our local hospitality team welcome more travelers directly.
                </p>
                <a
                  href={sanitizeExternalUrl(stay.googleReviewUrl, "")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block w-full rounded-lg bg-[#066839] text-white py-3 text-sm font-semibold hover:bg-[#0F5132]"
                >
                  Leave a 5-Star Google Review ↗
                </a>
              </section>
            )}

            {/* Returning Guest Direct Booking Promo */}
            <section className="rounded-xl bg-white border border-emerald-200 p-6 space-y-3 text-center">
              <span className="inline-block rounded-full bg-emerald-100 text-emerald-800 px-3 py-0.5 text-[11px] font-semibold">
                Direct Guest Perk · 0% Booking Fee
              </span>
              <h2 className="text-lg font-bold text-gray-900">Book Direct Next Time &amp; Save</h2>
              {stay.returningPromoCode ? (
                <div className="flex items-center justify-center gap-2">
                  <span className="rounded-lg bg-emerald-50 border border-emerald-300 px-4 py-2 font-mono text-base font-bold text-[#066839]">
                    {stay.returningPromoCode}
                  </span>
                  <button
                    type="button"
                    onClick={copyPromo}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    {copied ? "Copied ✓" : "Copy Code"}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-gray-600">
                  Book directly on our official storefront for our guaranteed best rate.
                </p>
              )}
              <Link
                href={`/book/${stay.propertySlug}${stay.returningPromoCode ? `?promo=${encodeURIComponent(stay.returningPromoCode)}` : ""}`}
                className="inline-block w-full rounded-lg border border-[#066839] text-[#066839] py-2.5 text-sm font-semibold hover:bg-emerald-50"
              >
                Book Your Next Stay Direct →
              </Link>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
