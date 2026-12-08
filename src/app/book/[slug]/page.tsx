"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/api";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

interface WebsitePhoto {
  id: string;
  url: string;
  caption: string;
}

interface WebsiteReview {
  id: string;
  guestName: string;
  country: string;
  rating: number;
  quote: string;
  source: string;
  date: string;
}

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
  tagline?: string;
  about?: string;
  theme?: string;
  amenities?: string[];
  instagram?: string;
  contactEmail?: string;
  whatsappPhone?: string;
  mapUrl?: string;
  googleReviewUrl?: string;
  heroImage?: string;
  gallery?: WebsitePhoto[];
  reviews?: WebsiteReview[];
  reviewCount?: number;
  avgRating?: number | null;
}

const THEME_PALETTES: Record<string, { primary: string; dark: string; gradient: string }> = {
  emerald: { primary: "#066839", dark: "#0f5132", gradient: "linear-gradient(135deg, #066839 0%, #0f5132 55%, #18392b 100%)" },
  coastal: { primary: "#134074", dark: "#0b2545", gradient: "linear-gradient(135deg, #134074 0%, #0b2545 60%, #1d3557 100%)" },
  terracotta: { primary: "#9A3B1E", dark: "#6B2714", gradient: "linear-gradient(135deg, #9A3B1E 0%, #6B2714 60%, #3E1C14 100%)" },
  charcoal: { primary: "#1F2421", dark: "#111412", gradient: "linear-gradient(135deg, #2B302D 0%, #1F2421 60%, #111412 100%)" },
};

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
  imageUrl?: string;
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
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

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
  const palette = THEME_PALETTES[hotel.theme || "emerald"] || THEME_PALETTES.emerald;
  const gallery = hotel.gallery || [];
  const reviews = hotel.reviews || [];
  const amenities = hotel.amenities || [];
  const hasGallery = gallery.length > 0;
  const hasReviews = reviews.length > 0;

  return (
    <div className="min-h-screen bg-[#f4f7f5] text-[#18392b]">
      {/* Boutique Hotel Hero Banner (Cover Photo or Brand Gradient) */}
      <header
        className="relative overflow-hidden text-white"
        style={{ background: palette.gradient }}
      >
        {hotel.heroImage && (
          <>
            <img
              src={hotel.heroImage}
              alt={hotel.name}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/40 to-black/30" />
          </>
        )}
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm px-3 py-1 text-xs font-medium tracking-wide">
                <span className="h-2 w-2 rounded-full bg-[#4ade80]" />
                Official Direct Website · Best Rate Guaranteed
              </span>
              {hotel.avgRating && (
                <a
                  href="#reviews"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-400/95 text-black px-3 py-1 text-xs font-bold"
                >
                  <span>★ {hotel.avgRating.toFixed(1)}</span>
                  <span className="font-normal">({hotel.reviewCount} review{hotel.reviewCount === 1 ? "" : "s"})</span>
                </a>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-white/90">
              {hasGallery && <a href="#gallery" className="hover:underline">Photos</a>}
              <a href="#rooms" className="hover:underline">Rooms</a>
              {hasReviews && <a href="#reviews" className="hover:underline">Reviews</a>}
              <a href="#contact" className="hover:underline">Contact</a>
              <span className="hidden sm:inline font-mono opacity-80">
                In {hotel.checkInTime} · Out {hotel.checkOutTime}
              </span>
            </div>
          </div>

          <h1 className="mt-6 text-3xl sm:text-5xl font-bold tracking-tight drop-shadow-sm">
            {hotel.name}
          </h1>
          {hotel.tagline && (
            <p className="mt-2 text-base sm:text-xl text-white/95 font-light max-w-2xl">
              {hotel.tagline}
            </p>
          )}
          {locationLine && (
            <p className="mt-2 text-sm text-white/85 flex items-center gap-1.5">
              <span>📍 {locationLine}</span>
              {hotel.mapUrl && (
                <a href={hotel.mapUrl} target="_blank" rel="noreferrer" className="underline text-white ml-1">
                  Map ↗
                </a>
              )}
            </p>
          )}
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
                          {rt.imageUrl && (
                            <img
                              src={rt.imageUrl}
                              alt={rt.name}
                              className="w-full md:w-56 h-44 md:h-auto object-cover rounded-lg border border-[#dce7e1] shrink-0"
                            />
                          )}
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

            {/* Boutique Hotel Photo Gallery */}
            {hasGallery && (
              <section id="gallery" className="rounded-xl border border-[#d7e2dc] bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-[#18392b]">Photo Gallery</h2>
                    <p className="text-xs text-[#18392b]/65">Click any photo to view full screen</p>
                  </div>
                  <span className="text-xs font-mono text-[#18392b]/60">{gallery.length} photos</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {gallery.map((ph, idx) => (
                    <button
                      key={ph.id}
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="group relative rounded-lg overflow-hidden border border-[#dce7e1] text-left focus:outline-none"
                    >
                      <img
                        src={ph.url}
                        alt={ph.caption || hotel.name}
                        className="w-full h-36 sm:h-40 object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {ph.caption && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2.5 py-1.5 text-[11px] text-white truncate">
                          {ph.caption}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* About the Property & Amenities */}
            {(hotel.about || amenities.length > 0) && (
              <section className="rounded-xl border border-[#d7e2dc] bg-white p-6 shadow-sm space-y-4">
                <h2 className="text-xl font-bold text-[#18392b]">About {hotel.name}</h2>
                {hotel.about && (
                  <p className="text-sm sm:text-base text-[#18392b]/80 leading-relaxed whitespace-pre-line">
                    {hotel.about}
                  </p>
                )}
                {amenities.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {amenities.map((am) => (
                      <span
                        key={am}
                        className="rounded-full border border-[#c9ddd2] bg-[#f3f9f5] px-3 py-1 text-xs font-medium text-[#18392b]"
                      >
                        ✓ {am}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Guest Reviews Showcase */}
            {hasReviews && (
              <section id="reviews" className="rounded-xl border border-[#d7e2dc] bg-white p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold text-[#18392b]">Guest Reviews</h2>
                      {hotel.avgRating && (
                        <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-xs font-bold">
                          ★ {hotel.avgRating.toFixed(1)} / 5.0
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#18392b]/65">Verified guest feedback from recent stays</p>
                  </div>
                  {hotel.googleReviewUrl && (
                    <a
                      href={hotel.googleReviewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-[#c7d7ce] px-3.5 py-1.5 text-xs font-semibold text-[#18392b] hover:bg-[#f4f7f5]"
                    >
                      Read More on Google ↗
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {reviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="rounded-lg border border-[#e3ece7] bg-[#f8fbf9] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-amber-500 text-sm tracking-tight">
                            {"★".repeat(rev.rating)}
                            {"☆".repeat(Math.max(0, 5 - rev.rating))}
                          </span>
                          <span className="text-[11px] font-medium text-[#18392b]/55">{rev.source}</span>
                        </div>
                        <p className="text-sm text-[#18392b]/85 leading-relaxed">
                          &ldquo;{rev.quote}&rdquo;
                        </p>
                      </div>
                      <div className="text-xs text-[#18392b]/70 border-t border-[#e3ece7] pt-2">
                        <strong className="text-[#18392b]">{rev.guestName}</strong>
                        {rev.country ? ` · ${rev.country}` : ""}
                        {rev.date ? ` · ${rev.date}` : ""}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Direct Contact, Map & 1-Tap WhatsApp Concierge */}
            {(hotel.whatsappPhone || hotel.contactEmail || hotel.mapUrl || hotel.instagram) && (
              <section
                id="contact"
                className="rounded-xl border border-[#d7e2dc] bg-white p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-[#18392b]">Questions Before You Book?</h2>
                  <p className="text-sm text-[#18392b]/75">
                    Message {hotel.name} directly for airport pickups, honeymoon setups, or group stays.
                  </p>
                  {hotel.contactEmail && (
                    <p className="text-xs font-mono text-[#18392b]/70">{hotel.contactEmail}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {hotel.whatsappPhone && (
                    <a
                      href={buildWhatsAppUrl(
                        hotel.whatsappPhone,
                        `Hello ${hotel.name}, I saw your direct booking website and would like to ask about availability.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg text-white px-4 py-2 text-xs font-semibold hover:opacity-95"
                      style={{ backgroundColor: palette.primary }}
                    >
                      Chat on WhatsApp ↗
                    </a>
                  )}
                  {hotel.mapUrl && (
                    <a
                      href={hotel.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-[#c7d7ce] px-4 py-2 text-xs font-semibold text-[#18392b] hover:bg-[#f4f7f5]"
                    >
                      Directions ↗
                    </a>
                  )}
                  {hotel.instagram && (
                    <a
                      href={hotel.instagram}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-[#c7d7ce] px-4 py-2 text-xs font-semibold text-[#18392b] hover:bg-[#f4f7f5]"
                    >
                      Instagram ↗
                    </a>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Full-Screen Photo Lightbox */}
      {lightboxIndex !== null && gallery[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="max-w-4xl w-full space-y-3 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={gallery[lightboxIndex].url}
              alt={gallery[lightboxIndex].caption}
              className="w-full max-h-[78vh] object-contain rounded-lg mx-auto"
            />
            <div className="flex items-center justify-between text-white text-sm px-2">
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex - 1 + gallery.length) % gallery.length)}
                className="rounded bg-white/15 px-3 py-1.5 hover:bg-white/25"
              >
                ← Prev
              </button>
              <span className="truncate px-3">{gallery[lightboxIndex].caption}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLightboxIndex((lightboxIndex + 1) % gallery.length)}
                  className="rounded bg-white/15 px-3 py-1.5 hover:bg-white/25"
                >
                  Next →
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="rounded bg-white/20 px-3 py-1.5 hover:bg-white/30"
                >
                  Close ×
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
