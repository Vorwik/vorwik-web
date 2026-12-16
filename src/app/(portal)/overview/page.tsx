"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { EmptyRoomRescuePanel, OwnerWatchdogPanel } from "@/components/OwnerWowPanels";
import { OccupancyForecastPanel } from "@/components/OccupancyForecastPanel";
import { apiFetch } from "@/lib/api";
import { buildOwnerDailyBriefMessage, openWhatsAppLink } from "@/lib/whatsapp";

type ChartRange = "7d" | "30d" | "90d";

interface LiveReservationRow {
  id: string;
  guestName: string;
  roomNumber: string;
  roomType: string;
  datesFull: string;
  nights: number;
  nightlyRate: number;
  taxAmount: number;
  totalAmount?: number;
  channel: string;
  bookingStatus: string;
  overviewStatus: string;
}

interface LiveRoomRow {
  number: string;
  occupancy: string;
  housekeeping: string;
}

interface LiveAnalyticsOverview {
  currencyCode: string;
  occupancyPct: number;
  todayRevenue: number;
  totalRevenue: number;
  adr: number;
  revpar: number;
  directSharePct: number;
  liveReservationsCount: number;
  liveOpenFoliosCount: number;
  rooms: {
    total: number;
    occupied: number;
    available: number;
    ooo: number;
    inspected: number;
    clean: number;
    cleaning: number;
    dirty: number;
    availableClean: number;
    availableDirty: number;
  };
  operations: {
    arrivalsToday: number;
    departuresToday: number;
    pendingCheckIns: number;
    inHouseCount: number;
  };
  dailyTrend: Array<{
    label: string;
    date: string;
    revenue: number;
    bookings: number;
    isCurrent: boolean;
  }>;
  otaSavings?: {
    year: number;
    otaCommissionPct: number;
    ytdDirectBookings: number;
    ytdDirectRevenue: number;
    ytdCommissionSaved: number;
    ytdOtaRevenue: number;
    ytdOtaCommissionPaidEst: number;
    ytdDirectSharePct: number;
    periodDirectBookings: number;
    periodDirectRevenue: number;
    periodCommissionSaved: number;
    propertySlug: string;
  };
}

function statusBadge(status: string) {
  switch (status) {
    case "Checked In":
      return "bg-success-container text-on-success-container";
    case "Arriving Today":
    case "Confirmed":
      return "bg-warning-container text-on-warning-container";
    case "Cancelled":
    case "No-Show":
      return "bg-light-error-container text-light-on-error-container";
    default:
      return "bg-light-secondary-container text-light-on-secondary-container";
  }
}

function fmtCompact(curr: string, val: number): string {
  if (val >= 1000000) return `${curr} ${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${curr} ${(val / 1000).toFixed(1)}k`;
  return `${curr} ${val.toFixed(0)}`;
}

function fmtMoney(curr: string, val: number): string {
  return `${curr} ${Math.round(val).toLocaleString()}`;
}

