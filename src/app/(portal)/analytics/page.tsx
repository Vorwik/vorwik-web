"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import {
  dispatchUpgradeBanner,
  EmeraldUpgradeAdBanner,
  PlanTierBadge,
} from "@/components/PlanUpgradeBanner";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";

type DateRangeKey = "7d" | "30d" | "90d" | "ytd";

interface LiveAnalyticsPayload {
  propertyName: string;
  currencyCode: string;
  range: string;
  periodSubtitle: string;
  occupancyLabel: string;
  occupancyValue: string;
  occupancyDelta: string;
  revenueValue: string;
  revenueDelta: string;
  adrRevpar: string;
  adrDelta: string;
  alosValue: string;
  cancelLabel: string;
  liveReservationsCount: number;
  liveOpenFoliosCount: number;
  roomTypes: Array<{
    name: string;
    bookings: number;
    revenue: number;
    sharePct: number;
  }>;
  channels: Array<{
    name: string;
    bookings: number;
    revenue: number;
    sharePct: number;
    isDirect: boolean;
  }>;
}

const BAR_COLORS = ["bg-light-primary", "bg-accent", "bg-light-secondary", "bg-light-outline"];

export default function AnalyticsPage() {
  const { selectedProperty, openSalesModal } = useAppContext();
  const { status: authStatus, activeProperty, properties, hasFeature, isSuperadmin, entitlements } =
    useBackend();
  const canCsvExport = isSuperadmin || hasFeature("advanced_analytics");
  const canMultiProp = isSuperadmin || hasFeature("multi_property_analytics");
  const [range, setRange] = useState<DateRangeKey>("30d");
  const [data, setData] = useState<LiveAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const propUuid = activeProperty?.uuid;

  const loadAnalytics = useCallback(async () => {
    if (authStatus !== "live" || !propUuid) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<LiveAnalyticsPayload>(`/analytics/summary?range=${range}`, {
        propertyId: propUuid,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load live analytics");
    } finally {
      setLoading(false);
    }
  }, [authStatus, propUuid, range]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleDownloadCsv = async (endpoint: string, filename: string) => {
    if (!canCsvExport) {
      dispatchUpgradeBanner({
        featureLabel: "Accountant & Compliance CSV Exports",
        tier: "pro",
        description:
          "Download itemized Revenue Ledgers, Tax & Service Charge Summaries, and SLTDA/Police registers in 1 click.",
      });
      return;
    }
    setError(null);
    try {
      const token = getAccessToken();
      const qs = propUuid ? `?property_id=${encodeURIComponent(propUuid)}` : "";
      const res = await fetch(`${API_BASE_URL}/exports/${endpoint}${qs}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || `Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export CSV");
    }
  };

  const currency = data?.currencyCode || selectedProperty.currencyCode || "USD";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Reports &amp; Performance Analytics
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {data?.periodSubtitle || `Live PostgreSQL ledger metrics for ${selectedProperty.name}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            aria-label="Date range"
            value={range}
            onChange={(e) => setRange(e.target.value as DateRangeKey)}
            className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="ytd">Year to Date</option>
          </select>
          <button
            type="button"
            onClick={() => handleDownloadCsv("revenue-ledger.csv", `${selectedProperty.slug}-revenue-ledger.csv`)}
            className="inline-flex items-center gap-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant px-gutter-md py-2 font-label text-label-md hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span>Revenue Ledger CSV</span>
            {!canCsvExport && <PlanTierBadge tier="pro" />}
          </button>
          <button
            type="button"
            onClick={() => handleDownloadCsv("tax-summary.csv", `${selectedProperty.slug}-tax-summary.csv`)}
            className="inline-flex items-center gap-gutter-xs rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-95"
          >
            <span>Tax Summary CSV</span>
            {!canCsvExport && <PlanTierBadge tier="pro" />}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-10 text-center text-body-sm text-light-on-surface-variant">
          Calculating live PostgreSQL analytics for {selectedProperty.name}...
        </div>
      ) : data ? (
        <>
          {/* 4 Live Analytics KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  {data.occupancyLabel}
                </span>
                <span className="font-label text-label-sm text-success tabular-nums">
                  {data.occupancyDelta}
                </span>
              </div>
              <p className="font-display text-display-lg text-light-on-surface tabular-nums">
                {data.occupancyValue}
              </p>
            </article>
            <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Gross Booking Revenue
                </span>
                <span className="font-label text-label-sm text-success tabular-nums">
                  {data.revenueDelta}
                </span>
              </div>
              <p className="font-display text-display-lg text-light-on-surface tabular-nums">
                {data.revenueValue}
              </p>
            </article>
            <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  ADR / RevPAR
                </span>
                <span className="font-label text-label-sm text-light-primary tabular-nums">
                  {data.adrDelta}
                </span>
              </div>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-1">
                {data.adrRevpar}
              </p>
            </article>
            <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Avg Length of Stay
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  {data.cancelLabel}
                </span>
              </div>
              <p className="font-display text-display-lg text-light-on-surface tabular-nums">
                {data.alosValue}
              </p>
            </article>
          </div>

          {/* Live Room Type Revenue & Booking Channels */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
            <section className="lg:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <header>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Revenue by Room Type
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Live gross booking contribution ({currency})
                </p>
              </header>
              {data.roomTypes.length === 0 ? (
                <p className="text-body-sm text-light-on-surface-variant py-6 text-center">
                  No reservations recorded in this date range yet.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-md">
                  {data.roomTypes.map((rt, idx) => (
                    <div key={rt.name} className="flex flex-col gap-1">
                      <div className="flex justify-between font-label text-label-md">
                        <span>
                          {rt.name} ({rt.bookings} stay{rt.bookings === 1 ? "" : "s"})
                        </span>
                        <span className="font-mono tabular-nums">
                          {currency} {rt.revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })} · {rt.sharePct}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-light-surface-container-low overflow-hidden">
                        <div
                          className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                          style={{ width: `${Math.max(4, rt.sharePct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <header>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Booking Channels
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Live channel revenue mix &amp; direct share
                </p>
              </header>
              {data.channels.length === 0 ? (
                <p className="text-body-sm text-light-on-surface-variant py-6 text-center">
                  No bookings recorded in this date range yet.
                </p>
              ) : (
                <div className="divide-y divide-light-outline-variant">
                  {data.channels.map((ch) => (
                    <div key={ch.name} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-body text-body-md">{ch.name}</span>
                        <span className="ml-2 text-xs text-light-on-surface-variant">
                          ({ch.bookings})
                        </span>
                      </div>
                      <span
                        className={`font-mono text-mono-sm tabular-nums ${
                          ch.isDirect ? "text-light-primary font-semibold" : "text-light-on-surface"
                        }`}
                      >
                        {ch.sharePct}% · {currency} {ch.revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Multi-Property Portfolio Analytics (Collection / Enterprise) */}
          {canMultiProp ? (
            <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-headline text-headline-md text-light-on-surface">
                      Multi-Property Portfolio Overview
                    </h2>
                    <PlanTierBadge tier="enterprise" />
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Connected hotel properties under your Collection / Enterprise organization
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-light-primary">
                  {properties.length} active propert{properties.length === 1 ? "y" : "ies"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {properties.map((p) => (
                  <div
                    key={p.uuid}
                    className={`rounded-lg border p-3.5 ${
                      p.uuid === selectedProperty.uuid
                        ? "border-light-primary bg-light-primary-container/25"
                        : "border-light-outline-variant bg-light-surface-container-low"
                    }`}
                  >
                    <div className="font-label text-label-md text-light-on-surface">{p.name}</div>
                    <div className="text-xs text-light-on-surface-variant mt-0.5">
                      {p.city || "Sri Lanka"} · {p.roomsCount} rooms · {p.currencyCode}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <EmeraldUpgradeAdBanner
              tier="enterprise"
              featureName="Multi-Property Portfolio Analytics"
              propertyName={selectedProperty.name}
              currentPlan={entitlements?.packageName ?? "Starter"}
              compact
              onRequestUpgrade={() => openSalesModal("Collection / Enterprise Multi-Property Analytics")}
            />
          )}
        </>
      ) : null}
    </div>
  );
}
