"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import { sanitizeExternalUrl } from "@/lib/html";

interface StaySummary {
  reservationCode: string;
  guestName: string;
  roomType: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  totalAmount: number;
  paidAmount: number;
  currencyCode: string;
  bookingStatus: string;
  propertySlug: string;
  propertyName: string;
  city: string;
  country: string;
  googleReviewUrl: string;
  mapUrl: string;
  returningPromoCode: string;
  rebookUrl: string;
}

export default function PublicStaySummaryPage() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || "").trim();

  const [stay, setStay] = useState<StaySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`${API_BASE_URL}/public/stay/${encodeURIComponent(token)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setStay(data))
      .catch(() => setStay(null))
      .finally(() => setLoading(false));
  }, [token]);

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

  return (
    <main className="min-h-screen bg-[#F5F7F5] py-8 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        {loading ? (
          <div className="rounded-xl bg-white border border-black/10 p-8 text-center text-sm text-gray-600">
            Loading your digital stay summary...
          </div>
        ) : !stay ? (
          <div className="rounded-xl bg-white border border-red-200 p-8 text-center text-sm text-gray-700">
            Stay summary link not found.
          </div>
        ) : (
          <>
            <header className="rounded-xl bg-gradient-to-r from-[#0F5132] to-[#1B7D4F] text-white p-6 space-y-2 shadow-sm">
              <span className="inline-block rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold uppercase">
                Digital Stay Receipt
              </span>
              <h1 className="text-2xl font-bold">Thank you, {stay.guestName}!</h1>
              <p className="text-sm text-white/85">
                We loved hosting you at <strong>{stay.propertyName}</strong>
                {stay.city ? ` (${stay.city})` : ""}.
              </p>
            </header>

            <section className="rounded-xl bg-white border border-black/10 p-6 space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-sm border-b border-gray-100 pb-2">
                <span className="text-gray-500">Reservation</span>
                <strong className="font-mono text-gray-900">{stay.reservationCode}</strong>
              </div>
              <div className="flex items-center justify-between text-sm border-b border-gray-100 pb-2">
                <span className="text-gray-500">Room</span>
                <strong className="text-gray-900">
                  {stay.roomType} ({stay.roomNumber})
                </strong>
              </div>
              <div className="flex items-center justify-between text-sm border-b border-gray-100 pb-2">
                <span className="text-gray-500">Stay Dates</span>
                <strong className="text-gray-900">
                  {stay.checkInDate} → {stay.checkOutDate} ({stay.nights} nt)
                </strong>
              </div>
              <div className="flex items-center justify-between text-base pt-1">
                <span className="font-semibold text-gray-700">Total Stay</span>
                <strong className="font-mono text-[#066839]">
                  {stay.currencyCode} {stay.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </section>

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
