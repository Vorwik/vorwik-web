"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/accommodationTypes";
import { sanitizeExternalUrl } from "@/lib/html";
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

interface NightlyLine {
  date: string;
  effectiveRate: number;
  appliedPlan: string | null;
}

interface AvailableRoomType {
  id: string;
  code: string;
  name: string;
  category?: string;
  bedroomCount?: number;
  description: string;
  bedConfig: string;
  maxAdults: number;
  maxChildren: number;
  sizeSqm: number;
  amenities: string[];
  imageUrl?: string;
  photos?: Array<{ url: string; caption?: string; isPrimary?: boolean }>;
  baseRate: number;
  availableCount: number;
  fitsParty: boolean;
  quote: {
    nights: number;
    averageNightlyRate: number;
    roomOnlySubtotal?: number;
    occupancySurchargeTotal?: number;
    packageTotal?: number;
    packageApplied?: string | null;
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

interface AvailabilityPackage {
  code: string;
  name: string;
  description: string;
  pricingMode: string;
  adultPrice: number;
  childPrice: number;
  flatPrice: number;
  discountPct: number;
  includedItems: string[];
}

interface CancellationPolicyPublic {
  id: string;
  name: string;
  description: string;
  tiers: Array<{
    minDaysBefore: number;
    maxDaysBefore: number | null;
    feeType: string;
    feeValue: number;
    label: string;
  }>;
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
  cancellationPolicy?: CancellationPolicyPublic | null;
  packages?: AvailabilityPackage[];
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

interface EditorialPalette {
  primary: string;
  primaryHover: string;
  secondary: string;
  secondaryBg: string;
  secondaryText: string;
  surface: string;
  surfaceLow: string;
  surfaceCard: string;
  text: string;
  textMuted: string;
  border: string;
  heroGrad: string;
}

const EDITORIAL_THEMES: Record<string, EditorialPalette> = {
  terracotta: {
    primary: "#A1392F",
    primaryHover: "#C15045",
    secondary: "#3D6754",
    secondaryBg: "#BFEDD5",
    secondaryText: "#2F5242",
    surface: "#FFF8F7",
    surfaceLow: "#FFF0EE",
    surfaceCard: "#FFFFFF",
    text: "#241917",
    textMuted: "#57423F",
    border: "#DEC0BC",
    heroGrad: "linear-gradient(135deg, #A1392F 0%, #6D261F 60%, #241917 100%)",
  },
  emerald: {
    primary: "#066839",
    primaryHover: "#0F5132",
    secondary: "#1B7D4F",
    secondaryBg: "#D8F3E4",
    secondaryText: "#0F5132",
    surface: "#F8FBF9",
    surfaceLow: "#EEF6F1",
    surfaceCard: "#FFFFFF",
    text: "#182921",
    textMuted: "#475E53",
    border: "#CFE0D5",
    heroGrad: "linear-gradient(135deg, #066839 0%, #0F5132 55%, #18392B 100%)",
  },
  coastal: {
    primary: "#134074",
    primaryHover: "#1D5696",
    secondary: "#2E6F64",
    secondaryBg: "#D4EFE9",
    secondaryText: "#1E4F47",
    surface: "#F7FAFD",
    surfaceLow: "#EDF3FA",
    surfaceCard: "#FFFFFF",
    text: "#132234",
    textMuted: "#47596E",
    border: "#C9D7E6",
    heroGrad: "linear-gradient(135deg, #134074 0%, #0B2545 60%, #1B3A5C 100%)",
  },
  charcoal: {
    primary: "#1F2421",
    primaryHover: "#363D39",
    secondary: "#3D6754",
    secondaryBg: "#DCEEE5",
    secondaryText: "#264738",
    surface: "#FAF9F6",
    surfaceLow: "#F2F0EB",
    surfaceCard: "#FFFFFF",
    text: "#1C1B19",
    textMuted: "#575550",
    border: "#D8D5CD",
    heroGrad: "linear-gradient(135deg, #2D322F 0%, #1F2421 60%, #111412 100%)",
  },
};

function isoDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatShortDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatMoney(curr: string, n: number): string {
  return `${curr} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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

  // Selected room + live checkout form in right sticky column
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [selectedPackageCode, setSelectedPackageCode] = useState<string>("");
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
    async (ci: string, co: string, ad: number, ch: number, promo: string, pkgCode?: string) => {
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
        const effectivePkg = pkgCode !== undefined ? pkgCode : selectedPackageCode;
        if (effectivePkg.trim()) qs.set("package_code", effectivePkg.trim().toUpperCase());
        const res = await fetch(
          `${API_BASE_URL}/public/hotels/${encodeURIComponent(slug)}/availability?${qs.toString()}`
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || `Could not check availability (${res.status})`);
        }
        const data: AvailabilityResponse = await res.json();
        setAvail(data);
        setSelectedRoomId((prev) => {
          if (prev && data.roomTypes.some((r) => r.id === prev && r.availableCount > 0)) {
            return prev;
          }
          const firstAvail = data.roomTypes.find((r) => r.availableCount > 0);
          return firstAvail ? firstAvail.id : null;
        });
        setIdemKey(`bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Failed to load availability");
      } finally {
        setSearching(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoadingProfile(true);
    setNotFound(false);
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/public/hotels/${encodeURIComponent(slug)}`);
        if (!res.ok) {
          if (active) setNotFound(true);
          return;
        }
        const profile: PublicHotelProfile = await res.json();
        if (!active) return;
        setHotel(profile);
        if (profile.bookingEnabled) {
          await runSearch(checkIn, checkOut, adults, children, promoCode, "");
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

  const selectedRoom = useMemo(() => {
    if (!avail) return null;
    return (
      avail.roomTypes.find((r) => r.id === selectedRoomId && r.availableCount > 0) ||
      avail.roomTypes.find((r) => r.availableCount > 0) ||
      null
    );
  }, [avail, selectedRoomId]);

  const handleSelectSuite = (rt: AvailableRoomType) => {
    if (rt.availableCount <= 0) return;
    setSelectedRoomId(rt.id);
    setBookingError(null);
    setIdemKey(`bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReceipt(null);
    void runSearch(checkIn, checkOut, adults, children, promoCode, selectedPackageCode);
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || !hotel) return;
    setBookingBusy(true);
    setBookingError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/hotels/${encodeURIComponent(slug)}/book`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idemKey || `bk-${Date.now()}`,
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
          packageCode: selectedPackageCode || null,
          promoCode: promoCode.trim() ? promoCode.trim().toUpperCase() : null,
          specialRequests: specialRequests.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Booking could not be completed (${res.status})`);
      }
      const confirmed: BookingReceipt = await res.json();
      setReceipt(confirmed);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setBookingBusy(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="min-h-screen bg-[#FFF8F7] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="h-9 w-9 mx-auto rounded-full border-2 border-[#066839] border-t-transparent animate-spin" />
          <p className="text-sm text-[#241917]/70">Loading live availability...</p>
        </div>
      </div>
    );
  }

  if (notFound || !hotel) {
    return (
      <div className="min-h-screen bg-[#FFF8F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-md border border-[#DEC0BC] bg-white p-8 text-center space-y-4">
          <h1 className="text-2xl font-semibold text-[#241917]">Hotel Website Not Found</h1>
          <p className="text-sm text-[#57423F]">
            We couldn&apos;t find a property for <span className="font-mono">/hotel/{slug}</span>.
          </p>
          <Link
            href="/"
            className="inline-block rounded bg-[#066839] text-white px-5 py-2.5 text-sm font-semibold"
          >
            Back to VORWIK
          </Link>
        </div>
      </div>
    );
  }

  const palette = EDITORIAL_THEMES[hotel.theme || "emerald"] || EDITORIAL_THEMES.emerald;
  const currency = hotel.currencyCode || "USD";
  const gallery = hotel.gallery || [];
  const reviews = hotel.reviews || [];
  const amenities = hotel.amenities || [];
  const locationUpper = [hotel.city, hotel.country].filter(Boolean).join(" · ").toUpperCase();
  const locationLine = [hotel.address, hotel.city, hotel.country].filter(Boolean).join(" · ");
  const dateLabel = `${formatShortDate(checkIn)} – ${formatShortDate(checkOut)}`;
  const nightsCount = avail?.nights ?? Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000));
  const totalGuests = adults + children;
  const featurePhoto = gallery[0]?.url || hotel.heroImage || "";

  return (
    <div
      className="min-h-screen flex flex-col pb-24 scroll-smooth"
      style={{
        backgroundColor: palette.surface,
        color: palette.text,
        fontFamily: '"Quicksand", ui-sans-serif, system-ui, sans-serif',
      }}
    >
      {/* Editorial Fonts (Pompiere + Quicksand + Xanh Mono) */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Pompiere&family=Quicksand:wght@400;500;600;700&family=Xanh+Mono&display=swap"
      />
      <style>{`
        .ed-display { font-family: "Pompiere", Georgia, serif; }
        .ed-mono { font-family: "Xanh Mono", ui-monospace, monospace; }
      `}</style>

      {/* Sticky Editorial Top Header */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{ backgroundColor: palette.surface, borderColor: palette.border }}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-baseline gap-2.5 min-w-0">
            <span className="ed-display text-2xl sm:text-[30px] leading-none truncate" style={{ color: palette.text }}>
              {hotel.name}
            </span>
            {hotel.city && (
              <span className="ed-mono hidden sm:inline text-xs tracking-wider uppercase" style={{ color: palette.textMuted }}>
                {hotel.city}
              </span>
            )}
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-semibold">
            <a href="#suites" style={{ color: palette.textMuted }} className="hover:opacity-80">
              Rooms
            </a>
            {gallery.length > 0 && (
              <a href="#gallery" style={{ color: palette.textMuted }} className="hover:opacity-80">
                Gallery
              </a>
            )}
            {reviews.length > 0 && (
              <a href="#reviews" style={{ color: palette.textMuted }} className="hover:opacity-80">
                Reviews
              </a>
            )}
            {(hotel.about || amenities.length > 0) && (
              <a href="#about" style={{ color: palette.textMuted }} className="hover:opacity-80">
                About
              </a>
            )}
            <a href="#reserve" style={{ color: palette.textMuted }} className="hover:opacity-80">
              Summary
            </a>
          </nav>

          <a
            href="#booking-engine"
            className="inline-flex items-center justify-center px-4 sm:px-6 py-2 rounded text-sm font-bold text-white shrink-0 transition-opacity hover:opacity-90"
            style={{ backgroundColor: palette.primary }}
          >
            Book stay
          </a>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Story-First Framed Editorial Hero */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8">
          <div
            className="relative rounded-md overflow-hidden border"
            style={{ borderColor: palette.border, background: palette.heroGrad }}
          >
            {hotel.heroImage ? (
              <img
                src={hotel.heroImage}
                alt={hotel.name}
                className="w-full h-72 sm:h-[460px] object-cover"
              />
            ) : (
              <div className="w-full h-64 sm:h-[360px]" style={{ background: palette.heroGrad }} />
            )}
            <div
              className="absolute inset-0 flex flex-col justify-end p-5 sm:p-8"
              style={{
                background:
                  "linear-gradient(to top, rgba(20,14,13,0.88) 0%, rgba(20,14,13,0.45) 50%, rgba(20,14,13,0.12) 100%)",
              }}
            >
              <div className="max-w-2xl flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="ed-mono text-xs text-white/90 uppercase tracking-widest">
                    {[locationUpper, hotel.roomsCount > 0 ? `${hotel.roomsCount} ROOMS` : ""].filter(Boolean).join(" · ") || "OFFICIAL DIRECT BOOKING"}
                  </span>
                  {hotel.avgRating && (
                    <a
                      href="#reviews"
                      className="inline-flex items-center gap-1 rounded-full bg-white/90 text-[#241917] px-2.5 py-0.5 text-xs font-bold"
                    >
                      <span className="text-amber-600">★</span>
                      <span>{hotel.avgRating.toFixed(1)}</span>
                      <span className="font-medium opacity-75">({hotel.reviewCount})</span>
                    </a>
                  )}
                </div>
                <h1 className="ed-display text-4xl sm:text-[56px] sm:leading-[60px] text-white tracking-tight">
                  {hotel.tagline || hotel.name}
                </h1>
                {hotel.about && (
                  <p className="hidden sm:block text-base text-white/90 max-w-prose line-clamp-2">
                    {hotel.about}
                  </p>
                )}
              </div>
            </div>
          </div>
          {hotel.about && (
            <p className="sm:hidden text-sm mt-4 leading-relaxed" style={{ color: palette.textMuted }}>
              {hotel.about}
            </p>
          )}
        </section>

        {/* Booking Engine & Confirmation */}
        <section id="booking-engine" className="max-w-[1200px] mx-auto px-4 sm:px-8 pb-12">
          {!hotel.bookingEnabled ? (
            <div
              className="rounded-md border p-8 text-center space-y-2"
              style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border }}
            >
              <h2 className="ed-display text-3xl">Direct Reservations Currently Paused</h2>
              <p className="text-sm" style={{ color: palette.textMuted }}>
                Please contact {hotel.name} directly for availability.
              </p>
            </div>
          ) : receipt ? (
            /* Instant Live Confirmation Receipt */
            <section
              className="rounded-md border p-6 sm:p-8 space-y-6"
              style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border }}
            >
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5"
                style={{ borderColor: palette.border }}
              >
                <div>
                  <span
                    className="inline-block rounded-full px-3 py-1 text-xs font-bold"
                    style={{ backgroundColor: palette.secondaryBg, color: palette.secondaryText }}
                  >
                    ✓ Reservation Confirmed Instantly
                  </span>
                  <h2 className="ed-display text-4xl mt-2">See you soon, {receipt.guestName}</h2>
                  <p className="text-sm mt-1" style={{ color: palette.textMuted }}>
                    Confirmation sent to <strong>{receipt.email}</strong>
                  </p>
                </div>
                <div
                  className="rounded-md border px-5 py-3 text-center"
                  style={{ backgroundColor: palette.surfaceLow, borderColor: palette.border }}
                >
                  <div className="ed-mono text-[11px] uppercase tracking-wider" style={{ color: palette.textMuted }}>
                    Confirmation Ref
                  </div>
                  <div className="ed-mono text-2xl font-bold" style={{ color: palette.primary }}>
                    {receipt.confirmationCode}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div
                  className="rounded-md border p-4 space-y-1.5"
                  style={{ backgroundColor: palette.surfaceLow, borderColor: palette.border }}
                >
                  <div className="ed-mono text-xs uppercase" style={{ color: palette.secondary }}>
                    Stay Details
                  </div>
                  <div><strong>Property:</strong> {receipt.hotelName}</div>
                  {receipt.hotelAddress && <div style={{ color: palette.textMuted }}>{receipt.hotelAddress}</div>}
                  <div><strong>Room:</strong> {receipt.roomType} ({receipt.roomNumber})</div>
                  <div><strong>Guests:</strong> {receipt.guestsLabel}</div>
                  <div><strong>Check-in:</strong> {receipt.checkInDate} ({receipt.checkInTime})</div>
                  <div><strong>Check-out:</strong> {receipt.checkOutDate} ({receipt.checkOutTime})</div>
                </div>
                <div
                  className="rounded-md border p-4 space-y-1.5"
                  style={{ backgroundColor: palette.surfaceLow, borderColor: palette.border }}
                >
                  <div className="ed-mono text-xs uppercase" style={{ color: palette.secondary }}>
                    Price Summary
                  </div>
                  <div className="flex justify-between">
                    <span>Room Subtotal ({receipt.nights} nt)</span>
                    <span className="ed-mono">{formatMoney(receipt.currencyCode, receipt.roomSubtotal)}</span>
                  </div>
                  {receipt.discountAmount > 0 && (
                    <div className="flex justify-between" style={{ color: palette.secondary }}>
                      <span>Promo ({receipt.promoApplied})</span>
                      <span className="ed-mono">-{formatMoney(receipt.currencyCode, receipt.discountAmount)}</span>
                    </div>
                  )}
                  {receipt.serviceChargeAmount > 0 && (
                    <div className="flex justify-between">
                      <span>Service Charge</span>
                      <span className="ed-mono">{formatMoney(receipt.currencyCode, receipt.serviceChargeAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Taxes ({receipt.taxMode})</span>
                    <span className="ed-mono">{formatMoney(receipt.currencyCode, receipt.taxAmount)}</span>
                  </div>
                  <div
                    className="flex justify-between border-t pt-2 mt-2 font-bold text-base"
                    style={{ borderColor: palette.border, color: palette.primary }}
                  >
                    <span>Total Stay</span>
                    <span className="ed-mono">{formatMoney(receipt.currencyCode, receipt.totalAmount)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded px-5 py-2.5 text-sm font-bold text-white"
                  style={{ backgroundColor: palette.primary }}
                >
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    void runSearch(checkIn, checkOut, adults, children, promoCode);
                  }}
                  className="rounded border px-5 py-2.5 text-sm font-semibold"
                  style={{ borderColor: palette.border, backgroundColor: palette.surfaceCard }}
                >
                  Book Another Room
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* Editorial Date, Guests (+/-) & Promo Search Bar */}
              <form
                onSubmit={handleSearchSubmit}
                className="rounded-md border p-4 sm:p-6 mb-6 sm:mb-8"
                style={{ backgroundColor: palette.surfaceLow, borderColor: palette.border }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4 items-end">
                  <label className="lg:col-span-3 flex flex-col gap-1">
                    <span className="text-xs font-semibold">Check-in</span>
                    <input
                      type="date"
                      min={todayIso}
                      required
                      value={checkIn}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCheckIn(val);
                        if (val >= checkOut) {
                          const next = new Date(`${val}T12:00:00`);
                          next.setDate(next.getDate() + 1);
                          setCheckOut(next.toISOString().slice(0, 10));
                        }
                      }}
                      className="w-full rounded border px-3 py-2.5 ed-mono text-sm"
                      style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.text }}
                    />
                  </label>

                  <label className="lg:col-span-3 flex flex-col gap-1">
                    <span className="text-xs font-semibold">Check-out</span>
                    <input
                      type="date"
                      min={checkIn}
                      required
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full rounded border px-3 py-2.5 ed-mono text-sm"
                      style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.text }}
                    />
                  </label>

                  {/* Interactive Guests +/- Stepper */}
                  <div className="lg:col-span-2 flex flex-col gap-1">
                    <span className="text-xs font-semibold">Guests</span>
                    <div
                      className="flex items-center justify-between rounded border px-1.5 py-1"
                      style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border }}
                    >
                      <button
                        type="button"
                        aria-label="Decrease guests"
                        onClick={() => {
                          if (children > 0) setChildren(children - 1);
                          else if (adults > 1) setAdults(adults - 1);
                        }}
                        className="w-8 h-8 rounded border flex items-center justify-center text-base font-bold"
                        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
                      >
                        −
                      </button>
                      <span className="ed-mono text-sm tabular-nums px-1">
                        {totalGuests} {totalGuests === 1 ? "guest" : "guests"}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase guests"
                        onClick={() => {
                          if (adults < 6) setAdults(adults + 1);
                        }}
                        className="w-8 h-8 rounded border flex items-center justify-center text-base font-bold"
                        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <label className="lg:col-span-2 flex flex-col gap-1">
                    <span className="text-xs font-semibold">Promo code</span>
                    <input
                      placeholder="Optional"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      className="w-full rounded border px-3 py-2.5 ed-mono text-sm uppercase"
                      style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.text }}
                    />
                  </label>

                  <div className="lg:col-span-2">
                    <button
                      type="submit"
                      disabled={searching}
                      className="w-full rounded py-2.5 px-4 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                      style={{ backgroundColor: palette.primary }}
                    >
                      {searching ? "Checking..." : "Check dates"}
                    </button>
                  </div>
                </div>

                {avail?.promoMessage && (
                  <p
                    className="mt-3 text-xs font-semibold"
                    style={{ color: avail.promoValid ? palette.secondary : "#BA1A1A" }}
                  >
                    {avail.promoValid ? "✓ " : "⚠ "}
                    {avail.promoMessage}
                  </p>
                )}

                {avail?.packages && avail.packages.length > 0 && (
                  <div className="mt-4 pt-3 border-t flex flex-wrap items-center gap-2" style={{ borderColor: palette.border }}>
                    <span className="text-xs font-semibold" style={{ color: palette.textMuted }}>
                      Package / Board:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPackageCode("");
                        void runSearch(checkIn, checkOut, adults, children, promoCode, "");
                      }}
                      className="rounded-full border px-3 py-1 text-xs font-semibold"
                      style={{
                        borderColor: selectedPackageCode === "" ? palette.primary : palette.border,
                        backgroundColor: selectedPackageCode === "" ? palette.primary : palette.surfaceCard,
                        color: selectedPackageCode === "" ? "#FFFFFF" : palette.text,
                      }}
                    >
                      Room Only
                    </button>
                    {avail.packages.map((pkg) => (
                      <button
                        key={pkg.code}
                        type="button"
                        onClick={() => {
                          setSelectedPackageCode(pkg.code);
                          void runSearch(checkIn, checkOut, adults, children, promoCode, pkg.code);
                        }}
                        className="rounded-full border px-3 py-1 text-xs font-semibold"
                        style={{
                          borderColor: selectedPackageCode === pkg.code ? palette.primary : palette.border,
                          backgroundColor: selectedPackageCode === pkg.code ? palette.primary : palette.surfaceCard,
                          color: selectedPackageCode === pkg.code ? "#FFFFFF" : palette.text,
                        }}
                      >
                        {pkg.name}
                      </button>
                    ))}
                  </div>
                )}
              </form>

              {searchError && (
                <div className="mb-6 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {searchError}
                </div>
              )}

              {/* Main 8/4 Split Editorial Booking Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* LEFT 8 COLS: Suites, Gallery & Reviews */}
                <div className="lg:col-span-8 flex flex-col gap-10">
                  {/* Available Suites */}
                  <section id="suites" className="flex flex-col gap-4">
                    <div
                      className="flex items-baseline justify-between gap-4 border-b pb-2"
                      style={{ borderColor: palette.border }}
                    >
                      <h2 className="ed-display text-3xl sm:text-4xl">Available rooms &amp; suites</h2>
                      <span className="ed-mono text-xs tabular-nums" style={{ color: palette.textMuted }}>
                        {nightsCount} {nightsCount === 1 ? "night" : "nights"} · {dateLabel}
                      </span>
                    </div>

                    {searching && !avail ? (
                      <div
                        className="rounded-md border p-8 text-center text-sm"
                        style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.textMuted }}
                      >
                        Checking live inventory &amp; rates...
                      </div>
                    ) : !avail || avail.roomTypes.length === 0 ? (
                      <div
                        className="rounded-md border p-8 text-center text-sm"
                        style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.textMuted }}
                      >
                        No room categories are open for these dates. Try adjusting your check-in or check-out dates.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-4">
                        {avail.roomTypes.map((rt) => {
                          const soldOut = rt.availableCount <= 0;
                          const isSelected = selectedRoom?.id === rt.id && !soldOut;
                          const expanded = expandedRateId === rt.id;
                          return (
                            <article
                              key={rt.id}
                              className="rounded-md overflow-hidden grid grid-cols-1 md:grid-cols-12 transition-all"
                              style={{
                                backgroundColor: palette.surfaceCard,
                                border: isSelected ? `2px solid ${palette.primary}` : `1px solid ${palette.border}`,
                                opacity: soldOut ? 0.65 : 1,
                              }}
                            >
                              {rt.imageUrl && (
                                <div className="md:col-span-5 flex flex-col bg-black/5">
                                  <img
                                    src={resolveMediaUrl(rt.imageUrl)}
                                    alt={rt.name}
                                    className="w-full h-52 md:flex-1 object-cover"
                                  />
                                  {rt.photos && rt.photos.length > 1 && (
                                    <div className="grid grid-cols-4 gap-1 p-1.5 bg-white/80">
                                      {rt.photos.slice(0, 4).map((ph, idx) => (
                                        <img
                                          key={`${rt.id}-p-${idx}`}
                                          src={resolveMediaUrl(ph.url)}
                                          alt={ph.caption || rt.name}
                                          className="h-11 w-full object-cover rounded-sm"
                                        />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                              <div
                                className={`${rt.imageUrl ? "md:col-span-7" : "md:col-span-12"} p-5 sm:p-6 flex flex-col justify-between gap-4`}
                              >
                                <div className="flex flex-col gap-2">
                                  <header className="flex items-start justify-between gap-2">
                                    <div>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <h3 className="text-xl font-semibold leading-tight">{rt.name}</h3>
                                        {rt.category === "villa" && (
                                          <span
                                            className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                                            style={{ backgroundColor: palette.secondaryBg, color: palette.secondaryText }}
                                          >
                                            Private Villa
                                          </span>
                                        )}
                                        {rt.category === "dormitory_hall" && (
                                          <span
                                            className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                                            style={{ backgroundColor: palette.surfaceLow, color: palette.primary }}
                                          >
                                            Exclusive Dorm Hall
                                          </span>
                                        )}
                                        {rt.category === "dormitory_bed" && (
                                          <span
                                            className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                                            style={{ backgroundColor: palette.surfaceLow, color: palette.secondaryText }}
                                          >
                                            Dormitory Bed
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-xs sm:text-sm mt-0.5" style={{ color: palette.textMuted }}>
                                        {rt.sizeSqm} m²
                                        {rt.category === "villa" && (rt.bedroomCount ?? 1) > 1
                                          ? ` · ${rt.bedroomCount} Bedrooms`
                                          : ""}{" "}
                                        · {rt.bedConfig} · Up to {rt.maxAdults} adult
                                        {rt.maxAdults > 1 ? "s" : ""}
                                        {rt.maxChildren > 0 ? ` + ${rt.maxChildren} child` : ""}
                                      </p>
                                    </div>
                                    <span
                                      className="rounded-full px-2.5 py-0.5 text-xs font-bold shrink-0"
                                      style={
                                        soldOut
                                          ? { backgroundColor: "#FFDAD6", color: "#93000A" }
                                          : { backgroundColor: palette.secondaryBg, color: palette.secondaryText }
                                      }
                                    >
                                      {!rt.fitsParty
                                        ? `Max ${rt.maxAdults + rt.maxChildren} guests`
                                        : soldOut
                                        ? "Sold out"
                                        : `${rt.availableCount} left`}
                                    </span>
                                  </header>

                                  {rt.description && (
                                    <p className="text-sm leading-relaxed" style={{ color: palette.textMuted }}>
                                      {rt.description}
                                    </p>
                                  )}

                                  {rt.amenities.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                      {rt.amenities.slice(0, 6).map((a) => (
                                        <span
                                          key={a}
                                          className="rounded-full border px-2.5 py-0.5 text-[11px]"
                                          style={{ borderColor: palette.border, backgroundColor: palette.surface, color: palette.textMuted }}
                                        >
                                          {a}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => setExpandedRateId(expanded ? null : rt.id)}
                                    className="self-start text-xs font-semibold underline underline-offset-2 mt-1"
                                    style={{ color: palette.secondary }}
                                  >
                                    {expanded ? "Hide nightly breakdown" : "View nightly rates"}
                                  </button>

                                  {expanded && (
                                    <div
                                      className="rounded border p-3 space-y-1 text-xs"
                                      style={{ borderColor: palette.border, backgroundColor: palette.surfaceLow }}
                                    >
                                      {rt.quote.nightlyBreakdown.map((n) => (
                                        <div key={n.date} className="flex justify-between ed-mono">
                                          <span>
                                            {n.date} {n.appliedPlan ? `(${n.appliedPlan})` : ""}
                                          </span>
                                          <span>{formatMoney(currency, n.effectiveRate)}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <footer
                                  className="pt-4 border-t flex items-center justify-between gap-3"
                                  style={{ borderColor: palette.border }}
                                >
                                  <div>
                                    <span className="ed-mono text-lg font-semibold tabular-nums">
                                      {formatMoney(currency, rt.quote.averageNightlyRate)}
                                    </span>
                                    <span className="text-xs ml-1" style={{ color: palette.textMuted }}>
                                      / night
                                    </span>
                                    {rt.quote.discountAmount > 0 && (
                                      <div className="text-[11px] font-semibold" style={{ color: palette.secondary }}>
                                        Promo {rt.quote.promoApplied} applied
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    disabled={soldOut}
                                    onClick={() => handleSelectSuite(rt)}
                                    className="px-4 py-2 rounded text-sm font-bold transition-colors disabled:opacity-50"
                                    style={
                                      isSelected
                                        ? { backgroundColor: palette.primary, color: "#FFFFFF" }
                                        : {
                                            backgroundColor: palette.surfaceCard,
                                            color: palette.text,
                                            border: `1px solid ${palette.border}`,
                                          }
                                    }
                                  >
                                    {soldOut ? "Unavailable" : isSelected ? "Selected" : "Select room"}
                                  </button>
                                </footer>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Photo Gallery (Only shown when hotel uploaded real photos) */}
                  {gallery.length > 0 && (
                    <section id="gallery" className="flex flex-col gap-4">
                      <div
                        className="flex items-baseline justify-between border-b pb-2"
                        style={{ borderColor: palette.border }}
                      >
                        <h2 className="ed-display text-3xl sm:text-4xl">Property gallery</h2>
                        <span className="ed-mono text-xs" style={{ color: palette.textMuted }}>
                          {gallery.length} photos
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {gallery.map((ph, idx) => (
                          <button
                            key={ph.id}
                            type="button"
                            onClick={() => setLightboxIndex(idx)}
                            className="group relative rounded-md overflow-hidden border text-left"
                            style={{ borderColor: palette.border }}
                          >
                            <img
                              src={ph.url}
                              alt={ph.caption || hotel.name}
                              className="w-full h-36 sm:h-44 object-cover group-hover:scale-105 transition-transform duration-300"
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

                  {/* Featured Guest Reviews (Only shown when hotel added real reviews) */}
                  {reviews.length > 0 && (
                    <section id="reviews" className="flex flex-col gap-4">
                      <div
                        className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2"
                        style={{ borderColor: palette.border }}
                      >
                        <div className="flex items-baseline gap-3">
                          <h2 className="ed-display text-3xl sm:text-4xl">Guest reviews</h2>
                          {hotel.avgRating && (
                            <span className="ed-mono text-sm font-semibold" style={{ color: palette.primary }}>
                              ★ {hotel.avgRating.toFixed(1)} / 5.0
                            </span>
                          )}
                        </div>
                        {sanitizeExternalUrl(hotel.googleReviewUrl, "") && (
                          <a
                            href={sanitizeExternalUrl(hotel.googleReviewUrl, "")}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold underline underline-offset-2"
                            style={{ color: palette.secondary }}
                          >
                            Read on Google ↗
                          </a>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {reviews.map((rev) => (
                          <article
                            key={rev.id}
                            className="rounded-md border p-4 flex flex-col justify-between gap-3"
                            style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border }}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-amber-500 text-sm">{"★".repeat(rev.rating)}</span>
                                <span className="ed-mono" style={{ color: palette.textMuted }}>
                                  {rev.source}
                                </span>
                              </div>
                              <p className="text-sm leading-relaxed">&ldquo;{rev.quote}&rdquo;</p>
                            </div>
                            <div className="text-xs border-t pt-2" style={{ borderColor: palette.border, color: palette.textMuted }}>
                              <strong style={{ color: palette.text }}>{rev.guestName}</strong>
                              {rev.country ? ` · ${rev.country}` : ""}
                              {rev.date ? ` · ${rev.date}` : ""}
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}
                </div>

                {/* RIGHT 4 COLS: Sticky Live Reservation Summary & Instant Checkout */}
                <aside
                  id="reserve"
                  className="lg:col-span-4 lg:sticky lg:top-24 rounded-md border p-5 sm:p-6 flex flex-col gap-4"
                  style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border }}
                >
                  <header
                    className="flex items-baseline justify-between border-b pb-2.5"
                    style={{ borderColor: palette.border }}
                  >
                    <h2 className="ed-display text-3xl leading-none">Reservation summary</h2>
                    <span className="ed-mono text-xs" style={{ color: palette.secondary }}>
                      Instant
                    </span>
                  </header>

                  {!selectedRoom ? (
                    <p className="text-sm py-4" style={{ color: palette.textMuted }}>
                      Select an available room from the list to view your exact stay total and confirm instantly.
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-base font-bold">{selectedRoom.name}</span>
                          <span className="ed-mono text-xs tabular-nums" style={{ color: palette.textMuted }}>
                            {dateLabel}
                          </span>
                        </div>
                        <span className="text-xs" style={{ color: palette.textMuted }}>
                          {totalGuests} {totalGuests === 1 ? "guest" : "guests"} · {selectedRoom.quote.nights}{" "}
                          {selectedRoom.quote.nights === 1 ? "night" : "nights"}
                        </span>
                      </div>

                      <div
                        className="border-t border-b py-3.5 flex flex-col gap-2 text-sm"
                        style={{ borderColor: palette.border }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span style={{ color: palette.textMuted }}>
                            {formatMoney(currency, selectedRoom.quote.averageNightlyRate)} × {selectedRoom.quote.nights}{" "}
                            {selectedRoom.quote.nights === 1 ? "night" : "nights"}
                          </span>
                          <span className="ed-mono tabular-nums">
                            {formatMoney(currency, selectedRoom.quote.roomSubtotal)}
                          </span>
                        </div>
                        {selectedRoom.quote.discountAmount > 0 && (
                          <div className="flex items-center justify-between gap-2" style={{ color: palette.secondary }}>
                            <span>Promo ({selectedRoom.quote.promoApplied})</span>
                            <span className="ed-mono tabular-nums">
                              -{formatMoney(currency, selectedRoom.quote.discountAmount)}
                            </span>
                          </div>
                        )}
                        {selectedRoom.quote.serviceChargeAmount > 0 && (
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: palette.textMuted }}>Service charge</span>
                            <span className="ed-mono tabular-nums">
                              {formatMoney(currency, selectedRoom.quote.serviceChargeAmount)}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span style={{ color: palette.textMuted }}>Taxes ({selectedRoom.quote.taxMode})</span>
                          <span className="ed-mono tabular-nums">
                            {formatMoney(currency, selectedRoom.quote.taxAmount)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-baseline justify-between">
                        <span className="text-base font-bold">Total stay</span>
                        <span className="ed-mono text-xl font-bold tabular-nums" style={{ color: palette.primary }}>
                          {formatMoney(currency, selectedRoom.quote.totalAmount)}
                        </span>
                      </div>

                      {avail?.cancellationPolicy && (
                        <div
                          className="rounded border p-3 text-xs space-y-1.5"
                          style={{ backgroundColor: palette.surfaceLow, borderColor: palette.border }}
                        >
                          <div className="font-semibold" style={{ color: palette.primary }}>
                            Cancellation Policy · {avail.cancellationPolicy.name}
                          </div>
                          {avail.cancellationPolicy.description && (
                            <p style={{ color: palette.textMuted }}>{avail.cancellationPolicy.description}</p>
                          )}
                          <ul className="space-y-0.5 text-[11px]" style={{ color: palette.textMuted }}>
                            {avail.cancellationPolicy.tiers.map((t, idx) => (
                              <li key={idx}>• {t.label}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {bookingError && (
                        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                          {bookingError}
                        </div>
                      )}

                      <form onSubmit={handleConfirmBooking} className="flex flex-col gap-3 pt-1">
                        <label className="flex flex-col gap-1">
                          <span className="text-xs font-semibold">Guest full name *</span>
                          <input
                            type="text"
                            required
                            minLength={2}
                            placeholder="Full legal name"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            className="w-full rounded border px-3 py-2 text-sm"
                            style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.text }}
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-xs font-semibold">Confirmation email *</span>
                          <input
                            type="email"
                            required
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full rounded border px-3 py-2 text-sm"
                            style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.text }}
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-xs font-semibold">Phone / WhatsApp</span>
                          <input
                            placeholder="+94 77 123 4567"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full rounded border px-3 py-2 text-sm"
                            style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.text }}
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-xs font-semibold">Special requests (optional)</span>
                          <textarea
                            rows={2}
                            placeholder="Late arrival, airport transfer, bed preference..."
                            value={specialRequests}
                            onChange={(e) => setSpecialRequests(e.target.value)}
                            className="w-full rounded border px-3 py-2 text-sm"
                            style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border, color: palette.text }}
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={bookingBusy}
                          className="w-full rounded py-2.5 px-4 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 mt-1"
                          style={{ backgroundColor: palette.primary }}
                        >
                          {bookingBusy ? "Confirming..." : "Confirm reservation"}
                        </button>
                      </form>

                      <p className="text-xs" style={{ color: palette.textMuted }}>
                        Direct 0% commission booking · Instant confirmation · Pay at property.
                      </p>
                    </>
                  )}
                </aside>
              </div>
            </>
          )}
        </section>

        {/* Editorial Story, Amenities & Direct Contact Section (Only renders real property info) */}
        {(hotel.about || amenities.length > 0 || hotel.whatsappPhone || hotel.mapUrl || hotel.instagram) && (
          <section
            id="about"
            className="border-t py-12"
            style={{ borderColor: palette.border, backgroundColor: palette.surfaceLow }}
          >
            <div className="max-w-[1200px] mx-auto px-4 sm:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              {featurePhoto && (
                <div className="md:col-span-6">
                  <img
                    src={featurePhoto}
                    alt={hotel.name}
                    className="w-full h-72 sm:h-80 object-cover rounded-md border"
                    style={{ borderColor: palette.border }}
                  />
                </div>
              )}
              <div className={`${featurePhoto ? "md:col-span-6" : "md:col-span-12"} flex flex-col gap-4`}>
                <span className="ed-mono text-xs uppercase tracking-widest" style={{ color: palette.secondary }}>
                  {locationUpper || "OUR PROPERTY"}
                </span>
                <h2 className="ed-display text-3xl sm:text-4xl leading-tight">
                  About {hotel.name}
                </h2>
                {hotel.about && (
                  <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line" style={{ color: palette.textMuted }}>
                    {hotel.about}
                  </p>
                )}
                {amenities.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {amenities.map((am) => (
                      <span
                        key={am}
                        className="rounded-full border px-3 py-1 text-xs font-semibold"
                        style={{ borderColor: palette.border, backgroundColor: palette.surfaceCard, color: palette.text }}
                      >
                        ✓ {am}
                      </span>
                    ))}
                  </div>
                )}
                {(hotel.whatsappPhone || hotel.mapUrl || hotel.instagram) && (
                  <div className="flex flex-wrap gap-2.5 pt-2 border-t" style={{ borderColor: palette.border }}>
                    {hotel.whatsappPhone && (
                      <a
                        href={buildWhatsAppUrl(
                          hotel.whatsappPhone,
                          `Hello ${hotel.name}, I saw your website and would like to ask about a stay.`
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded px-4 py-2 text-xs font-bold text-white"
                        style={{ backgroundColor: palette.primary }}
                      >
                        Chat on WhatsApp ↗
                      </a>
                    )}
                    {sanitizeExternalUrl(hotel.mapUrl, "") && (
                      <a
                        href={sanitizeExternalUrl(hotel.mapUrl, "")}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border px-4 py-2 text-xs font-semibold"
                        style={{ borderColor: palette.border, backgroundColor: palette.surfaceCard }}
                      >
                        Directions ↗
                      </a>
                    )}
                    {sanitizeExternalUrl(hotel.instagram, "") && (
                      <a
                        href={sanitizeExternalUrl(hotel.instagram, "")}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border px-4 py-2 text-xs font-semibold"
                        style={{ borderColor: palette.border, backgroundColor: palette.surfaceCard }}
                      >
                        Instagram ↗
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Compact Editorial Footer */}
      <footer
        className="border-t py-8 print:hidden"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="ed-display text-2xl">{hotel.name}</span>
            <span className="text-xs sm:text-sm" style={{ color: palette.textMuted }}>
              {[locationLine, hotel.contactEmail].filter(Boolean).join(" · ")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 ed-mono text-xs" style={{ color: palette.textMuted }}>
            <span>Check-in {hotel.checkInTime}</span>
            <span>Check-out {hotel.checkOutTime}</span>
            <Link href="/" className="underline hover:opacity-80">
              Powered by VORWIK
            </Link>
          </div>
        </div>
      </footer>

      {/* Sticky Bottom Booking Dock (Desktop + Mobile) */}
      {selectedRoom && !receipt && hotel.bookingEnabled && (
        <div
          className="fixed bottom-0 inset-x-0 z-40 border-t print:hidden"
          style={{ backgroundColor: palette.surfaceCard, borderColor: palette.border }}
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold truncate">{selectedRoom.name}</div>
              <div className="ed-mono text-xs truncate" style={{ color: palette.textMuted }}>
                {dateLabel} · {selectedRoom.quote.nights} nt · {totalGuests} {totalGuests === 1 ? "guest" : "guests"}
              </div>
            </div>
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <div className="text-right">
                <span className="text-[11px] font-semibold block" style={{ color: palette.textMuted }}>
                  Total
                </span>
                <span className="ed-mono text-base sm:text-lg font-bold tabular-nums" style={{ color: palette.primary }}>
                  {formatMoney(currency, selectedRoom.quote.totalAmount)}
                </span>
              </div>
              <a
                href="#reserve"
                className="rounded px-4 sm:px-5 py-2.5 text-sm font-bold text-white hover:opacity-90"
                style={{ backgroundColor: palette.primary }}
              >
                <span className="hidden sm:inline">Review &amp; reserve</span>
                <span className="sm:hidden">Reserve</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Photo Lightbox */}
      {lightboxIndex !== null && gallery[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="max-w-4xl w-full space-y-3 text-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={gallery[lightboxIndex].url}
              alt={gallery[lightboxIndex].caption}
              className="w-full max-h-[78vh] object-contain rounded-md mx-auto"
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
    </div>
  );
}
