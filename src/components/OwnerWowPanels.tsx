"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { apiFetch } from "@/lib/api";
import { getUpcomingPeakHolidays, type PeakHolidayEvent } from "@/lib/holidayCalendar";
import { buildEmptyRoomRescueMessage, openWhatsAppLink } from "@/lib/whatsapp";

interface WatchdogAlert {
  type: string;
  severity: "high" | "medium" | string;
  title: string;
  detail: string;
  actor: string;
  amount: number;
  timestamp: string;
}

interface WatchdogResponse {
  propertyName: string;
  currencyCode: string;
  days: number;
  status: "clear" | "attention" | "alert";
  totalAlerts: number;
  highSeverityCount: number;
  totalAtRisk: number;
  alerts: WatchdogAlert[];
}

interface RescueOpportunity {
  startDate: string;
  endDate: string;
  nights: number;
  avgOccupancyPct: number;
  emptyRoomNights: number;
  estimatedLostRevenue: number;
  suggestedDiscountPct: number;
  suggestedPromoCode: string;
}

interface RescueResponse {
  propertyName: string;
  propertySlug: string;
  currencyCode: string;
  totalSellableRooms: number;
  avgNightlyRate: number;
  opportunities: RescueOpportunity[];
}

export function OwnerWatchdogPanel({
  onCountLoaded,
}: {
  onCountLoaded?: (count: number) => void;
}) {
  const { openSalesModal } = useAppContext();
  const { status: authStatus, activeProperty, hasPermission, hasFeature, entitlements } = useBackend();
  const [data, setData] = useState<WatchdogResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const canAudit = hasPermission("audit:read");
  const enabled = hasFeature("owner_watchdog");
  const propUuid = activeProperty?.uuid;

  const load = useCallback(async () => {
    if (authStatus !== "live" || !propUuid || !canAudit || !enabled) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<WatchdogResponse>("/analytics/watchdog?days=30", { propertyId: propUuid });
      setData(res);
      onCountLoaded?.(res.totalAlerts);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [authStatus, propUuid, canAudit, enabled, onCountLoaded]);

  useEffect(() => {
    load();
  }, [load]);

  if (!canAudit) return null;
  if (!enabled) {
    return (
      <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">
              lock
            </span>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Owner Anti-Theft &amp; Cash Leakage Watchdog
            </h2>
            <span className="rounded-full bg-warning-container text-on-warning-container px-2.5 py-0.5 font-label text-[11px]">
              Pro Feature · Current: {entitlements?.packageName ?? "Starter"}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Automatically detects cash drawer shortages, voided folio charges, dirty-room check-in overrides, and unpaid checkouts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openSalesModal("Owner Anti-Theft & Cash Leakage Watchdog")}
          className="shrink-0 rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm hover:opacity-95"
        >
          Upgrade to Unlock →
        </button>
      </section>
    );
  }

  const isClear = !data || data.status === "clear";
  const isHigh = data?.status === "alert";

  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Owner Anti-Theft &amp; Leakage Watchdog
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 font-label text-[11px] ${
                isClear
                  ? "bg-success-container text-on-success-container"
                  : isHigh
                  ? "bg-light-error-container text-light-on-error-container"
                  : "bg-warning-container text-on-warning-container"
              }`}
            >
              {loading
                ? "Scanning..."
                : isClear
                ? "All Clear ✓"
                : `${data.totalAlerts} Flag${data.totalAlerts === 1 ? "" : "s"} (30d)`}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Monitors cash drawer variances, voided folio charges, dirty-room overrides, unpaid checkouts &amp; heavy rate discounts
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm hover:bg-light-surface-container-low"
        >
          Re-Scan
        </button>
      </div>

      {!data || data.alerts.length === 0 ? (
        <div className="rounded-md bg-success-container/35 border border-success/30 p-4 flex items-center gap-3">
          <span className="material-symbols-outlined text-success text-[22px]" aria-hidden="true">
            verified_user
          </span>
          <div>
            <p className="font-label text-label-md text-on-success-container">
              Zero financial or operational anomalies detected in the last 30 days
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              All cash shifts balanced, no unsettled checkouts, and no unauthorized overrides found.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {data.totalAtRisk > 0 && (
            <div className="text-xs font-mono text-light-on-surface-variant">
              Total flagged value (30d):{" "}
              <strong className="text-light-error">
                {data.currencyCode} {Math.round(data.totalAtRisk).toLocaleString()}
              </strong>
            </div>
          )}
          {data.alerts.slice(0, 6).map((a, idx) => (
            <div
              key={`${a.type}-${idx}`}
              className={`rounded-md border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                a.severity === "high"
                  ? "border-light-error/40 bg-light-error-container/25"
                  : "border-warning/40 bg-warning-container/25"
              }`}
            >
              <div className="min-w-0">
                <p className="font-label text-label-md text-light-on-surface">{a.title}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">{a.detail}</p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-light-on-surface-variant">
                {a.actor}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function EmptyRoomRescuePanel() {
  const { openSalesModal } = useAppContext();
  const { status: authStatus, activeProperty, hasPermission, hasFeature, entitlements } = useBackend();
  const [data, setData] = useState<RescueResponse | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [launched, setLaunched] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const canAnalytics = hasPermission("analytics:read");
  const canManageRooms = hasPermission("rooms:manage");
  const rescueEnabled = hasFeature("rate_plans_promos");
  const propUuid = activeProperty?.uuid;

  const load = useCallback(async () => {
    if (authStatus !== "live" || !propUuid || !canAnalytics || !rescueEnabled) {
      setData(null);
      return;
    }
    try {
      const res = await apiFetch<RescueResponse>("/analytics/rescue-opportunities?days=14", {
        propertyId: propUuid,
      });
      setData(res);
    } catch {
      setData(null);
    }
  }, [authStatus, propUuid, canAnalytics, rescueEnabled]);

  useEffect(() => {
    load();
  }, [load]);

  if (!canAnalytics) return null;
  if (!rescueEnabled) {
    return (
      <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">
              lock
            </span>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Empty-Room Rescue Radar &amp; 1-Click Flash Promos
            </h2>
            <span className="rounded-full bg-warning-container text-on-warning-container px-2.5 py-0.5 font-label text-[11px]">
              Pro Feature · Current: {entitlements?.packageName ?? "Starter"}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Scans the next 14 days for weak occupancy gaps and launches 1-click WhatsApp flash promo codes to fill unsold rooms.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openSalesModal("Seasonal Rate Plans & Empty-Room Rescue")}
          className="shrink-0 rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm hover:opacity-95"
        >
          Upgrade to Unlock →
        </button>
      </section>
    );
  }
  if (!data || data.opportunities.length === 0) return null;

  const handleLaunchRescue = async (opp: RescueOpportunity) => {
    if (!propUuid) return;
    setBusyCode(opp.suggestedPromoCode);
    setNotice(null);
    try {
      await apiFetch("/promo-codes", {
        method: "POST",
        propertyId: propUuid,
        body: JSON.stringify({
          propertyId: propUuid,
          code: opp.suggestedPromoCode,
          description: `Empty-Room Rescue (${opp.startDate} to ${opp.endDate})`,
          discountType: "percent",
          discountValue: opp.suggestedDiscountPct,
          validFrom: opp.startDate,
          validTo: opp.endDate,
          maxUses: Math.max(5, opp.emptyRoomNights),
        }),
      });
      setLaunched((prev) => ({ ...prev, [opp.suggestedPromoCode]: true }));
      setNotice(
        `Promo code ${opp.suggestedPromoCode} (${opp.suggestedDiscountPct}% OFF) is now LIVE on your 0% Direct Booking Engine! Click Share on WhatsApp to promote it.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create promo code";
      // If promo code already exists, still allow sharing!
      if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exists")) {
        setLaunched((prev) => ({ ...prev, [opp.suggestedPromoCode]: true }));
        setNotice(`Promo code ${opp.suggestedPromoCode} is already active — ready to share!`);
      } else {
        setNotice(msg);
      }
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-2.5 py-0.5 font-label text-[11px]">
              Auto-Revenue Rescue
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Empty-Room Rescue Radar (Next 14 Days)
            </h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Detects soft occupancy windows (&lt;40% full) and creates a 1-click direct flash deal to fill empty rooms at 0% commission
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-md bg-success-container/40 border border-success/30 px-3.5 py-2 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        {data.opportunities.map((opp) => {
          const isReady = Boolean(launched[opp.suggestedPromoCode]);
          return (
            <div
              key={opp.suggestedPromoCode}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-light-primary">
                    {opp.startDate} → {opp.endDate}
                  </span>
                  <span className="rounded-full bg-warning-container text-on-warning-container px-2 py-0.5 font-mono text-[11px]">
                    {opp.avgOccupancyPct}% full
                  </span>
                </div>
                <p className="font-label text-label-md text-light-on-surface">
                  {opp.emptyRoomNights} empty room-nights ({data.currencyCode}{" "}
                  {Math.round(opp.estimatedLostRevenue).toLocaleString()} unsold)
                </p>
                <p className="font-body text-xs text-light-on-surface-variant">
                  Suggested flash code: <strong className="font-mono">{opp.suggestedPromoCode}</strong> ({opp.suggestedDiscountPct}% OFF)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canManageRooms && !isReady && (
                  <button
                    type="button"
                    disabled={busyCode === opp.suggestedPromoCode}
                    onClick={() => handleLaunchRescue(opp)}
                    className="flex-1 rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
                  >
                    {busyCode === opp.suggestedPromoCode ? "Creating..." : `Launch ${opp.suggestedDiscountPct}% Deal`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    openWhatsAppLink(
                      "",
                      buildEmptyRoomRescueMessage({
                        propertyName: data.propertyName,
                        startDate: opp.startDate,
                        endDate: opp.endDate,
                        discountPct: opp.suggestedDiscountPct,
                        promoCode: opp.suggestedPromoCode,
                        propertySlug: data.propertySlug,
                      })
                    )
                  }
                  className="flex-1 rounded border border-light-primary text-light-primary px-3 py-1.5 font-label text-label-sm hover:bg-light-primary-container/30"
                >
                  {isReady ? "Share on WhatsApp ✓" : "WhatsApp Offer"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function HolidayPricingRadarPanel({
  existingPlans = [],
  onRateCreated,
}: {
  existingPlans?: Array<{ id: string; name: string; startDate: string; endDate: string }>;
  onRateCreated?: () => void;
}) {
  const { activeProperty, hasPermission } = useBackend();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [createdIds, setCreatedIds] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const canManage = hasPermission("rooms:manage");
  const today = activeProperty?.businessDate || new Date().toISOString().slice(0, 10);
  const events = getUpcomingPeakHolidays(today, 120, activeProperty?.country, activeProperty?.currencyCode);

  if (events.length === 0) return null;

  const findExistingPlanId = (ev: PeakHolidayEvent, key: string): string | null => {
    if (createdIds[key]) return createdIds[key];
    const match = existingPlans.find(
      (p) => p.startDate === ev.date && p.name.toLowerCase().includes(ev.name.toLowerCase())
    );
    return match ? match.id : null;
  };

  const handleApplyPeak = async (ev: PeakHolidayEvent) => {
    if (!activeProperty?.uuid) return;
    const key = `${ev.date}-${ev.name}`;
    setBusyKey(key);
    setNotice(null);
    try {
      const created = await apiFetch<{ id?: string }>("/rate-plans", {
        method: "POST",
        propertyId: activeProperty.uuid,
        body: JSON.stringify({
          propertyId: activeProperty.uuid,
          name: `${ev.name} Peak (+${ev.suggestedUpliftPct}%)`,
          startDate: ev.date,
          endDate: ev.endDate || ev.date,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          modifierType: "percent",
          modifierValue: ev.suggestedUpliftPct,
          minNights: 1,
          priority: 25,
        }),
      });
      if (created?.id) {
        setCreatedIds((prev) => ({ ...prev, [key]: created.id as string }));
      }
      setNotice(`Applied +${ev.suggestedUpliftPct}% peak rate surge for ${ev.name} (${ev.date}). Click Cancel Surge anytime to undo.`);
      onRateCreated?.();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not apply peak rate plan");
    } finally {
      setBusyKey(null);
    }
  };

  const handleCancelPeak = async (ev: PeakHolidayEvent, planId: string) => {
    const key = `${ev.date}-${ev.name}`;
    setBusyKey(key);
    setNotice(null);
    try {
      await apiFetch(`/rate-plans/${planId}`, { method: "DELETE" });
      setCreatedIds((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setNotice(`Cancelled peak rate surge for ${ev.name} (${ev.date}).`);
      onRateCreated?.();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not cancel peak rate plan");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg space-y-4">
      <div className="border-b border-light-outline-variant pb-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-warning-container text-on-warning-container px-2.5 py-0.5 font-label text-[11px]">
            Local Peak Pricing Radar
          </span>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Upcoming High-Demand Holidays &amp; Poya Weekends
          </h2>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Apply a seasonal rate surge (+%) for peak Poya &amp; holiday dates in 1 click — or cancel/remove it anytime
        </p>
      </div>

      {notice && (
        <div className="rounded-md bg-success-container/40 border border-success/30 px-3.5 py-2 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
        {events.map((ev) => {
          const key = `${ev.date}-${ev.name}`;
          const activePlanId = findExistingPlanId(ev, key);
          return (
            <div
              key={key}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-3.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-warning-container text-on-warning-container px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                    {ev.tag}
                  </span>
                  <span className="font-mono text-xs text-light-on-surface-variant">
                    {ev.date}
                    {ev.endDate ? ` – ${ev.endDate.slice(5)}` : ""}
                  </span>
                </div>
                <p className="font-label text-label-md text-light-on-surface truncate mt-1">{ev.name}</p>
              </div>
              {canManage &&
                (activePlanId ? (
                  <button
                    type="button"
                    disabled={busyKey === key}
                    onClick={() => handleCancelPeak(ev, activePlanId)}
                    className="shrink-0 rounded border border-light-error/50 bg-light-error-container/50 text-light-on-error-container px-2.5 py-1.5 font-label text-xs hover:opacity-90 disabled:opacity-50"
                  >
                    {busyKey === key ? "..." : "Cancel Surge"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyKey === key}
                    onClick={() => handleApplyPeak(ev)}
                    className="shrink-0 rounded bg-light-primary text-light-on-primary px-2.5 py-1.5 font-label text-xs hover:opacity-95 disabled:opacity-50"
                  >
                    {busyKey === key ? "..." : `+${ev.suggestedUpliftPct}% Surge`}
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
