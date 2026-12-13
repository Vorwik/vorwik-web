"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";
import { VorwikLogo } from "@/components/VorwikLogo";
import { apiFetch } from "@/lib/api";

interface RoomTypeItem {
  id: string;
  code: string;
  name: string;
  baseRate: number;
  maxAdults: number;
  maxChildren: number;
  bedConfig: string;
  sizeSqm: number;
  roomCount: number;
}

const CURRENCIES = [
  { code: "USD", label: "USD ($) — US Dollar" },
  { code: "EUR", label: "EUR (€) — Euro" },
  { code: "GBP", label: "GBP (£) — British Pound" },
  { code: "LKR", label: "LKR (Rs) — Sri Lankan Rupee" },
  { code: "INR", label: "INR (₹) — Indian Rupee" },
  { code: "CHF", label: "CHF (Fr) — Swiss Franc" },
  { code: "AED", label: "AED (د.إ) — UAE Dirham" },
  { code: "AUD", label: "AUD (A$) — Australian Dollar" },
  { code: "CAD", label: "CAD (C$) — Canadian Dollar" },
  { code: "SGD", label: "SGD (S$) — Singapore Dollar" },
];

export default function OnboardingWizardPage() {
  const router = useRouter();
  const { status, user, activeProperty, entitlements, reloadProperties, setupHotel } = useBackend();

  // Pre-hotel workspace creation state (Step 0 when user has verified personal account but 0 properties)
  const [newHotelName, setNewHotelName] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newCountry, setNewCountry] = useState("");
  const [newCurrency, setNewCurrency] = useState("USD");
  const [newTaxMode, setNewTaxMode] = useState<"exclusive" | "inclusive">("exclusive");
  const [newTaxPct, setNewTaxPct] = useState("10.00");
  const [newSvcPct, setNewSvcPct] = useState("0.00");

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Step 1: Legal & Tax Profile
  const [legalName, setLegalName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [address, setAddress] = useState("");
  const [checkInTime, setCheckInTime] = useState("15:00");
  const [checkOutTime, setCheckOutTime] = useState("11:00");

  // Step 2: Room Types
  const [roomTypes, setRoomTypes] = useState<RoomTypeItem[]>([]);
  const [rtCode, setRtCode] = useState("STD_Q");
  const [rtName, setRtName] = useState("Standard Queen");
  const [rtRate, setRtRate] = useState("120");
  const [rtBed, setRtBed] = useState("Queen Bed");
  const [rtAdults, setRtAdults] = useState("2");
  const [rtSize, setRtSize] = useState("26");

  // Step 3: Bulk Room Generator
  const [bulkTypeId, setBulkTypeId] = useState("");
  const [bulkFloor, setBulkFloor] = useState("1");
  const [bulkStart, setBulkStart] = useState("101");
  const [bulkCount, setBulkCount] = useState("8");
  const [bulkPrefix, setBulkPrefix] = useState("RM ");
  const [generatedTotal, setGeneratedTotal] = useState(0);

  // Step 4: Optional Staff Invite
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffRole, setStaffRole] = useState("Receptionist");
  const [inviteLinks, setInviteLinks] = useState<{ name: string; role: string; url: string }[]>([]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?next=/onboarding");
    }
  }, [status, router]);

  useEffect(() => {
    if (!activeProperty) return;
    setLegalName(activeProperty.legalName || activeProperty.name);
    setTaxId(activeProperty.taxId || "");
    setAddress(activeProperty.address || "");
    setCheckInTime(activeProperty.checkInTime || "15:00");
    setCheckOutTime(activeProperty.checkOutTime || "11:00");
    setGeneratedTotal(activeProperty.roomsCount || 0);

    apiFetch<RoomTypeItem[]>("/room-types", { propertyId: activeProperty.uuid })
      .then((list) => {
        setRoomTypes(list);
        if (list[0]) setBulkTypeId((prev) => prev || list[0].id);
      })
      .catch(() => {});
  }, [activeProperty]);

  if (status === "connecting" || !user) {
    return (
      <div className="min-h-screen bg-light-surface flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
        Loading hotel onboarding workspace...
      </div>
    );
  }

  const handleCreateHotelWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await setupHotel({
        hotel_name: newHotelName.trim(),
        city: newCity.trim(),
        country: newCountry.trim(),
        currency_code: newCurrency,
        tax_mode: newTaxMode,
        tax_rate_pct: Number(newTaxPct) || 0,
        service_charge_pct: Number(newSvcPct) || 0,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create hotel workspace");
    } finally {
      setBusy(false);
    }
  };

  if (!activeProperty) {
    return (
      <div className="min-h-screen bg-light-surface py-10 px-4 flex items-center justify-center">
        <div className="w-full max-w-xl rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 sm:p-9 shadow-sm space-y-6">
          <div className="flex items-start gap-3">
            <VorwikLogo size={38} className="mt-0.5" />
            <div>
              <p className="font-mono text-mono-sm uppercase tracking-wider text-light-primary">
                Step 3 · Hotel Workspace Setup
              </p>
              <h1 className="font-headline text-headline-sm text-light-on-surface mt-0.5">
                Welcome, {user.full_name} — Set up your hotel
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Your personal email is verified. Enter your hotel details below to activate your isolated tenant and 14-day Pro trial.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateHotelWorkspace} className="space-y-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Hotel / Property Name</span>
              <input
                required
                minLength={2}
                placeholder="e.g. Grand Palm Resort"
                value={newHotelName}
                onChange={(e) => setNewHotelName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 text-body-md"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">City</span>
                <input
                  required
                  minLength={2}
                  placeholder="e.g. Colombo"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Country</span>
                <input
                  required
                  placeholder="e.g. Sri Lanka"
                  value={newCountry}
                  onChange={(e) => setNewCountry(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 text-body-md"
                />
              </label>
            </div>

            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Base Currency</span>
                  <select
                    value={newCurrency}
                    onChange={(e) => setNewCurrency(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-3 py-2 text-body-sm"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Tax Pricing Model</span>
                  <select
                    value={newTaxMode}
                    onChange={(e) => setNewTaxMode(e.target.value as "exclusive" | "inclusive")}
                    className="rounded border border-light-outline-variant bg-white px-3 py-2 text-body-sm"
                  >
                    <option value="exclusive">Tax Exclusive</option>
                    <option value="inclusive">Tax Inclusive</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-body-sm text-light-on-surface-variant">VAT / GST (%)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="50"
                    value={newTaxPct}
                    onChange={(e) => setNewTaxPct(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Service Charge (%)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="30"
                    value={newSvcPct}
                    onChange={(e) => setNewSvcPct(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
              </div>
            </div>

            {error && (
              <div className="rounded-md border border-light-error/30 bg-light-error-container/60 px-3 py-2.5 text-body-sm text-light-on-error-container">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded bg-light-primary text-light-on-primary py-3 font-label text-label-md hover:opacity-95 disabled:opacity-60"
            >
              {busy ? "Creating Hotel Workspace..." : "Create Hotel & Continue to Room Setup →"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const currency = activeProperty.currencyCode || "USD";
  const trialEndsDate = entitlements?.trialEndsAt
    ? new Date(entitlements.trialEndsAt)
    : new Date(Date.now() + 14 * 86400_000);
  const trialDaysRemaining =
    typeof entitlements?.trialDaysLeft === "number"
      ? entitlements.trialDaysLeft
      : Math.max(0, Math.ceil((trialEndsDate.getTime() - Date.now()) / 86400_000));
  const trialEndLabel = trialEndsDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch(`/properties/${activeProperty.slug}/settings`, {
        method: "PUT",
        body: JSON.stringify({
          legalName,
          taxId,
          address,
          checkInTime,
          checkOutTime,
          currency: activeProperty.currency,
          currencyCode: activeProperty.currencyCode,
          taxMode: activeProperty.taxMode,
          vatRate: String(activeProperty.taxRatePct),
          taxRatePct: activeProperty.taxRatePct,
          serviceChargePct: activeProperty.serviceChargePct,
          cityTax: activeProperty.cityTax || "0.00",
          channelSync: activeProperty.channelSync,
          autoAssignHk: activeProperty.autoAssignHk,
        }),
      });
      await reloadProperties();
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save property profile");
    } finally {
      setBusy(false);
    }
  };

  const handleAddRoomType = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const created = await apiFetch<RoomTypeItem>("/room-types", {
        method: "POST",
        body: JSON.stringify({
          propertyId: activeProperty.uuid,
          code: rtCode,
          name: rtName,
          baseRate: Number(rtRate),
          bedConfig: rtBed,
          maxAdults: Number(rtAdults) || 2,
          maxChildren: 1,
          sizeSqm: Number(rtSize) || 26,
          amenities: ["High-Speed Wi-Fi", "Air Conditioning", "Private Bathroom"],
        }),
      });
      const updated = [...roomTypes, created];
      setRoomTypes(updated);
      if (!bulkTypeId) setBulkTypeId(created.id);
      setRtCode("DLX_K");
      setRtName("Deluxe King");
      setRtRate("185");
      setRtBed("King Bed");
      setRtSize("34");
      setNotice(`Added room category "${created.name}" (${currency} ${created.baseRate}/night).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add room type");
    } finally {
      setBusy(false);
    }
  };

  const handleBulkGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkTypeId) {
      setError("Create or select a Room Type first.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ createdCount: number; totalPropertyRooms: number }>("/rooms/bulk", {
        method: "POST",
        body: JSON.stringify({
          propertyId: activeProperty.uuid,
          roomTypeId: bulkTypeId,
          floor: Number(bulkFloor),
          startNumber: Number(bulkStart),
          count: Number(bulkCount),
          prefix: bulkPrefix,
        }),
      });
      setGeneratedTotal(res.totalPropertyRooms);
      await reloadProperties();
      const updatedTypes = await apiFetch<RoomTypeItem[]>("/room-types", {
        propertyId: activeProperty.uuid,
      });
      setRoomTypes(updatedTypes);
      setNotice(
        `Generated ${res.createdCount} rooms on Floor ${bulkFloor}. Total active property inventory: ${res.totalPropertyRooms} rooms.`
      );
      setBulkFloor(String(Number(bulkFloor) + 1));
      setBulkStart(String((Number(bulkFloor) + 1) * 100 + 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate rooms");
    } finally {
      setBusy(false);
    }
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ name: string; role: string; inviteUrl: string }>("/staff/invite", {
        method: "POST",
        body: JSON.stringify({
          name: staffName.trim(),
          email: staffEmail.trim(),
          role: staffRole,
          properties: activeProperty.name,
          property_ids: [activeProperty.uuid],
        }),
      });
      setInviteLinks((prev) => [...prev, { name: res.name, role: res.role, url: res.inviteUrl }]);
      setStaffName("");
      setStaffEmail("");
      setNotice(`Invite link generated for ${res.name} (${res.role}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to invite staff");
    } finally {
      setBusy(false);
    }
  };

  const handleFinish = async () => {
    setError(null);
    setBusy(true);
    try {
      await apiFetch(`/properties/${activeProperty.slug}/complete-onboarding`, {
        method: "POST",
      });
      await reloadProperties();
      router.push("/overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete onboarding");
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    { id: 1, title: "Hotel Profile & Legal" },
    { id: 2, title: "Room Types & Rates" },
    { id: 3, title: "Generate Rooms" },
    { id: 4, title: "Staff & Launch" },
  ] as const;

  return (
    <div className="min-h-screen bg-light-surface py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <VorwikLogo size={38} className="mt-0.5" />
            <div>
              <p className="font-mono text-mono-sm uppercase tracking-wider text-light-primary">
                Commercial Onboarding · {activeProperty.name} ({currency})
              </p>
              <h1 className="font-headline text-headline-sm text-light-on-surface mt-1">
                Set up your real property inventory
              </h1>
            </div>
          </div>
          <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-3 py-1 font-mono text-mono-sm self-start">
            {generatedTotal} active rooms configured
          </span>
        </div>

        {/* 14-Day Pro Trial Setup Notice */}
        {(!entitlements || entitlements.status === "Trial") && (
          <div className="rounded-xl border border-light-primary/35 bg-light-primary-container/30 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded-full bg-light-primary text-light-on-primary px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wide">
                  14-Day Pro Trial Active
                </span>
                <span className="font-label text-label-md text-light-on-surface">
                  {entitlements?.trialExpired
                    ? "Your 14-day Pro trial has ended"
                    : `Ends in ${trialDaysRemaining} day${trialDaysRemaining === 1 ? "" : "s"} (${trialEndLabel})`}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {entitlements?.trialExpired
                  ? "Your account is currently on Starter plan limits. Contact VORWIK Sales anytime to unlock Pro features."
                  : "All Pro features (Boutique Hotel Website, Direct Booking, OTA Sync, Payroll & P&L, QR Concierge & Watchdog) are unlocked for 14 days. After that, your property reverts to Starter limits unless you activate a plan."}
              </p>
            </div>
            <span className="font-mono text-mono-sm text-light-primary shrink-0 self-start sm:self-center">
              {entitlements?.maxRooms ?? 50} rooms max
            </span>
          </div>
        )}

        {/* Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {steps.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                step === s.id
                  ? "border-light-primary bg-light-primary-container/50 text-light-on-surface"
                  : step > s.id
                  ? "border-success/40 bg-success-container/30 text-light-on-surface"
                  : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant"
              }`}
            >
              <div className="font-mono text-mono-sm">Step {s.id}</div>
              <div className="font-label text-label-md truncate">{s.title}</div>
            </button>
          ))}
        </div>

        {notice && (
          <div className="rounded-lg border border-success/40 bg-success-container/40 px-4 py-3 font-body text-body-sm text-on-success-container">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-light-error/40 bg-light-error-container/60 px-4 py-3 font-body text-body-sm text-light-on-error-container">
            {error}
          </div>
        )}

        {/* Step 1 */}
        {step === 1 && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 space-y-5"
          >
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                1. Legal Business & Tax Invoice Profile
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                These details appear on official guest Tax Invoices & Registration Cards.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md">Legal Entity Name</span>
                <input
                  required
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder="e.g. Grand Palm Hospitality (Pvt) Ltd"
                  className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md">Tax / VAT / GST Registration ID</span>
                <input
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  placeholder="e.g. VAT-11498201"
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md">Street Address</span>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="42 Galle Road, Colombo 03"
                className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md">Standard Check-In Time</span>
                <input
                  type="time"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md">Standard Check-Out Time</span>
                <input
                  type="time"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="rounded bg-light-primary text-light-on-primary px-5 py-2.5 font-label text-label-md disabled:opacity-60"
              >
                {busy ? "Saving..." : "Save & Continue to Room Types →"}
              </button>
            </div>
          </form>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 space-y-6">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                2. Define Room Categories & Base Nightly Rates ({currency})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                Add at least one room type (e.g., Standard Queen, Deluxe King, Suite). You can add seasonal weekend rates later.
              </p>
            </div>

            <form onSubmit={handleAddRoomType} className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Short Code</span>
                <input
                  required
                  value={rtCode}
                  onChange={(e) => setRtCode(e.target.value.toUpperCase())}
                  placeholder="STD_Q"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Category Name</span>
                <input
                  required
                  value={rtName}
                  onChange={(e) => setRtName(e.target.value)}
                  placeholder="Standard Queen"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Base Nightly Rate ({currency})</span>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={rtRate}
                  onChange={(e) => setRtRate(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Bed Configuration</span>
                <input
                  value={rtBed}
                  onChange={(e) => setRtBed(e.target.value)}
                  placeholder="Queen Bed"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Max Adults</span>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={rtAdults}
                  onChange={(e) => setRtAdults(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded bg-light-primary text-light-on-primary py-2 px-4 font-label text-label-md disabled:opacity-60"
                >
                  + Add Room Type
                </button>
              </div>
            </form>

            {roomTypes.length > 0 && (
              <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
                {roomTypes.map((rt) => (
                  <div key={rt.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-mono-sm text-light-primary mr-2">{rt.code}</span>
                      <span className="font-label text-label-md text-light-on-surface">{rt.name}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant ml-2">
                        · {rt.bedConfig} · Up to {rt.maxAdults} adults
                      </span>
                    </div>
                    <span className="font-mono text-mono-md text-light-on-surface">
                      {currency} {rt.baseRate.toFixed(2)}/nt
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-md"
              >
                ← Back
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => setStep(3)}
                className="rounded bg-light-primary text-light-on-primary px-5 py-2.5 font-label text-label-md disabled:opacity-50"
              >
                Continue to Room Generator →
              </button>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 space-y-5">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                3. Bulk Room Generator
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                Generate entire floors in one click (e.g., Floor 1: RM 101–108, Floor 2: RM 201–210).
              </p>
            </div>

            <form onSubmit={handleBulkGenerate} className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-label text-label-sm">Room Category</span>
                <select
                  value={bulkTypeId}
                  onChange={(e) => setBulkTypeId(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm"
                >
                  {roomTypes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.name} ({currency} {rt.baseRate}/nt)
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Floor #</span>
                <input
                  type="number"
                  required
                  value={bulkFloor}
                  onChange={(e) => setBulkFloor(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Label Prefix</span>
                <input
                  value={bulkPrefix}
                  onChange={(e) => setBulkPrefix(e.target.value)}
                  placeholder="RM "
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Start Number</span>
                <input
                  type="number"
                  min="1"
                  required
                  value={bulkStart}
                  onChange={(e) => setBulkStart(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Number of Rooms</span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  value={bulkCount}
                  onChange={(e) => setBulkCount(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
                />
              </label>

              <div className="sm:col-span-3 flex items-center justify-between pt-2">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Preview: <strong>{bulkPrefix}{bulkStart}</strong> through{" "}
                  <strong>{bulkPrefix}{Number(bulkStart) + Math.max(0, Number(bulkCount) - 1)}</strong>
                </span>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-60"
                >
                  {busy ? "Generating..." : `Generate ${bulkCount} Rooms`}
                </button>
              </div>
            </form>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-md"
              >
                ← Back
              </button>
              <button
                type="button"
                disabled={generatedTotal === 0}
                onClick={() => setStep(4)}
                className="rounded bg-light-primary text-light-on-primary px-5 py-2.5 font-label text-label-md disabled:opacity-50"
              >
                Continue to Staff & Launch →
              </button>
            </div>
          </div>
        )}

        {/* Step 4 */}
        {step === 4 && (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 space-y-5">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                4. Invite Team Members (Optional) & Go Live
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                Invite Front Desk Receptionists, Housekeepers, or Accountants. Each receives a secure one-time activation link scoped strictly to their role.
              </p>
            </div>

            <form onSubmit={handleInviteStaff} className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant">
              <input
                required
                placeholder="Staff Full Name"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm"
              />
              <input
                required
                type="email"
                placeholder="staff@yourhotel.com"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm"
              >
                <option value="Manager">Manager</option>
                <option value="Receptionist">Receptionist (Front Desk)</option>
                <option value="Housekeeping">Housekeeping (Rooms only)</option>
                <option value="Accountant">Accountant (Billing & Reports)</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="rounded border border-light-primary text-light-primary hover:bg-light-primary-container/30 px-4 py-2 font-label text-label-md"
              >
                + Generate Invite Link
              </button>
            </form>

            {inviteLinks.length > 0 && (
              <div className="space-y-2">
                {inviteLinks.map((inv, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-light-outline-variant p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-light-surface-container-low"
                  >
                    <div className="min-w-0">
                      <div className="font-label text-label-md">
                        {inv.name} · <span className="text-light-primary">{inv.role}</span>
                      </div>
                      <div className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                        {inv.url}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(inv.url)}
                      className="shrink-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-sm hover:bg-light-surface-container"
                    >
                      Copy Link
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-md"
              >
                ← Back
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleFinish}
                className="rounded bg-light-primary text-light-on-primary px-6 py-3 font-label text-label-md hover:opacity-95 disabled:opacity-60"
              >
                {busy ? "Launching Workspace..." : "Complete Setup & Launch Live PMS →"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
