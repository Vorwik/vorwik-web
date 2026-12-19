"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { ChannelManagerPanel } from "@/components/ChannelManagerPanel";
import { HotelWebsiteBuilder } from "@/components/HotelWebsiteBuilder";
import { MigrationAutomationPanel } from "@/components/MigrationAutomationPanel";
import {
  dispatchUpgradeBanner,
  EmeraldUpgradeAdBanner,
  PlanTierBadge,
} from "@/components/PlanUpgradeBanner";
import { apiFetch } from "@/lib/api";

export default function SettingsPage() {
  const { selectedProperty, openSalesModal } = useAppContext();
  const { status: syncStatus, activeProperty, reloadProperties, hasFeature, entitlements } = useBackend();
  const canHotelWebsite = hasFeature("hotel_website");
  const canDirectBooking = hasFeature("direct_booking");

  const [hotelName, setHotelName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [legalName, setLegalName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [address, setAddress] = useState("");
  const [checkInTime, setCheckInTime] = useState("15:00");
  const [checkOutTime, setCheckOutTime] = useState("11:00");
  const [earlyCheckinFeeType, setEarlyCheckinFeeType] = useState("percent_nightly");
  const [earlyCheckinFeeValue, setEarlyCheckinFeeValue] = useState("50");
  const [lateCheckoutFeeType, setLateCheckoutFeeType] = useState("percent_nightly");
  const [lateCheckoutFeeValue, setLateCheckoutFeeValue] = useState("50");
  const [lateCheckoutCutoffTime, setLateCheckoutCutoffTime] = useState("14:00");
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [taxMode, setTaxMode] = useState("exclusive");
  const [taxRatePct, setTaxRatePct] = useState("10.0");
  const [serviceChargePct, setServiceChargePct] = useState("0.0");
  const [cityTax, setCityTax] = useState("0.00");
  const [autoAssignHk, setAutoAssignHk] = useState(true);
  const [channelSync, setChannelSync] = useState(true);
  const [bookingEnabled, setBookingEnabled] = useState(true);
  const [otaCommissionPct, setOtaCommissionPct] = useState("18");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [googleReviewUrl, setGoogleReviewUrl] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [returningPromoCode, setReturningPromoCode] = useState("");

  const [activeTab, setActiveTab] = useState<"general" | "website">("general");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeProperty) return;
    setHotelName(activeProperty.name || "");
    setCity(activeProperty.city || "");
    setCountry(activeProperty.country || "");
    setLegalName(activeProperty.legalName || activeProperty.name || "");
    setTaxId(activeProperty.taxId || "");
    setAddress(activeProperty.address || "");
    setCheckInTime(activeProperty.checkInTime || "15:00");
    setCheckOutTime(activeProperty.checkOutTime || "11:00");
    setEarlyCheckinFeeType(activeProperty.earlyCheckinFeeType || "percent_nightly");
    setEarlyCheckinFeeValue(String(activeProperty.earlyCheckinFeeValue ?? 50));
    setLateCheckoutFeeType(activeProperty.lateCheckoutFeeType || "percent_nightly");
    setLateCheckoutFeeValue(String(activeProperty.lateCheckoutFeeValue ?? 50));
    setLateCheckoutCutoffTime(activeProperty.lateCheckoutCutoffTime || "14:00");
    setCurrencyCode(activeProperty.currencyCode || "USD");
    setTaxMode(activeProperty.taxMode || "exclusive");
    setTaxRatePct(String(activeProperty.taxRatePct ?? 0));
    setServiceChargePct(String(activeProperty.serviceChargePct ?? 0));
    setCityTax(activeProperty.cityTax || "0.00");
    setAutoAssignHk(Boolean(activeProperty.autoAssignHk));
    setChannelSync(Boolean(activeProperty.channelSync));
    setBookingEnabled(activeProperty.bookingEnabled !== false);
    setOtaCommissionPct(String(activeProperty.otaCommissionPct ?? 18));
    setOwnerPhone(activeProperty.ownerPhone || "");
    setGoogleReviewUrl(activeProperty.googleReviewUrl || "");
    setMapUrl(activeProperty.mapUrl || "");
    setReturningPromoCode(activeProperty.returningPromoCode || "");
  }, [activeProperty]);

  const slug = activeProperty?.slug || activeProperty?.id || selectedProperty.id;
  const bookingUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/book/${slug}`
      : `https://vorwik.com/book/${slug}`;

  const handleCopyBookingLink = async () => {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (syncStatus !== "live" || !slug) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/properties/${slug}/settings`, {
        method: "PUT",
        body: JSON.stringify({
          name: hotelName.trim() || undefined,
          city: city.trim() || undefined,
          country: country.trim(),
          legalName: legalName.trim(),
          taxId: taxId.trim(),
          address: address.trim(),
          checkInTime,
          checkOutTime,
          earlyCheckinFeeType,
          earlyCheckinFeeValue: Math.max(0, Number(earlyCheckinFeeValue) || 0),
          lateCheckoutFeeType,
          lateCheckoutFeeValue: Math.max(0, Number(lateCheckoutFeeValue) || 0),
          lateCheckoutCutoffTime: lateCheckoutCutoffTime || "14:00",
          currency: currencyCode,
          currencyCode,
          taxMode,
          vatRate: taxRatePct,
          taxRatePct: Number(taxRatePct) || 0,
          serviceChargePct: Number(serviceChargePct) || 0,
          cityTax,
          channelSync,
          autoAssignHk,
          bookingEnabled,
          otaCommissionPct: Math.min(45, Math.max(0, Number(otaCommissionPct) || 18)),
          ownerPhone: ownerPhone.trim(),
          googleReviewUrl: googleReviewUrl.trim(),
          mapUrl: mapUrl.trim(),
          returningPromoCode: returningPromoCode.trim().toUpperCase(),
        }),
      });
      await reloadProperties();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Property, Tax &amp; Direct Booking Settings
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage legal tax invoice details, public direct booking storefront, and automation policies for{" "}
            {selectedProperty.name}
          </p>
        </div>
        {activeTab === "general" && (
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {saved ? "check" : "save"}
            </span>
            <span>{saving ? "Saving..." : saved ? "Settings Saved" : "Save Configuration"}</span>
          </button>
        )}
      </div>

      {/* Settings Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("general")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            activeTab === "general"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Property, Tax &amp; OTA Channels
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("website")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded font-label text-label-md ${
            activeTab === "website"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          <span>Hotel Website, Photos &amp; Reviews</span>
          {!canHotelWebsite && <PlanTierBadge tier="pro" />}
        </button>
      </div>

      {activeTab === "website" ? (
        canHotelWebsite ? (
          <HotelWebsiteBuilder />
        ) : (
          <EmeraldUpgradeAdBanner
            tier="pro"
            featureName="Boutique Hotel Website, Photo Gallery & Reviews"
            propertyName={selectedProperty.name}
            currentPlan={entitlements?.packageName ?? "Starter"}
            description={`Publish a full editorial website for ${selectedProperty.name} with custom themes, hero & room photography, verified guest reviews, and a built-in 0% commission booking engine.`}
            compact
            onRequestUpgrade={() => openSalesModal("Personal Boutique Hotel Website, Photo Gallery & Reviews")}
          />
        )
      ) : (
        <>

      {error && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {/* Public Direct Booking Engine Banner */}
      <section className="rounded-lg border border-light-primary/40 bg-light-primary-container/25 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-light-primary text-light-on-primary px-2.5 py-0.5 font-label text-[11px]">
              0% OTA Commission
            </span>
            {!canDirectBooking ? (
              <PlanTierBadge tier="pro" />
            ) : (
              <span
                className={`rounded-full px-2.5 py-0.5 font-label text-[11px] ${
                  bookingEnabled
                    ? "bg-success-container text-on-success-container"
                    : "bg-warning-container text-on-warning-container"
                }`}
              >
                {bookingEnabled ? "Live & Accepting Bookings" : "Paused"}
              </span>
            )}
          </div>
          <h2 className="font-headline text-title-md text-light-on-surface">
            Public Direct Booking Engine Link
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {canDirectBooking
              ? "Share this link on your hotel website, Instagram bio, WhatsApp, or Google Business Profile. Bookings appear instantly on your Tape Chart & Front Desk."
              : "Accept commission-free direct bookings directly into your Tape Chart & Front Desk. Upgrade your plan to activate your live booking storefront."}
          </p>
          {canDirectBooking && (
            <div className="pt-1 font-mono text-mono-sm text-light-primary break-all">{bookingUrl}</div>
          )}
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {canDirectBooking ? (
            <>
              <button
                type="button"
                onClick={handleCopyBookingLink}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-sm hover:bg-light-surface-container-low"
              >
                {copied ? "Copied Link ✓" : "Copy Booking Link"}
              </button>
              <Link
                href={`/book/${slug}`}
                target="_blank"
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm hover:opacity-95"
              >
                Open Live Storefront ↗
              </Link>
            </>
          ) : (
            <button
              type="button"
              onClick={() =>
                dispatchUpgradeBanner({
                  featureLabel: "0% Commission Direct Booking Website",
                  tier: "pro",
                  description:
                    "Accept commission-free direct bookings directly into your Tape Chart & Front Desk.",
                })
              }
              className="rounded bg-[#0D3B2E] text-white px-4 py-2 font-label text-label-sm hover:opacity-95"
            >
              Get Pro to Enable →
            </button>
          )}
        </div>
      </section>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
        {/* Legal Profile & Tax Settings */}
        <section className="lg:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="border-b border-light-outline-variant pb-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Legal Business Profile &amp; Tax Policies
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Printed on every Legal Tax Invoice PDF and used by the live pricing engine
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-label text-label-sm text-light-on-surface-variant">Hotel Display Name</span>
              <input
                value={hotelName}
                onChange={(e) => setHotelName(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">City</span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Country</span>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Legal Business Name</span>
              <input
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">VAT / GST / Tax ID</span>
              <input
                placeholder="e.g. VAT-123456789"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-label text-label-sm text-light-on-surface-variant">Property Street Address</span>
              <input
                placeholder="e.g. 42 Galle Face Center Rd, Colombo"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Standard Check-In</span>
              <input
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Standard Check-Out</span>
              <input
                type="time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-gutter-md pt-2 border-t border-light-outline-variant">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Early Check-In Rule</span>
              <select
                value={earlyCheckinFeeType}
                onChange={(e) => setEarlyCheckinFeeType(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-2.5 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option value="percent_nightly">% of Nightly Rate</option>
                <option value="flat">Flat Fee ({currencyCode})</option>
                <option value="none">Complimentary</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Early C/I Fee Value</span>
              <input
                type="number"
                step="1"
                min="0"
                disabled={earlyCheckinFeeType === "none"}
                value={earlyCheckinFeeValue}
                onChange={(e) => setEarlyCheckinFeeValue(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Late Check-Out Rule</span>
              <select
                value={lateCheckoutFeeType}
                onChange={(e) => setLateCheckoutFeeType(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-2.5 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option value="percent_nightly">% of Nightly Rate</option>
                <option value="flat">Flat Fee ({currencyCode})</option>
                <option value="none">Complimentary</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Late C/O Fee Value</span>
              <input
                type="number"
                step="1"
                min="0"
                disabled={lateCheckoutFeeType === "none"}
                value={lateCheckoutFeeValue}
                onChange={(e) => setLateCheckoutFeeValue(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Full-Night Cutoff</span>
              <input
                type="time"
                value={lateCheckoutCutoffTime}
                onChange={(e) => setLateCheckoutCutoffTime(e.target.value)}
                title="Departures past this cutoff trigger 1 full night fee"
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-gutter-md pt-2 border-t border-light-outline-variant">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Currency</span>
              <select
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              >
                {["USD", "EUR", "GBP", "CHF", "LKR", "INR", "AED", "AUD", "CAD", "SGD", "THB", "JPY"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Tax Mode</span>
              <select
                value={taxMode}
                onChange={(e) => setTaxMode(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option value="exclusive">Tax Exclusive (+%)</option>
                <option value="inclusive">Tax Inclusive</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Tax Rate (%)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="50"
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Service Chg (%)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="30"
                value={serviceChargePct}
                onChange={(e) => setServiceChargePct(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-light-outline-variant">
            <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-label text-label-sm text-light-on-surface">
                  Average OTA Commission Rate (%)
                </span>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Used to calculate your live Direct Booking OTA Savings counter on Overview (Booking.com / Agoda avg: 15–20%).
                </p>
              </div>
              <input
                type="number"
                step="0.5"
                min="0"
                max="45"
                value={otaCommissionPct}
                onChange={(e) => setOtaCommissionPct(e.target.value)}
                className="w-28 shrink-0 rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-light-outline-variant space-y-3">
            <div>
              <h3 className="font-label text-label-md text-light-on-surface">
                Guest WhatsApp, Google Reviews &amp; Directions
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Powers 1-tap Owner Daily Briefs, Google Review Booster, and WhatsApp confirmations (zero API approvals required)
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">Owner WhatsApp Number</span>
                <input
                  placeholder="e.g. +94771234567"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">Returning Guest Promo Code</span>
                <input
                  placeholder="e.g. WELCOMEBACK10"
                  value={returningPromoCode}
                  onChange={(e) => setReturningPromoCode(e.target.value.toUpperCase())}
                  className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-label text-label-sm text-light-on-surface-variant">Google Review Link</span>
                <input
                  type="url"
                  placeholder="https://g.page/r/.../review"
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                  className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-label text-label-sm text-light-on-surface-variant">Google Maps Directions Link</span>
                <input
                  type="url"
                  placeholder="https://maps.google.com/?q=..."
                  value={mapUrl}
                  onChange={(e) => setMapUrl(e.target.value)}
                  className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Controls & Platform Stack */}
        <section className="lg:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="border-b border-light-outline-variant pb-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Channels, Emails &amp; Automation
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Direct booking toggle, Resend emails, and serverless stack
            </p>
          </header>

          <div className="divide-y divide-light-outline-variant">
            <label className="py-3 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-label text-label-md text-light-on-surface">
                  Enable Direct Booking Engine
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Allow guests to book live at /book/{slug}
                </p>
              </div>
              <input
                type="checkbox"
                checked={bookingEnabled}
                onChange={(e) => setBookingEnabled(e.target.checked)}
                className="rounded border-light-outline text-light-primary focus:ring-accent"
              />
            </label>

            <label className="py-3 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-label text-label-md text-light-on-surface">
                  Auto-Queue Turnover on Check-Out
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Flag room Dirty &amp; create Housekeeping task automatically
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoAssignHk}
                onChange={(e) => setAutoAssignHk(e.target.checked)}
                className="rounded border-light-outline text-light-primary focus:ring-accent"
              />
            </label>

            <label className="py-3 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-label text-label-md text-light-on-surface">
                  OTA Calendar Sync Ready
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Two-way iCal sync (Booking.com / Airbnb / Vrbo)
                </p>
              </div>
              <input
                type="checkbox"
                checked={channelSync}
                onChange={(e) => setChannelSync(e.target.checked)}
                className="rounded border-light-outline text-light-primary focus:ring-accent"
              />
            </label>

            <div className="py-3 flex items-center justify-between gap-gutter-sm">
              <div className="min-w-0">
                <p className="font-label text-label-md text-light-on-surface">
                  Transactional Emails (Resend)
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Booking confirmations, PDF Tax Invoices &amp; Staff invites
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-light-primary-container text-light-on-primary-container px-2.5 py-0.5 font-label text-label-sm">
                Integrated
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-gutter-sm">
              <div className="min-w-0">
                <p className="font-label text-label-md text-light-on-surface">
                  VORWIK Cloud Sync
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Real-time encrypted property synchronization
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                  syncStatus === "live"
                    ? "bg-success-container text-on-success-container"
                    : "bg-warning-container text-on-warning-container"
                }`}
              >
                {syncStatus === "live" ? "Connected" : "Signed Out"}
              </span>
            </div>
          </div>
        </section>
      </form>

      {/* Phase 5: Free Two-Way OTA iCal Channel Manager */}
      <ChannelManagerPanel />

      {/* Phase 12D: CSV Migration Importer, Automations & Governed MCP Server */}
      <MigrationAutomationPanel />
        </>
      )}
    </div>
  );
}
