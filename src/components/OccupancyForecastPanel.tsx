"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface ForecastDay {
  date: string;
  weekday: string;
  bookedRooms: number;
  totalRooms: number;
  occupancyPct: number;
  confirmedRevenue: number;
  recommendedAction: string;
  suggestedRate: number;
}

interface ForecastResponse {
  currencyCode: string;
  avgForecastOccupancyPct: number;
  confirmedProjectedRevenue: number;
  highDemandDays: number;
  forecast: ForecastDay[];
}

export function OccupancyForecastPanel() {
  const { selectedProperty } = useAppContext();
  const [data, setData] = useState<ForecastResponse | null>(null);

  useEffect(() => {
    const pq = selectedProperty.uuid ? `&property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    apiFetch<ForecastResponse>(`/analytics/forecast?days=14${pq}`)
      .then((res) => setData(res))
      .catch(() => setData(null));
  }, [selectedProperty.uuid]);

  if (!data || !data.forecast?.length) return null;
  const curr = data.currencyCode || selectedProperty.currencyCode || "USD";

  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface">
            14-Day AI Occupancy Forecast &amp; Smart Pricing Radar
          </h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Avg forecast occupancy <strong>{data.avgForecastOccupancyPct}%</strong> · Confirmed forward room revenue{" "}
            <strong>{curr} {data.confirmedProjectedRevenue.toFixed(0)}</strong>
            {data.highDemandDays > 0 ? ` · ${data.highDemandDays} high-demand peak day(s)` : ""}
          </p>
        </div>
        <Link href="/rates" className="font-label text-label-sm text-light-primary hover:underline">
          Adjust Rates on Matrix →
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
        {data.forecast.slice(0, 14).map((d) => {
          const isBoost = d.recommendedAction.startsWith("+15");
          const isPromo = d.recommendedAction.startsWith("-10");
          return (
            <div
              key={d.date}
              className={`rounded-lg border p-2.5 text-xs space-y-1 ${
                isBoost
                  ? "border-emerald-300 bg-emerald-50/70"
                  : isPromo
                    ? "border-amber-200 bg-amber-50/60"
                    : "border-light-outline-variant bg-light-surface-container-low/60"
              }`}
            >
              <div className="flex justify-between font-mono text-[10px] text-light-on-surface-variant">
                <span>{d.weekday}</span>
                <span>{d.date.slice(5)}</span>
              </div>
              <div className="font-headline text-title-sm text-light-on-surface tabular-nums">
                {d.occupancyPct}%
              </div>
              <div className="text-[10px] text-light-on-surface-variant">
                {d.bookedRooms}/{d.totalRooms} rms
              </div>
              <div
                className={`text-[10px] font-semibold truncate ${
                  isBoost ? "text-emerald-900" : isPromo ? "text-amber-900" : "text-slate-600"
                }`}
                title={`${d.recommendedAction} (${curr} ${d.suggestedRate})`}
              >
                {d.recommendedAction}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
