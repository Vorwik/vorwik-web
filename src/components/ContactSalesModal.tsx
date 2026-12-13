"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { API_BASE_URL } from "@/lib/api";
import { buildSalesWhatsappUrl, fetchSalesConfig, type SalesWhatsappConfig } from "@/lib/salesWhatsapp";

interface ContactSalesModalProps {
  open: boolean;
  onClose: () => void;
  defaultPackage?: string;
  defaultHotelName?: string;
  defaultEmail?: string;
  defaultFullName?: string;
  organizationId?: string;
  sourcePage?: string;
  lockedFeatureLabel?: string;
}

export function ContactSalesModal({
  open,
  onClose,
  defaultPackage = "pro",
  defaultHotelName = "",
  defaultEmail = "",
  defaultFullName = "",
  organizationId,
  sourcePage = "/pricing",
  lockedFeatureLabel,
}: ContactSalesModalProps) {
  const [fullName, setFullName] = useState(defaultFullName);
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState("");
  const [hotelName, setHotelName] = useState(defaultHotelName);
  const [country, setCountry] = useState("");
  const [roomsCount, setRoomsCount] = useState("20");
  const [requestedPackage, setRequestedPackage] = useState(defaultPackage);
  const [message, setMessage] = useState(
    lockedFeatureLabel ? `Interested in unlocking: ${lockedFeatureLabel}` : ""
  );
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [salesCfg, setSalesCfg] = useState<SalesWhatsappConfig>({
    whatsappNumber: "+94770000000",
    defaultPrompt:
      "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
  });

  useEffect(() => {
    if (!open) return;
    fetchSalesConfig().then(setSalesCfg);
  }, [open]);

  const whatsappHref = buildSalesWhatsappUrl(salesCfg, {
    packageName: requestedPackage.toUpperCase(),
    hotelName: hotelName || defaultHotelName,
    roomsCount,
    visitorName: fullName,
    notes: message,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          hotelName: hotelName.trim(),
          country: country.trim(),
          roomsCount: Math.max(1, Number(roomsCount) || 10),
          requestedPackage,
          message: message.trim(),
          organizationId: organizationId || null,
          sourcePage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || `Could not submit inquiry (${res.status})`);
      }
      setDoneMsg(
        data.message ||
          "Thank you! Our VORWIK hospitality team will contact you shortly to activate your custom plan."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit inquiry");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setDoneMsg(null);
        setError(null);
        onClose();
      }}
      title="Talk to VORWIK Sales & Billing"
      subtitle={
        lockedFeatureLabel
          ? `Unlock "${lockedFeatureLabel}" — speak directly with our team before activating billing.`
          : "Tell us about your hotel and we'll tailor & activate your package personally."
      }
    >
      {doneMsg ? (
        <div className="space-y-4 py-2">
          <div className="rounded-lg border border-success/40 bg-success-container/40 p-4 text-body-sm text-on-success-container">
            <strong>Request Received!</strong>
            <p className="mt-1">{doneMsg}</p>
          </div>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 rounded bg-[#066839] text-white px-4 py-2.5 font-label text-label-md hover:opacity-95"
          >
            Chat Now on WhatsApp ({salesCfg.whatsappNumber}) →
          </a>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setDoneMsg(null);
                onClose();
              }}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-lg border border-[#066839]/30 bg-[#e6f4ec] px-4 py-2.5 flex items-center justify-between gap-3 text-[#066839] hover:bg-[#d8ede1] transition-colors"
          >
            <div className="text-left">
              <div className="font-label text-label-md">Prefer instant chat? Talk to Sales on WhatsApp</div>
              <div className="text-[11px] opacity-80">Opens {salesCfg.whatsappNumber} with a ready-to-send prompt</div>
            </div>
            <span className="font-label text-label-sm shrink-0">Open WhatsApp →</span>
          </a>
          {error && (
            <div className="rounded border border-light-error/40 bg-light-error-container/50 px-3 py-2 text-body-sm text-light-on-error-container">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Your Name *</span>
              <input
                required
                minLength={2}
                placeholder="e.g., Dilshan Silva"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Work Email *</span>
              <input
                type="email"
                required
                placeholder="gm@yourhotel.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Phone / WhatsApp</span>
              <input
                placeholder="+94 77 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Hotel / Group Name</span>
              <input
                placeholder="e.g., Ceylon Heritage Villa"
                value={hotelName}
                onChange={(e) => setHotelName(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Country *</span>
              <input
                required
                list="vorwik-countries"
                placeholder="e.g., Sri Lanka"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
              <datalist id="vorwik-countries">
                {[
                  "Sri Lanka",
                  "India",
                  "Maldives",
                  "United Kingdom",
                  "United States",
                  "United Arab Emirates",
                  "Australia",
                  "Switzerland",
                  "Indonesia",
                  "Thailand",
                  "Singapore",
                  "Malaysia",
                  "Germany",
                  "France",
                  "Canada",
                ].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Total Rooms</span>
              <input
                type="number"
                min="1"
                value={roomsCount}
                onChange={(e) => setRoomsCount(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Interested Package</span>
              <select
                value={requestedPackage}
                onChange={(e) => setRequestedPackage(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="starter">Starter (up to 10 rooms)</option>
                <option value="pro">Pro (up to 50 rooms)</option>
                <option value="enterprise">Enterprise (Multi-Property)</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Notes / Requirements</span>
            <textarea
              rows={2}
              placeholder="Tell us about your rooms, OTAs (Booking.com / Airbnb), or onboarding timeline..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md hover:opacity-95 disabled:opacity-60"
            >
              {busy ? "Sending..." : "Request Sales Call →"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
