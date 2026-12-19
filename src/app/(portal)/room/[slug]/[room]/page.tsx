"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";

interface ConciergeMenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  requiresPartner?: boolean;
  partnerCategory?: string;
}

interface PartnerJobConfirmation {
  id: string;
  partnerName: string;
  partnerPhoto: string;
  vehiclePlate: string;
  serviceCategory: string;
  pickupCode: string;
  guestPrice: number;
  currencyCode: string;
  status: string;
  folioCode: string;
  terms: string;
}

interface RoomMenuPayload {
  propertyName: string;
  propertySlug: string;
  city: string;
  country: string;
  currencyCode: string;
  checkOutTime: string;
  roomNumber: string;
  partnerTerms?: string;
  items: ConciergeMenuItem[];
}

const CAT_LABELS: Record<string, string> = {
  upsell: "Dining & Upgrades",
  transport: "Transfers & Tours",
  housekeeping: "Housekeeping",
  front_desk: "Front Desk",
};

export default function PublicInRoomConciergePage() {
  const params = useParams<{ slug: string; room: string }>();
  const router = useRouter();
  const slug = String(params?.slug || "").trim();
  const roomNumber = decodeURIComponent(String(params?.room || "").trim());

  const [menu, setMenu] = useState<RoomMenuPayload | null>(null);
  const [stayUnlockName, setStayUnlockName] = useState("");
  const [stayUnlockBusy, setStayUnlockBusy] = useState(false);
  const [stayUnlockErr, setStayUnlockErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selected, setSelected] = useState<ConciergeMenuItem | null>(null);
  const [lastName, setLastName] = useState("");
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [partnerJob, setPartnerJob] = useState<PartnerJobConfirmation | null>(null);
  const [ratedStars, setRatedStars] = useState<number | null>(null);
  const [rateBusy, setRateBusy] = useState(false);

  useEffect(() => {
    if (!slug || !roomNumber) return;
    setLoading(true);
    fetch(
      `${API_BASE_URL}/public/room-menu/${encodeURIComponent(slug)}/${encodeURIComponent(roomNumber)}`
    )
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || "In-room menu unavailable.");
        }
        return res.json() as Promise<RoomMenuPayload>;
      })
      .then((data) => setMenu(data))
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Failed to load menu"))
      .finally(() => setLoading(false));
  }, [slug, roomNumber]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !menu) return;
    setBusy(true);
    setReqError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/public/room-menu/${encodeURIComponent(slug)}/${encodeURIComponent(roomNumber)}/request`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guestLastName: lastName.trim(),
            itemId: selected.id,
            quantity: qty,
            notes: notes.trim(),
          }),
        }
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.detail || "Could not submit request.");
      }
      setConfirmation(body.message || "Request sent to Reception!");
      setPartnerJob(body.partnerJob || null);
      setRatedStars(null);
      setSelected(null);
      setNotes("");
      setQty(1);
    } catch (err) {
      setReqError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRatePartner = async (stars: number) => {
    if (!partnerJob || rateBusy) return;
    setRateBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/public/partner-jobs/${partnerJob.id}/rate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: stars, feedback: "" }),
      });
      if (res.ok) {
        setRatedStars(stars);
      }
    } finally {
      setRateBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F5F7F5] py-8 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        {loading ? (
          <div className="rounded-xl bg-white border border-black/10 p-8 text-center text-sm text-gray-600">
            Loading In-Room Digital Concierge...
          </div>
        ) : loadError || !menu ? (
          <div className="rounded-xl bg-white border border-red-200 p-8 text-center space-y-2">
            <h1 className="text-lg font-bold text-gray-900">Concierge Unavailable</h1>
            <p className="text-sm text-red-700">{loadError || "Room menu not found."}</p>
          </div>
        ) : (
          <>
            <header className="rounded-xl bg-gradient-to-r from-[#0F5132] to-[#1B7D4F] text-white p-6 space-y-1.5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold uppercase">
                  In-Room Digital Concierge
                </span>
                <span className="rounded-full bg-black/25 px-3 py-0.5 font-mono text-xs font-bold">
                  {menu.roomNumber}
                </span>
              </div>
              <h1 className="text-2xl font-bold pt-1">{menu.propertyName}</h1>
              <p className="text-xs text-white/85">
                Tap any service or upgrade below — delivered straight to {menu.roomNumber}. Paid upgrades are added to your room bill.
              </p>
            </header>

            {/* In-Room Self-Service Stay Portal Unlock (Extension, Late Check-Out, Upgrade, Folio) */}
            <section className="rounded-xl bg-white border border-emerald-200 p-4 space-y-2.5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#066839]">
                    Self-Service Stay Pass
                  </span>
                  <h2 className="text-sm font-bold text-gray-900">
                    Extend Stay, Late Check-Out, Upgrade or View Folio
                  </h2>
                </div>
                <span className="text-[11px] text-gray-500 whitespace-nowrap">
                  Std Out {menu.checkOutTime}
                </span>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!stayUnlockName.trim()) return;
                  setStayUnlockBusy(true);
                  setStayUnlockErr(null);
                  try {
                    const res = await fetch(
                      `${API_BASE_URL}/public/stay/room/${encodeURIComponent(slug)}/${encodeURIComponent(roomNumber)}/verify`,
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ guestLastName: stayUnlockName.trim() }),
                      }
                    );
                    const b = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(b.detail || "Could not verify stay.");
                    router.push(`/stay/${encodeURIComponent(b.stayToken)}`);
                  } catch (err) {
                    setStayUnlockErr(err instanceof Error ? err.message : "Verification failed.");
                  } finally {
                    setStayUnlockBusy(false);
                  }
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  required
                  value={stayUnlockName}
                  onChange={(e) => setStayUnlockName(e.target.value)}
                  placeholder="Enter registered guest last name..."
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={stayUnlockBusy}
                  className="rounded-lg bg-[#066839] text-white px-4 py-2 text-xs font-semibold hover:bg-[#0F5132] disabled:opacity-50 whitespace-nowrap"
                >
                  {stayUnlockBusy ? "Verifying..." : "Manage Stay →"}
                </button>
              </form>
              {stayUnlockErr && <p className="text-xs text-rose-700">{stayUnlockErr}</p>}
            </section>

            {confirmation && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 space-y-3">
                <div>
                  <div className="font-bold">✓ Request Received</div>
                  <p className="text-xs mt-0.5">{confirmation}</p>
                </div>

                {partnerJob && (
                  <div className="rounded-lg bg-white border border-emerald-200 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {partnerJob.partnerPhoto ? (
                          <img
                            src={partnerJob.partnerPhoto}
                            alt={partnerJob.partnerName}
                            className="w-12 h-12 rounded-full object-cover border border-emerald-200 shrink-0"
                          />
                        ) : (
                          <span className="w-12 h-12 rounded-full bg-[#066839] text-white flex items-center justify-center font-bold text-sm shrink-0">
                            {partnerJob.partnerName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">
                            Hotel Trusted Partner
                          </div>
                          <div className="font-bold text-gray-900 truncate">{partnerJob.partnerName}</div>
                          {partnerJob.vehiclePlate && (
                            <div className="font-mono text-xs text-gray-600">Plate: {partnerJob.vehiclePlate}</div>
                          )}
                        </div>
                      </div>
                      <div className="text-center rounded-lg bg-[#066839] text-white px-3 py-2 shrink-0">
                        <div className="text-[10px] uppercase tracking-wider opacity-85">Pickup Code</div>
                        <div className="font-mono text-xl font-bold tracking-widest">{partnerJob.pickupCode}</div>
                      </div>
                    </div>

                    <p className="text-[11px] text-gray-600 leading-relaxed">{partnerJob.terms}</p>

                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-gray-700">
                        {ratedStars ? `Thanks! Rated ${ratedStars}/5 ★` : "After your service, rate 1-tap:"}
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={rateBusy || ratedStars !== null}
                            onClick={() => handleRatePartner(s)}
                            className={`w-7 h-7 rounded text-sm font-bold transition-colors ${
                              ratedStars && s <= ratedStars
                                ? "bg-amber-400 text-white"
                                : "bg-gray-100 text-gray-600 hover:bg-amber-100"
                            }`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <section className="space-y-3">
              {menu.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-white border border-black/10 p-4 shadow-sm flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <span className="inline-block rounded bg-emerald-50 text-[#066839] px-2 py-0.5 text-[10px] font-semibold uppercase">
                      {CAT_LABELS[item.category] || item.category}
                    </span>
                    <h2 className="font-bold text-gray-900 text-base">{item.name}</h2>
                    {item.description && (
                      <p className="text-xs text-gray-600">{item.description}</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right space-y-2">
                    <div className="font-mono text-sm font-bold text-[#066839]">
                      {item.price > 0
                        ? `${menu.currencyCode} ${item.price.toLocaleString()}`
                        : "Complimentary"}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(item);
                        setReqError(null);
                        setConfirmation(null);
                      }}
                      className="rounded-lg bg-[#066839] text-white px-3.5 py-1.5 text-xs font-semibold hover:bg-[#0F5132]"
                    >
                      Request
                    </button>
                  </div>
                </div>
              ))}
            </section>

            {/* Request Confirmation Sheet */}
            {selected && (
              <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
                <form
                  onSubmit={handleSubmit}
                  className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-xl"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">{selected.name}</h3>
                      <p className="text-xs text-gray-500">
                        {menu.roomNumber} ·{" "}
                        {selected.price > 0
                          ? `${menu.currencyCode} ${(selected.price * qty).toLocaleString()} (billed to room)`
                          : "Complimentary service"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      className="text-gray-400 hover:text-gray-700 text-xl leading-none"
                    >
                      ×
                    </button>
                  </div>

                  {reqError && (
                    <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                      {reqError}
                    </div>
                  )}

                  <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                    <span>Verify Your Last Name (as registered at check-in) *</span>
                    <input
                      required
                      minLength={2}
                      placeholder="e.g. Perera / Silva / Müller"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>

                  {selected.price > 0 && (
                    <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                      <span>Quantity</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={qty}
                        onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                        className="w-24 rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900"
                      />
                    </label>
                  )}

                  <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                    <span>Preferred Time / Notes (Optional)</span>
                    <textarea
                      rows={2}
                      placeholder="e.g. Deliver at 8:30 AM, oat milk, flight at 6 PM..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>

                  {selected.requiresPartner && menu.partnerTerms && (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900">
                      {menu.partnerTerms}
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      className="flex-1 rounded-lg border border-gray-300 py-2.5 text-xs font-semibold text-gray-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex-1 rounded-lg bg-[#066839] text-white py-2.5 text-xs font-semibold hover:bg-[#0F5132] disabled:opacity-50"
                    >
                      {busy ? "Sending..." : "Confirm Request"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
