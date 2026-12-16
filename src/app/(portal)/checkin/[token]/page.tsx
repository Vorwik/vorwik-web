"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import { sanitizeExternalUrl } from "@/lib/html";

interface PreCheckinInfo {
  reservationCode: string;
  guestName: string;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestsLabel: string;
  bookingStatus: string;
  preCheckinCompleted: boolean;
  guestEta: string;
  specialRequests: string;
  propertyName: string;
  city: string;
  country: string;
  checkInTime: string;
  checkOutTime: string;
  mapUrl: string;
}

export default function PublicPreCheckinPage() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || "").trim();

  const [info, setInfo] = useState<PreCheckinInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [idType, setIdType] = useState("Passport");
  const [idNumber, setIdNumber] = useState("");
  const [nationality, setNationality] = useState("");
  const [address, setAddress] = useState("");
  const [eta, setEta] = useState("15:00");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [signature, setSignature] = useState("");
  const [consent, setConsent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch(`${API_BASE_URL}/public/checkin/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || "Check-in link is invalid or expired.");
        }
        return res.json() as Promise<PreCheckinInfo>;
      })
      .then((data) => {
        setInfo(data);
        setEta(data.guestEta || data.checkInTime || "15:00");
        setSpecialRequests(data.specialRequests || "");
        setSignature(data.guestName || "");
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Unable to load check-in form"))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setSubmitError("Please confirm the guest registration declaration.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/checkin/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestIdType: idType,
          guestIdNumber: idNumber.trim(),
          guestNationality: nationality.trim(),
          guestAddress: address.trim(),
          guestEta: eta.trim(),
          vehiclePlate: vehiclePlate.trim().toUpperCase(),
          specialRequests: specialRequests.trim(),
          guestSignature: signature.trim(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.detail || "Could not complete pre-arrival check-in.");
      }
      setDoneMsg(body.message || "Pre-arrival check-in completed!");
      setInfo((prev) => (prev ? { ...prev, preCheckinCompleted: true } : prev));
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F5F7F5] py-8 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        {loading ? (
          <div className="rounded-xl bg-white border border-black/10 p-8 text-center text-sm text-gray-600">
            Loading secure pre-arrival check-in...
          </div>
        ) : loadError || !info ? (
          <div className="rounded-xl bg-white border border-red-200 p-8 text-center space-y-2">
            <h1 className="text-lg font-bold text-gray-900">Check-In Link Unavailable</h1>
            <p className="text-sm text-red-700">{loadError || "Invalid link."}</p>
          </div>
        ) : (
          <>
            <header className="rounded-xl bg-gradient-to-r from-[#0F5132] to-[#1B7D4F] text-white p-6 shadow-sm space-y-2">
              <span className="inline-block rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Express Pre-Arrival Check-In
              </span>
              <h1 className="text-2xl font-bold">{info.propertyName}</h1>
              <p className="text-sm text-white/85">
                {info.city}
                {info.country ? `, ${info.country}` : ""} · Ref: <strong className="font-mono">{info.reservationCode}</strong>
              </p>
              <div className="pt-2 grid grid-cols-2 gap-2 text-xs bg-black/15 rounded-lg p-3">
                <div>
                  <span className="text-white/70 block">Guest</span>
                  <strong>{info.guestName}</strong>
                </div>
                <div>
                  <span className="text-white/70 block">Room Type</span>
                  <strong>{info.roomType}</strong>
                </div>
                <div>
                  <span className="text-white/70 block">Check-In</span>
                  <strong>{info.checkInDate} ({info.checkInTime})</strong>
                </div>
                <div>
                  <span className="text-white/70 block">Check-Out</span>
                  <strong>{info.checkOutDate} ({info.checkOutTime})</strong>
                </div>
              </div>
              {sanitizeExternalUrl(info.mapUrl, "") && (
                <a
                  href={sanitizeExternalUrl(info.mapUrl, "")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block pt-1 text-xs underline text-white/95"
                >
                  Open Hotel Directions in Google Maps ↗
                </a>
              )}
            </header>

            {info.preCheckinCompleted || doneMsg ? (
              <section className="rounded-xl bg-white border border-emerald-200 p-6 space-y-3 text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl font-bold">
                  ✓
                </div>
                <h2 className="text-xl font-bold text-gray-900">You&apos;re All Checked In!</h2>
                <p className="text-sm text-gray-600">
                  {doneMsg ||
                    "Your legal registration details and arrival time are already synced with Reception. Show your ID briefly at arrival for a 5-second key handover."}
                </p>
                <p className="text-xs font-mono text-gray-500">
                  Confirmation: {info.reservationCode} · ETA: {info.guestEta || eta}
                </p>
              </section>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="rounded-xl bg-white border border-black/10 p-6 shadow-sm space-y-4"
              >
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Guest Registration Details</h2>
                  <p className="text-xs text-gray-500">
                    Encrypted submission — saves reception queues and complies with local hotel registration laws.
                  </p>
                </div>

                {submitError && (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                    {submitError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                    <span>ID Document Type *</span>
                    <select
                      value={idType}
                      onChange={(e) => setIdType(e.target.value)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    >
                      <option value="Passport">Passport</option>
                      <option value="National ID">National ID (NIC)</option>
                      <option value="Driving License">Driving License</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                    <span>Passport / NIC Number *</span>
                    <input
                      required
                      minLength={3}
                      placeholder="e.g. N1234567"
                      value={idNumber}
                      onChange={(e) => setIdNumber(e.target.value)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                    <span>Nationality *</span>
                    <input
                      required
                      minLength={2}
                      placeholder="e.g. Sri Lankan, British, German"
                      value={nationality}
                      onChange={(e) => setNationality(e.target.value)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                    <span>Estimated Arrival Time (ETA)</span>
                    <input
                      type="time"
                      value={eta}
                      onChange={(e) => setEta(e.target.value)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                  <span>Home Address (Optional)</span>
                  <input
                    placeholder="City / Street address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                  <span>Vehicle Plate (Optional, for parking)</span>
                  <input
                    placeholder="e.g. WP CAB-1234"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                  <span>Special Requests (Pillow preference, airport pickup, etc.)</span>
                  <textarea
                    rows={2}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                  <span>Digital Signature (Type your full legal name) *</span>
                  <input
                    required
                    minLength={2}
                    value={signature}
                    onChange={(e) => setSignature(e.target.value)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-base italic font-serif text-gray-900"
                  />
                </label>

                <label className="flex items-start gap-2 text-xs text-gray-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 rounded border-gray-300 text-[#066839]"
                  />
                  <span>
                    I confirm the above registration information is accurate and agree to {info.propertyName}&apos;s stay policies.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#066839] text-white py-3 text-sm font-semibold hover:bg-[#0F5132] disabled:opacity-50"
                >
                  {submitting ? "Saving Registration..." : "Complete Express Check-In"}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  );
}
