"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/api";

interface PublicHotelProfile {
  slug: string;
  name: string;
  legalName: string;
  city: string;
  country: string;
  address: string;
  checkInTime: string;
  checkOutTime: string;
  currencyCode: string;
  taxMode: string;
  taxRatePct: number;
  serviceChargePct: number;
  bookingEnabled: boolean;
  roomsCount: number;
}

interface NightlyLine {
  date: string;
  effectiveRate: number;
  appliedPlan: string | null;
}

interface AvailableRoomType {
  id: string;
  code: string;
  name: string;
  description: string;
  bedConfig: string;
  maxAdults: number;
  maxChildren: number;
  sizeSqm: number;
  amenities: string[];
  baseRate: number;
  availableCount: number;
  fitsParty: boolean;
  quote: {
    nights: number;
    averageNightlyRate: number;
    roomSubtotal: number;
    discountAmount: number;
    promoApplied: string | null;
    serviceChargeAmount: number;
    taxAmount: number;
    totalAmount: number;
    taxMode: string;
    nightlyBreakdown: NightlyLine[];
  };
}

interface AvailabilityResponse {
  hotel: PublicHotelProfile;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  children: number;
  promoCode: string | null;
  promoValid: boolean;
  promoMessage: string;
  roomTypes: AvailableRoomType[];
}

interface BookingReceipt {
  confirmationCode: string;
  folioCode: string;
  status: string;
  channel: string;
  hotelSlug: string;
  hotelName: string;
  hotelAddress: string;
  checkInTime: string;
  checkOutTime: string;
  guestName: string;
  email: string;
  guestsLabel: string;
  roomType: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  currencyCode: string;
  roomSubtotal: number;
  discountAmount: number;
  promoApplied: string | null;
  serviceChargeAmount: number;
  taxAmount: number;
  totalAmount: number;
  taxMode: string;
  nightlyBreakdown: NightlyLine[];
  emailDelivery?: { sent?: boolean; mode?: string };
}

function isoDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function PublicDirectBookingPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "").trim();

  const [hotel, setHotel] = useState<PublicHotelProfile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [checkIn, setCheckIn] = useState(() => isoDateOffset(1));
  const [checkOut, setCheckOut] = useState(() => isoDateOffset(3));
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [promoCode, setPromoCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return (new URLSearchParams(window.location.search).get("promo") || "").trim().toUpperCase();
  });

  const [avail, setAvail] = useState<AvailabilityResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [expandedRateId, setExpandedRateId] = useState<string | null>(null);

  // Checkout state
  const [selectedRoom, setSelectedRoom] = useState<AvailableRoomType | null>(null);
  const [guestName, setGuestName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [idemKey, setIdemKey] = useState<string>("");
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);

  const todayIso = useMemo(() => isoDateOffset(0), []);

  const runSearch = useCallback(
    async (ci: string, co: string, ad: number, ch: number, promo: string) => {
      if (!slug) return;
      setSearching(true);
      setSearchError(null);
      try {
        const qs = new URLSearchParams({
          check_in: ci,
          check_out: co,
          adults: String(ad),
          children: String(ch),
        });
        if (promo.trim()) qs.set("promo_code", promo.trim().toUpperCase());

        const res = await fetch(
          `${API_BASE_URL}/public/hotels/${encodeURIComponent(slug)}/availability?${qs.toString()}`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.detail || `Could not load availability (${res.status})`);
        }
        setAvail(data as AvailabilityResponse);
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Failed to check availability");
      } finally {
        setSearching(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    if (!slug) return;
    let active = true;
    (async () => {
      setLoadingProfile(true);
      setNotFound(false);
      try {
        const res = await fetch(`${API_BASE_URL}/public/hotels/${encodeURIComponent(slug)}`);
        if (res.status === 404) {
          if (active) setNotFound(true);
          return;
        }
        if (!res.ok) throw new Error("Could not load hotel");
        const data = (await res.json()) as PublicHotelProfile;
        if (active) {
          setHotel(data);
          if (data.bookingEnabled) {
            runSearch(checkIn, checkOut, adults, children, "");
          }
        }
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoadingProfile(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedRoom(null);
    runSearch(checkIn, checkOut, adults, children, promoCode);
  };

  const openCheckout = (rt: AvailableRoomType) => {
    setSelectedRoom(rt);
    setBookingError(null);
    setIdemKey(
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `pub-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || !slug) return;
    setBookingBusy(true);
    setBookingError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/hotels/${encodeURIComponent(slug)}/book`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idemKey || `pub-${Date.now()}`,
        },
        body: JSON.stringify({
          roomTypeId: selectedRoom.id,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          adults,
          children,
          guestName: guestName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          promoCode: promoCode.trim() ? promoCode.trim().toUpperCase() : null,
          specialRequests: specialRequests.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || `Booking could not be completed (${res.status})`);
      }
      setReceipt(data as BookingReceipt);
      setSelectedRoom(null);
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setBookingBusy(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="min-h-screen bg-[#f4f7f5] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="h-9 w-9 mx-auto rounded-full border-2 border-[#066839] border-t-transparent animate-spin" />
          <p className="text-sm text-[#18392b]/70">Loading live hotel availability...</p>
        </div>
      </div>
    );
  }

  if (notFound || !hotel) {
    return (
      <div className="min-h-screen bg-[#f4f7f5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-[#d7e2dc] bg-white p-8 text-center space-y-4 shadow-sm">
          <div className="mx-auto h-12 w-12 rounded-full bg-[#eef6f1] flex items-center justify-center text-[#066839] font-bold text-xl">
            ?
          </div>
          <h1 className="text-xl font-bold text-[#18392b]">Hotel Booking Page Not Found</h1>
          <p className="text-sm text-[#18392b]/70">
            We couldn&apos;t find a property with link <span className="font-mono">/book/{slug}</span>.
          </p>
          <Link
            href="/"
            className="inline-block rounded-lg bg-[#066839] text-white px-5 py-2.5 text-sm font-medium hover:bg-[#0f5132]"
          >
            Back to VORWIK
          </Link>
        </div>
      </div>
    );
  }

  const currency = hotel.currencyCode || "USD";
  const locationLine = [hotel.address, hotel.city, hotel.country].filter(Boolean).join(" · ");

  return (
    <div className="min-h-screen bg-[#f4f7f5] text-[#18392b]">
      {/* Branded Hotel Hero */}
      <header className="bg-gradient-to-br from-[#066839] via-[#0f5132] to-[#18392b] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium tracking-wide">
              <span className="h-2 w-2 rounded-full bg-[#4ade80]" />
              Official Direct Booking · Best Rate Guaranteed
            </span>
            <span className="text-xs text-white/75 font-mono">
              Check-In {hotel.checkInTime} · Check-Out {hotel.checkOutTime}
            </span>
          </div>
          <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight">{hotel.name}</h1>
          {locationLine && <p className="mt-1.5 text-sm sm:text-base text-white/85">{locationLine}</p>}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 -mt-5 pb-16 space-y-6">
        {!hotel.bookingEnabled ? (
          <div className="rounded-xl border border-[#d7e2dc] bg-white p-8 text-center shadow-sm space-y-2">
            <h2 className="text-lg font-semibold text-[#18392b]">Online Reservations Temporarily Paused</h2>
            <p className="text-sm text-[#18392b]/70">
              {hotel.name} is not currently accepting direct online reservations. Please contact the hotel reception directly.
            </p>
          </div>
        ) : receipt ? (
          /* Instant Confirmation Receipt */
          <section className="rounded-xl border border-[#b9dec9] bg-white p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e3ece7] pb-5">
              <div>
                <span className="inline-block rounded-full bg-[#e6f5ec] text-[#066839] px-3 py-1 text-xs font-semibold">
                  ✓ Reservation Confirmed Instantly
                </span>
                <h2 className="mt-2 text-2xl font-bold text-[#18392b]">
                  See you soon, {receipt.guestName}!
                </h2>
                <p className="text-sm text-[#18392b]/70 mt-1">
                  Confirmation sent to <strong>{receipt.email}</strong>
                  {receipt.emailDelivery?.mode === "dry-run"
                    ? " (email preview mode — save or print this receipt)"
                    : ""}
                </p>
              </div>
              <div className="rounded-lg bg-[#eef6f1] border border-[#c4dfd0] px-5 py-3 text-center">
                <div className="text-[11px] uppercase tracking-wider text-[#0f5132] font-semibold">
                  Confirmation Code
                </div>
                <div className="font-mono text-2xl font-bold text-[#066839]">
                  {receipt.confirmationCode}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-lg bg-[#f8fbf9] border border-[#e3ece7] p-4 space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#0f5132]">Stay Details</div>
                <div><strong>Property:</strong> {receipt.hotelName}</div>
                {receipt.hotelAddress && <div className="text-[#18392b]/75">{receipt.hotelAddress}</div>}
                <div><strong>Room:</strong> {receipt.roomType} ({receipt.roomNumber})</div>
                <div><strong>Guests:</strong> {receipt.guestsLabel}</div>
                <div>
                  <strong>Check-In:</strong> {receipt.checkInDate} (from {receipt.checkInTime})
                </div>
                <div>
                  <strong>Check-Out:</strong> {receipt.checkOutDate} (by {receipt.checkOutTime})
                </div>
              </div>

              <div className="rounded-lg bg-[#f8fbf9] border border-[#e3ece7] p-4 space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#0f5132]">Price Summary</div>
                <div className="flex justify-between">
                  <span>Room Subtotal ({receipt.nights} night{receipt.nights > 1 ? "s" : ""})</span>
                  <span className="font-mono">{receipt.currencyCode} {receipt.roomSubtotal.toFixed(2)}</span>
                </div>
                {receipt.discountAmount > 0 && (
                  <div className="flex justify-between text-[#066839]">
                    <span>Promo ({receipt.promoApplied})</span>
                    <span className="font-mono">-{receipt.currencyCode} {receipt.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                {receipt.serviceChargeAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Service Charge</span>
                    <span className="font-mono">{receipt.currencyCode} {receipt.serviceChargeAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Taxes ({receipt.taxMode})</span>
                  <span className="font-mono">{receipt.currencyCode} {receipt.taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-[#d7e2dc] pt-2 mt-2 font-bold text-base text-[#066839]">
                  <span>Total Due at Property</span>
                  <span className="font-mono">{receipt.currencyCode} {receipt.totalAmount.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg bg-[#066839] text-white px-5 py-2.5 text-sm font-semibold hover:bg-[#0f5132]"
              >
                Print Confirmation Receipt
              </button>
              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  runSearch(checkIn, checkOut, adults, children, promoCode);
                }}
                className="rounded-lg border border-[#c7d7ce] bg-white px-5 py-2.5 text-sm font-medium hover:bg-[#f4f7f5]"
              >
                Book Another Room
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Search & Promo Form Card */}
            <form
              onSubmit={handleSearchSubmit}
              className="rounded-xl border border-[#d7e2dc] bg-white p-4 sm:p-5 shadow-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
            >
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#18392b]/75">Check-In</span>
                <input
                  type="date"
                  min={todayIso}
                  required
                  value={checkIn}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCheckIn(val);
                    if (val >= checkOut) {
                      const next = new Date(val);
                      next.setDate(next.getDate() + 1);
                      setCheckOut(next.toISOString().slice(0, 10));
                    }
                  }}
                  className="rounded-lg border border-[#c7d7ce] px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#066839]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#18392b]/75">Check-Out</span>
                <input
                  type="date"
                  min={checkIn}
                  required
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="rounded-lg border border-[#c7d7ce] px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#066839]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#18392b]/75">Adults</span>
                <select
                  value={adults}
                  onChange={(e) => setAdults(Number(e.target.value))}
                  className="rounded-lg border border-[#c7d7ce] px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#066839]"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} Adult{n > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#18392b]/75">Children</span>
                <select
                  value={children}
                  onChange={(e) => setChildren(Number(e.target.value))}
                  className="rounded-lg border border-[#c7d7ce] px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#066839]"
                >
                  {[0, 1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} Child{n === 1 ? "" : "ren"}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#18392b]/75">Promo Code</span>
                <input
                  placeholder="Optional"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  className="rounded-lg border border-[#c7d7ce] px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:border-[#066839]"
                />
              </label>
              <button
                type="submit"
                disabled={searching}
                className="rounded-lg bg-[#066839] text-white py-2.5 px-4 text-sm font-semibold hover:bg-[#0f5132] disabled:opacity-60"
              >
                {searching ? "Searching..." : "Check Rates"}
              </button>
            </form>

            {searchError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {searchError}
              </div>
            )}

            {avail?.promoMessage && (
              <div
                className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
                  avail.promoValid
                    ? "border-[#b9dec9] bg-[#eef6f1] text-[#066839]"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {avail.promoMessage}
              </div>
            )}

            {/* Selected Room Checkout Panel */}
            {selectedRoom && (
              <section className="rounded-xl border-2 border-[#066839] bg-white p-6 shadow-md space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3ece7] pb-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#066839]">
                      Complete Your Direct Booking
                    </div>
                    <h2 className="text-xl font-bold text-[#18392b]">
                      {selectedRoom.name} · {selectedRoom.quote.nights} Night
                      {selectedRoom.quote.nights > 1 ? "s" : ""}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRoom(null)}
                    className="text-xs text-[#18392b]/70 hover:underline"
                  >
                    ← Choose a different room
                  </button>
                </div>

                {bookingError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {bookingError}
                  </div>
                )}

                <form onSubmit={handleConfirmBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 space-y-3">
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-semibold text-[#18392b]/80">Guest Full Name *</span>
                      <input
                        required
                        minLength={2}
                        placeholder="e.g., Amara Perera"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        className="rounded-lg border border-[#c7d7ce] px-3 py-2.5 text-sm focus:outline-none focus:border-[#066839]"
                      />
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-[#18392b]/80">Email Address *</span>
                        <input
                          type="email"
                          required
                          placeholder="guest@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="rounded-lg border border-[#c7d7ce] px-3 py-2.5 text-sm focus:outline-none focus:border-[#066839]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-[#18392b]/80">Phone / WhatsApp</span>
                        <input
                          placeholder="+1 555 0100"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="rounded-lg border border-[#c7d7ce] px-3 py-2.5 text-sm focus:outline-none focus:border-[#066839]"
                        />
                      </label>
                    </div>
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-semibold text-[#18392b]/80">Special Requests (Optional)</span>
                      <textarea
                        rows={2}
                        placeholder="Late arrival, airport pickup, high floor, baby crib..."
                        value={specialRequests}
                        onChange={(e) => setSpecialRequests(e.target.value)}
                        className="rounded-lg border border-[#c7d7ce] px-3 py-2 text-sm focus:outline-none focus:border-[#066839]"
                      />
                    </label>
                  </div>

                  <div className="lg:col-span-5 rounded-lg bg-[#f8fbf9] border border-[#dce7e1] p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-2 text-sm">
                      <div className="font-semibold text-[#0f5132]">Stay Summary</div>
                      <div className="text-xs text-[#18392b]/75 font-mono">
                        {checkIn} → {checkOut} ({selectedRoom.quote.nights} nights · {adults} adult
                        {adults > 1 ? "s" : ""}
                        {children > 0 ? `, ${children} child` : ""})
                      </div>
                      <div className="flex justify-between pt-2 border-t border-[#e3ece7]">
                        <span>Room Subtotal</span>
                        <span className="font-mono">{currency} {selectedRoom.quote.roomSubtotal.toFixed(2)}</span>
                      </div>
                      {selectedRoom.quote.discountAmount > 0 && (
                        <div className="flex justify-between text-[#066839]">
                          <span>Promo ({selectedRoom.quote.promoApplied})</span>
                          <span className="font-mono">-{currency} {selectedRoom.quote.discountAmount.toFixed(2)}</span>
                        </div>
                      )}
                      {selectedRoom.quote.serviceChargeAmount > 0 && (
                        <div className="flex justify-between">
                          <span>Service Charge</span>
                          <span className="font-mono">{currency} {selectedRoom.quote.serviceChargeAmount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>Taxes ({selectedRoom.quote.taxMode})</span>
                        <span className="font-mono">{currency} {selectedRoom.quote.taxAmount.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between border-t border-[#c7d7ce] pt-2 font-bold text-base text-[#066839]">
                        <span>Total Stay Price</span>
                        <span className="font-mono">{currency} {selectedRoom.quote.totalAmount.toFixed(2)}</span>
                      </div>
                      <p className="text-[11px] text-[#18392b]/65">
                        Pay directly at the property via Cash, Card POS, or Bank Transfer. No booking fees.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={bookingBusy}
                      className="w-full rounded-lg bg-[#066839] text-white py-3 text-sm font-semibold hover:bg-[#0f5132] disabled:opacity-60"
                    >
                      {bookingBusy ? "Confirming Reservation..." : "Confirm Instant Reservation →"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Available Room Types Grid */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#18392b]">
                  Available Room Categories
                  {avail ? ` · ${avail.nights} Night${avail.nights > 1 ? "s" : ""}` : ""}
                </h2>
                <span className="text-xs text-[#18392b]/65">
                  Prices in {currency} ({hotel.taxMode} tax)
                </span>
              </div>

              {!avail || avail.roomTypes.length === 0 ? (
                <div className="rounded-xl border border-[#d7e2dc] bg-white p-8 text-center text-sm text-[#18392b]/70">
                  {searching
                    ? "Checking real-time room inventory..."
                    : "No room categories configured yet for this hotel."}
                </div>
              ) : (
                <div className="space-y-4">
                  {avail.roomTypes.map((rt) => {
                    const soldOut = rt.availableCount <= 0;
                    const expanded = expandedRateId === rt.id;
                    return (
                      <article
                        key={rt.id}
                        className={`rounded-xl border bg-white p-5 shadow-sm transition ${
                          soldOut ? "border-[#e3ece7] opacity-70" : "border-[#d7e2dc] hover:border-[#066839]/60"
                        }`}
                      >
                        <div className="flex flex-col md:flex-row justify-between gap-5">
                          <div className="space-y-2.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-bold text-[#18392b]">{rt.name}</h3>
                              <span className="rounded bg-[#eef6f1] text-[#0f5132] px-2 py-0.5 text-xs font-mono">
                                {rt.code}
                              </span>
                              {!rt.fitsParty ? (
                                <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-xs font-medium">
                                  Max {rt.maxAdults} adults / {rt.maxAdults + rt.maxChildren} guests
                                </span>
                              ) : soldOut ? (
                                <span className="rounded-full bg-red-100 text-red-700 px-2.5 py-0.5 text-xs font-semibold">
                                  Sold Out
                                </span>
                              ) : (
                                <span className="rounded-full bg-[#e6f5ec] text-[#066839] px-2.5 py-0.5 text-xs font-semibold">
                                  {rt.availableCount} room{rt.availableCount > 1 ? "s" : ""} available
                                </span>
                              )}
                            </div>

                            {rt.description && (
                              <p className="text-sm text-[#18392b]/75">{rt.description}</p>
                            )}

                            <div className="flex flex-wrap gap-3 text-xs text-[#18392b]/75">
                              <span>🛏 {rt.bedConfig}</span>
                              <span>📐 {rt.sizeSqm} m²</span>
                              <span>
                                👤 Up to {rt.maxAdults} Adult{rt.maxAdults > 1 ? "s" : ""}
                                {rt.maxChildren > 0 ? ` + ${rt.maxChildren} Child` : ""}
                              </span>
                            </div>

                            {rt.amenities.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {rt.amenities.slice(0, 8).map((a) => (
                                  <span
                                    key={a}
                                    className="rounded-full border border-[#dce7e1] bg-[#f8fbf9] px-2.5 py-0.5 text-[11px] text-[#18392b]/80"
                                  >
                                    {a}
                                  </span>
                                ))}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => setExpandedRateId(expanded ? null : rt.id)}
                              className="text-xs font-medium text-[#066839] hover:underline pt-1"
                            >
                              {expanded ? "Hide nightly breakdown ▲" : "View nightly rate breakdown ▼"}
                            </button>

                            {expanded && (
                              <div className="mt-2 rounded-lg bg-[#f8fbf9] border border-[#e3ece7] p-3 text-xs space-y-1">
                                {rt.quote.nightlyBreakdown.map((n) => (
                                  <div key={n.date} className="flex justify-between font-mono">
                                    <span>
                                      {n.date} {n.appliedPlan ? `· ${n.appliedPlan}` : "· Base Rate"}
                                    </span>
                                    <span>
                                      {currency} {n.effectiveRate.toFixed(2)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="md:w-56 shrink-0 flex flex-col justify-between items-start md:items-end border-t md:border-t-0 md:border-l border-[#e3ece7] pt-4 md:pt-0 md:pl-5 gap-3">
                            <div className="md:text-right">
                              <div className="text-xs text-[#18392b]/65">
                                {currency} {rt.quote.averageNightlyRate.toFixed(2)} / night avg
                              </div>
                              <div className="text-2xl font-bold font-mono text-[#066839] mt-0.5">
                                {currency} {rt.quote.totalAmount.toFixed(2)}
                              </div>
                              <div className="text-[11px] text-[#18392b]/65">
                                Total for {rt.quote.nights} night{rt.quote.nights > 1 ? "s" : ""} (
                                {rt.quote.taxMode === "inclusive" ? "incl. tax" : `+ ${currency} ${rt.quote.taxAmount.toFixed(2)} tax`})
                              </div>
                              {rt.quote.discountAmount > 0 && (
                                <div className="text-xs font-semibold text-[#1b7d4f] mt-1">
                                  Saves {currency} {rt.quote.discountAmount.toFixed(2)} ({rt.quote.promoApplied})
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={soldOut}
                              onClick={() => openCheckout(rt)}
                              className="w-full rounded-lg bg-[#066839] text-white py-2.5 px-4 text-sm font-semibold hover:bg-[#0f5132] disabled:bg-[#c7d7ce] disabled:text-[#18392b]/50"
                            >
                              {soldOut ? "Unavailable" : "Select Room →"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-[#dce7e1] bg-white py-5 text-center text-xs text-[#18392b]/60 print:hidden">
        Direct booking engine powered by{" "}
        <Link href="/" className="font-semibold text-[#066839] hover:underline">
          VORWIK PMS
        </Link>{" "}
        · Zero OTA Commission
      </footer>
    </div>
  );
}