export default function OverviewPage() {
  const { selectedProperty, globalSearch } = useAppContext();
  const { status: authStatus, user, properties, activeProperty, selectProperty, hasPermission } = useBackend();
  const [chartRange, setChartRange] = useState<ChartRange>("7d");
  const [summary, setSummary] = useState<LiveAnalyticsOverview | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [copiedBookingLink, setCopiedBookingLink] = useState(false);
  const [watchdogAlerts, setWatchdogAlerts] = useState<number | undefined>(undefined);

  const { data: allReservations, reload: reloadRes } = useServiceData<LiveReservationRow[]>("/reservations", []);
  const { data: allRooms, reload: reloadRooms } = useServiceData<LiveRoomRow[]>("/rooms", []);

  const propUuid = activeProperty?.uuid;
  const canReadAnalytics = hasPermission("analytics:read");

  const loadSummary = useCallback(async () => {
    if (authStatus !== "live" || !propUuid || !canReadAnalytics) {
      setSummary(null);
      return;
    }
    setLoadingSummary(true);
    try {
      const res = await apiFetch<LiveAnalyticsOverview>(`/analytics/summary?range=${chartRange}`, {
        propertyId: propUuid,
      });
      setSummary(res);
    } catch {
      setSummary(null);
    } finally {
      setLoadingSummary(false);
    }
  }, [authStatus, propUuid, chartRange, canReadAnalytics]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handlePropertyChange = (value: string) => {
    const match = properties.find((p) => p.slug === value || p.uuid === value);
    if (match) selectProperty(match);
  };

  // Live fallback computation from /rooms + /reservations for roles without analytics:read (e.g. Receptionist)
  const liveRooms = useMemo(() => {
    if (summary?.rooms) return summary.rooms;
    const total = allRooms.length;
    const occupied = allRooms.filter((r) => r.occupancy === "Occupied").length;
    const ooo = allRooms.filter((r) => r.occupancy === "Out of Order").length;
    const available = allRooms.filter((r) => r.occupancy === "Available").length;
    const inspected = allRooms.filter((r) => r.housekeeping === "Inspected").length;
    const clean = allRooms.filter((r) => r.housekeeping === "Clean").length;
    const cleaning = allRooms.filter((r) => r.housekeeping === "Cleaning").length;
    const dirty = allRooms.filter((r) => r.housekeeping === "Dirty").length;
    const availableClean = allRooms.filter(
      (r) => r.occupancy === "Available" && (r.housekeeping === "Inspected" || r.housekeeping === "Clean")
    ).length;
    const availableDirty = allRooms.filter(
      (r) => r.occupancy === "Available" && r.housekeeping === "Dirty"
    ).length;
    return { total, occupied, available, ooo, inspected, clean, cleaning, dirty, availableClean, availableDirty };
  }, [summary, allRooms]);

  const activeReservations = useMemo(
    () => allReservations.filter((r) => r.bookingStatus !== "Cancelled" && r.bookingStatus !== "No-Show"),
    [allReservations]
  );

  const recentActivity = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return allReservations
      .filter((res) => {
        if (!q) return true;
        return (
          res.id.toLowerCase().includes(q) ||
          res.guestName.toLowerCase().includes(q) ||
          res.roomNumber.toLowerCase().includes(q) ||
          res.roomType.toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [allReservations, globalSearch]);

  const currency = summary?.currencyCode || selectedProperty.currencyCode || "USD";
  const occPct =
    summary?.occupancyPct ??
    (liveRooms.total > 0 ? Math.round((liveRooms.occupied / liveRooms.total) * 1000) / 10 : 0);

  const avgAdr = useMemo(() => {
    if (summary) return summary.adr;
    if (activeReservations.length === 0) return 0;
    const sum = activeReservations.reduce((acc, r) => acc + Number(r.nightlyRate || 0), 0);
    return Math.round((sum / activeReservations.length) * 100) / 100;
  }, [summary, activeReservations]);

  const revpar = summary?.revpar ?? Math.round(avgAdr * (occPct / 100) * 100) / 100;
  const todayRevenue =
    summary?.todayRevenue ??
    activeReservations
      .filter((r) => r.bookingStatus === "Checked In")
      .reduce((acc, r) => acc + Number(r.nightlyRate || 0), 0);

  const directSharePct = useMemo(() => {
    if (summary) return summary.directSharePct;
    if (activeReservations.length === 0) return 0;
    const direct = activeReservations.filter((r) => (r.channel || "").toLowerCase().includes("direct")).length;
    return Math.round((direct / activeReservations.length) * 1000) / 10;
  }, [summary, activeReservations]);

  const otaSavings = useMemo(() => {
    if (summary?.otaSavings) return summary.otaSavings;
    const otaPct = activeProperty?.otaCommissionPct ?? 18;
    const isOta = (ch: string) => {
      const lower = (ch || "direct").toLowerCase();
      return (
        lower.includes("booking.com") ||
        lower.includes("airbnb") ||
        lower.includes("expedia") ||
        lower.includes("agoda") ||
        lower.includes("vrbo") ||
        lower.includes("trip.com") ||
        lower.includes("hotels.com") ||
        lower.includes("ota")
      );
    };
    const directRows = activeReservations.filter((r) => !isOta(r.channel));
    const otaRows = activeReservations.filter((r) => isOta(r.channel));
    const rowAmt = (r: LiveReservationRow) =>
      Number(r.totalAmount || 0) > 0
        ? Number(r.totalAmount)
        : Number(r.nightlyRate || 0) * Number(r.nights || 1) + Number(r.taxAmount || 0);
    const directRev = directRows.reduce((acc, r) => acc + rowAmt(r), 0);
    const otaRev = otaRows.reduce((acc, r) => acc + rowAmt(r), 0);
    const totalRev = directRev + otaRev;
    return {
      year: new Date().getFullYear(),
      otaCommissionPct: otaPct,
      ytdDirectBookings: directRows.length,
      ytdDirectRevenue: Math.round(directRev * 100) / 100,
      ytdCommissionSaved: Math.round(directRev * (otaPct / 100) * 100) / 100,
      ytdOtaRevenue: Math.round(otaRev * 100) / 100,
      ytdOtaCommissionPaidEst: Math.round(otaRev * (otaPct / 100) * 100) / 100,
      ytdDirectSharePct: totalRev > 0 ? Math.round((directRev / totalRev) * 1000) / 10 : 0,
      periodDirectBookings: directRows.length,
      periodDirectRevenue: Math.round(directRev * 100) / 100,
      periodCommissionSaved: Math.round(directRev * (otaPct / 100) * 100) / 100,
      propertySlug: activeProperty?.slug || selectedProperty.slug || selectedProperty.id,
    };
  }, [summary, activeReservations, activeProperty, selectedProperty]);

  const handleCopyBookingUrl = async () => {
    const slug = otaSavings.propertySlug;
    if (!slug || typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/book/${slug}`);
      setCopiedBookingLink(true);
      setTimeout(() => setCopiedBookingLink(false), 2200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const arrivalsToday = summary?.operations.arrivalsToday ?? 0;
  const departuresToday = summary?.operations.departuresToday ?? 0;
  const pendingCheckIns =
    summary?.operations.pendingCheckIns ??
    activeReservations.filter((r) => r.bookingStatus === "Confirmed").length;

  const trend = summary?.dailyTrend ?? [];
  const maxTrendRev = Math.max(1, ...trend.map((b) => b.revenue));

  const firstName = (user?.full_name || "Manager").split(" ")[0];
  const businessDateLabel = selectedProperty.businessDate
    ? new Date(`${selectedProperty.businessDate}T00:00:00`).toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "2-digit",
        year: "numeric",
      })
    : new Date().toLocaleDateString();

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Welcome back, {firstName}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {businessDateLabel} · {selectedProperty.name}
            {selectedProperty.city ? ` (${selectedProperty.city})` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {properties.length > 0 && (
            <select
              aria-label="Select property"
              value={selectedProperty.slug}
              onChange={(e) => handlePropertyChange(e.target.value)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface focus:border-accent focus:ring-1 focus:ring-accent"
            >
              {properties.map((p) => (
                <option key={p.uuid} value={p.slug}>
                  {p.name} ({p.roomsCount} rms)
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() =>
              openWhatsAppLink(
                activeProperty?.ownerPhone || "",
                buildOwnerDailyBriefMessage({
                  propertyName: selectedProperty.name,
                  businessDate: selectedProperty.businessDate || new Date().toISOString().slice(0, 10),
                  currencyCode: currency,
                  occupiedRooms: liveRooms.occupied,
                  totalRooms: liveRooms.total,
                  occupancyPct: occPct,
                  todayRevenue,
                  arrivalsToday,
                  departuresToday,
                  oooRooms: liveRooms.ooo,
                  ytdOtaSaved: otaSavings.ytdCommissionSaved,
                  watchdogAlerts,
                })
              )
            }
            className="rounded border border-light-primary text-light-primary bg-light-surface-container-lowest px-3 py-2 font-label text-label-sm hover:bg-light-primary-container/30"
          >
            WhatsApp Brief
          </button>
          <button
            type="button"
            onClick={() => {
              loadSummary();
              reloadRes();
              reloadRooms();
            }}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-sm hover:bg-light-surface-container-low"
          >
            {loadingSummary ? "Syncing..." : "Refresh"}
          </button>
          <Link
            href="/tape-chart"
            className="inline-flex items-center justify-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90 transition-opacity duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>New Reservation</span>
          </Link>
        </div>
      </div>

      {/* Direct Booking OTA Commission Savings Counter — Live ROI Hero */}
      <section
        aria-label="Direct booking OTA commission savings"
        className="rounded-lg bg-gradient-to-r from-[#0F5132] via-[#066839] to-[#1B7D4F] text-white p-5 sm:p-6 shadow-sm border border-[#1B7D4F]/40"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-label text-[11px] tracking-wide uppercase">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  savings
                </span>
                <span>0% Direct Booking ROI · {otaSavings.year}</span>
              </span>
              <span className="rounded-full bg-black/20 px-2.5 py-0.5 font-mono text-[11px] text-white/90">
                {otaSavings.ytdDirectBookings} direct booking{otaSavings.ytdDirectBookings === 1 ? "" : "s"} ·{" "}
                {otaSavings.ytdDirectSharePct.toFixed(0)}% direct share
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                {fmtMoney(currency, otaSavings.ytdCommissionSaved)}
              </p>
              <p className="font-body text-sm sm:text-base text-white/90">
                saved in OTA commission this year
              </p>
            </div>

            <p className="font-body text-xs sm:text-sm text-white/80">
              {otaSavings.ytdCommissionSaved > 0 ? (
                <>
                  Calculated from{" "}
                  <strong className="text-white font-semibold tabular-nums">
                    {fmtMoney(currency, otaSavings.ytdDirectRevenue)}
                  </strong>{" "}
                  in commission-free direct stays at your{" "}
                  <Link href="/settings" className="underline underline-offset-2 text-white hover:text-white/90">
                    {otaSavings.otaCommissionPct}% avg OTA fee
                  </Link>
                  {otaSavings.periodCommissionSaved > 0 && (
                    <>
                      {" "}
                      · Last {chartRange}:{" "}
                      <strong className="text-white font-semibold tabular-nums">
                        {fmtMoney(currency, otaSavings.periodCommissionSaved)}
                      </strong>{" "}
                      saved
                    </>
                  )}
                  {otaSavings.ytdOtaCommissionPaidEst > 0 && (
                    <>
                      {" "}
                      · Est. OTA fees paid:{" "}
                      <span className="tabular-nums text-white/90">
                        {fmtMoney(currency, otaSavings.ytdOtaCommissionPaidEst)}
                      </span>
                    </>
                  )}
                  .
                </>
              ) : (
                <>
                  Share your 0% commission booking link on WhatsApp, Instagram &amp; Google to keep{" "}
                  <Link href="/settings" className="underline underline-offset-2 text-white font-semibold">
                    {otaSavings.otaCommissionPct}%
                  </Link>{" "}
                  more revenue on every direct stay.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyBookingUrl}
              className="inline-flex items-center gap-1.5 rounded bg-white text-[#066839] px-3.5 py-2 font-label text-label-sm font-semibold hover:bg-white/95 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {copiedBookingLink ? "check" : "content_copy"}
              </span>
              <span>{copiedBookingLink ? "Link Copied ✓" : "Copy 0% Booking Link"}</span>
            </button>
            {otaSavings.propertySlug && (
              <Link
                href={`/book/${otaSavings.propertySlug}`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded border border-white/35 bg-white/10 text-white px-3.5 py-2 font-label text-label-sm hover:bg-white/20 transition-colors"
              >
                <span>Open Storefront ↗</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Owner Anti-Theft Watchdog & Empty-Room Rescue Engine */}
      <OwnerWatchdogPanel onCountLoaded={setWatchdogAlerts} />
      <EmptyRoomRescuePanel />

      {/* Primary KPI Grid — 100% Live PostgreSQL Data */}
      <section aria-label="Key property metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Live Occupancy
            </h2>
            <span className="font-mono text-[11px] text-success">LIVE</span>
          </header>
          <div className="flex flex-col gap-0.5">
            <p className="font-display text-display-lg text-light-on-surface tabular-nums">
              {occPct.toFixed(1)}%
            </p>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {liveRooms.occupied} / {liveRooms.total} rooms occupied
            </span>
          </div>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-md text-light-on-surface-variant truncate">
              Arrivals / Departures
            </h2>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              Today
            </span>
          </header>
          <div className="flex flex-col gap-0.5">
            <p className="font-display text-display-lg text-light-on-surface tabular-nums">
              {arrivalsToday} / {departuresToday}
            </p>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {pendingCheckIns} pending check-in
            </span>
          </div>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Available Rooms
            </h2>
            <span className="font-label text-label-sm text-warning tabular-nums">
              {liveRooms.ooo} OOO
            </span>
          </header>
          <div className="flex flex-col gap-0.5">
            <p className="font-display text-display-lg text-light-on-surface tabular-nums">
              {liveRooms.available}
            </p>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {liveRooms.availableClean} ready · {liveRooms.availableDirty} dirty
            </span>
          </div>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Today&apos;s Revenue
            </h2>
            <span className="font-mono text-label-sm text-light-primary tabular-nums">{currency}</span>
          </header>
          <div className="flex flex-col gap-0.5">
            <p className="font-display text-display-lg text-light-on-surface tabular-nums">
              {currency} {todayRevenue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {activeReservations.length} active reservation{activeReservations.length === 1 ? "" : "s"}
            </span>
          </div>
        </article>
      </section>

      {/* Secondary Financial Strip */}
      <section aria-label="Revenue benchmarks" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Average Daily Rate (ADR)
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {currency} {avgAdr.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
          <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-2.5 py-0.5 font-label text-label-sm">
            {chartRange.toUpperCase()}
          </span>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface-variant">RevPAR</span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {currency} {revpar.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
          <span className="rounded-full bg-success-container text-on-success-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
            {occPct.toFixed(0)}% Occ
          </span>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Period Gross Bookings
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {currency} {(summary?.totalRevenue ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
          <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
            {directSharePct.toFixed(0)}% Direct
          </span>
        </div>
      </section>

      {/* Live Revenue Trend Chart & Room Readiness Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
        <section className="lg:col-span-8 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Live Booking Revenue Trend
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Real reservation revenue for {selectedProperty.name} ({currency})
              </p>
            </div>
            <div
              role="tablist"
              aria-label="Chart date range"
              className="inline-flex items-center gap-1 rounded bg-light-surface-container-low border border-light-outline-variant p-1 self-start"
            >
              {(["7d", "30d", "90d"] as ChartRange[]).map((range) => {
                const selected = chartRange === range;
                return (
                  <button
                    key={range}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setChartRange(range)}
                    className={`rounded-sm px-2.5 py-1 font-label text-label-sm uppercase transition-colors duration-state-change ${
                      selected
                        ? "bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant"
                        : "text-light-on-surface-variant hover:text-light-on-surface"
                    }`}
                  >
                    {range}
                  </button>
                );
              })}
            </div>
          </header>

          {trend.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-body-sm text-light-on-surface-variant border border-dashed border-light-outline-variant rounded-md">
              Create bookings on the Tape Chart or Direct Booking Engine to populate your live revenue trend.
            </div>
          ) : (
            <div className="w-full pt-gutter-sm">
              <div className="grid grid-cols-7 gap-gutter-md items-end h-52 border-b border-light-outline-variant pb-gutter-sm">
                {trend.map((bar) => {
                  const heightPct = bar.revenue > 0 ? Math.max(12, Math.round((bar.revenue / maxTrendRev) * 100)) : 4;
                  return (
                    <div key={bar.date} className="flex flex-col items-center gap-2 h-full justify-end">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          bar.isCurrent ? "text-light-primary font-semibold" : "text-light-on-surface-variant"
                        }`}
                      >
                        {bar.revenue > 0 ? fmtCompact(currency, bar.revenue) : "0"}
                      </span>
                      <div
                        style={{ height: `${heightPct}%` }}
                        title={`${bar.label}: ${currency} ${bar.revenue.toFixed(2)} (${bar.bookings} booking${bar.bookings === 1 ? "" : "s"})`}
                        className={`w-full max-w-[40px] rounded-t-sm transition-all duration-surface-enter ${
                          bar.isCurrent
                            ? "bg-light-primary"
                            : bar.revenue > 0
                            ? "bg-accent"
                            : "bg-light-secondary-container"
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-7 gap-gutter-md pt-gutter-sm text-center">
                {trend.map((bar) => (
                  <span
                    key={bar.date}
                    className={`font-label text-label-sm ${
                      bar.isCurrent ? "text-light-on-surface font-semibold" : "text-light-on-surface-variant"
                    }`}
                  >
                    {bar.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Live Room Readiness Snapshot */}
        <section className="lg:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Room Readiness
              </h2>
              <Link
                href="/housekeeping"
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Open Queue
              </Link>
            </header>
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface">
                  Inspected &amp; Ready
                </span>
                <span className="font-mono text-mono-sm text-success tabular-nums">
                  {liveRooms.inspected + liveRooms.clean}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface">
                  Cleaning in Progress
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  {liveRooms.cleaning}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface">
                  Dirty (Turnovers)
                </span>
                <span className="font-mono text-mono-sm text-warning tabular-nums">
                  {liveRooms.dirty}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="font-body text-body-md text-light-on-surface">
                  Maintenance / OOO
                </span>
                <span className="font-mono text-mono-sm text-light-error tabular-nums">
                  {liveRooms.ooo}
                </span>
              </div>
            </div>
          </div>
          <Link
            href="/front-desk"
            className="w-full rounded bg-light-surface-container-low border border-light-outline-variant py-2 text-center font-label text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
          >
            Go to Front Desk
          </Link>
        </section>
      </div>

      {/* Phase 12D: 14-Day AI Occupancy Forecast & Smart Pricing Radar */}
      <OccupancyForecastPanel />

      {/* Live Recent Reservation Activity */}
      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Recent Reservation Activity
          </h2>
          <Link
            href="/reservations"
            className="font-label text-label-sm text-light-primary hover:underline"
          >
            View all reservations
          </Link>
        </div>

        <div className="w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
          {recentActivity.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="font-body text-body-md text-light-on-surface">
                No reservations yet for {selectedProperty.name}.
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Create your first reservation on the Tape Chart or share your Direct Booking link from Settings.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Reservation
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Guest
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Room
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Stay Dates
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Channel
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Status
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-right font-label text-label-sm uppercase text-light-on-surface-variant">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {recentActivity.map((res) => {
                  const total = res.totalAmount ?? res.nights * res.nightlyRate + res.taxAmount;
                  return (
                    <tr key={res.id} className="hover:bg-light-surface-container-low/60">
                      <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {res.id}
                      </td>
                      <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                        {res.guestName}
                      </td>
                      <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {res.roomNumber} · {res.roomType}
                      </td>
                      <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {res.datesFull}
                      </td>
                      <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant">
                        {res.channel}
                      </td>
                      <td className="px-gutter-md py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-label-sm ${statusBadge(
                            res.bookingStatus || res.overviewStatus
                          )}`}
                        >
                          {res.bookingStatus || res.overviewStatus}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {currency} {total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}
