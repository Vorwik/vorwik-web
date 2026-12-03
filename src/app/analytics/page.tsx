"use client";

import React, { useState } from "react";

type DateRangeKey = "30d" | "90d" | "ytd";

interface AnalyticsSnapshot {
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
  roomTypes: { name: string; revenue: string; widthClass: string; colorClass: string }[];
  channels: { name: string; value: string; highlight?: boolean }[];
}

const ANALYTICS_DATA: Record<DateRangeKey, AnalyticsSnapshot> = {
  "30d": {
    periodSubtitle: "Nov 01 – Nov 30, 2026 · Trailing 30-day operational benchmark",
    occupancyLabel: "30D Occupancy",
    occupancyValue: "82.4%",
    occupancyDelta: "+3.1%",
    revenueValue: "$816,400",
    revenueDelta: "+7.4%",
    adrRevpar: "$254 / $209",
    adrDelta: "+$9.20",
    alosValue: "3.2 nights",
    cancelLabel: "3.4% cancel",
    roomTypes: [
      { name: "Deluxe King (48 rms)", revenue: "$312,800 · 38%", widthClass: "w-2/5", colorClass: "bg-light-primary" },
      { name: "Harbor & Junior Suites (22 rms)", revenue: "$244,920 · 30%", widthClass: "w-1/3", colorClass: "bg-accent" },
      { name: "Superior Twin (36 rms)", revenue: "$163,280 · 20%", widthClass: "w-1/5", colorClass: "bg-light-secondary" },
      { name: "Standard Queen (24 rms)", revenue: "$95,400 · 12%", widthClass: "w-1/12", colorClass: "bg-light-outline" },
    ],
    channels: [
      { name: "Direct Web & Desk", value: "38% · $310,230", highlight: true },
      { name: "Booking.com", value: "29% · $236,756" },
      { name: "Corporate Contracts", value: "21% · $171,444" },
      { name: "Expedia Group", value: "12% · $97,970" },
    ],
  },
  "90d": {
    periodSubtitle: "Sep 01 – Nov 30, 2026 · Trailing 90-day operational benchmark",
    occupancyLabel: "90D Occupancy",
    occupancyValue: "84.9%",
    occupancyDelta: "+4.6%",
    revenueValue: "$2,542,800",
    revenueDelta: "+9.1%",
    adrRevpar: "$262 / $222",
    adrDelta: "+$12.40",
    alosValue: "3.4 nights",
    cancelLabel: "3.1% cancel",
    roomTypes: [
      { name: "Deluxe King (48 rms)", revenue: "$966,264 · 38%", widthClass: "w-2/5", colorClass: "bg-light-primary" },
      { name: "Harbor & Junior Suites (22 rms)", revenue: "$788,268 · 31%", widthClass: "w-1/3", colorClass: "bg-accent" },
      { name: "Superior Twin (36 rms)", revenue: "$483,132 · 19%", widthClass: "w-1/5", colorClass: "bg-light-secondary" },
      { name: "Standard Queen (24 rms)", revenue: "$305,136 · 12%", widthClass: "w-1/12", colorClass: "bg-light-outline" },
    ],
    channels: [
      { name: "Direct Web & Desk", value: "40% · $1,017,120", highlight: true },
      { name: "Booking.com", value: "27% · $686,556" },
      { name: "Corporate Contracts", value: "22% · $559,416" },
      { name: "Expedia Group", value: "11% · $279,708" },
    ],
  },
  ytd: {
    periodSubtitle: "Jan 01 – Dec 01, 2026 · Year-to-date operational benchmark",
    occupancyLabel: "YTD Occupancy",
    occupancyValue: "81.2%",
    occupancyDelta: "+2.8%",
    revenueValue: "$9,184,500",
    revenueDelta: "+6.9%",
    adrRevpar: "$251 / $204",
    adrDelta: "+$8.10",
    alosValue: "3.1 nights",
    cancelLabel: "3.6% cancel",
    roomTypes: [
      { name: "Deluxe King (48 rms)", revenue: "$3,490,110 · 38%", widthClass: "w-2/5", colorClass: "bg-light-primary" },
      { name: "Harbor & Junior Suites (22 rms)", revenue: "$2,755,350 · 30%", widthClass: "w-1/3", colorClass: "bg-accent" },
      { name: "Superior Twin (36 rms)", revenue: "$1,836,900 · 20%", widthClass: "w-1/5", colorClass: "bg-light-secondary" },
      { name: "Standard Queen (24 rms)", revenue: "$1,102,140 · 12%", widthClass: "w-1/12", colorClass: "bg-light-outline" },
    ],
    channels: [
      { name: "Direct Web & Desk", value: "39% · $3,581,955", highlight: true },
      { name: "Booking.com", value: "28% · $2,571,660" },
      { name: "Corporate Contracts", value: "21% · $1,928,745" },
      { name: "Expedia Group", value: "12% · $1,102,140" },
    ],
  },
};

export default function AnalyticsPage() {
  const [range, setRange] = useState<DateRangeKey>("30d");
  const data = ANALYTICS_DATA[range];

  const handleExport = () => {
    const csv = [
      ["Metric", "Value"],
      [data.occupancyLabel, data.occupancyValue],
      ["Total Revenue", data.revenueValue],
      ["ADR / RevPAR", data.adrRevpar],
      ["Avg Length of Stay", data.alosValue],
      ...data.channels.map((c) => [c.name, c.value]),
    ]
      .map((r) => r.join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vorvik-analytics-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Reports &amp; Performance Analytics
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {data.periodSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <select
            aria-label="Date range"
            value={range}
            onChange={(e) => setRange(e.target.value as DateRangeKey)}
            className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface"
          >
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="ytd">Year to Date</option>
          </select>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant px-gutter-md py-2 font-label text-label-md hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span>Export PDF / CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Analytics KPIs */}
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
              Total Revenue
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
            <span className="font-label text-label-sm text-success tabular-nums">
              {data.adrDelta}
            </span>
          </div>
          <p className="font-display text-display-lg text-light-on-surface tabular-nums">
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

      {/* Room Type Revenue & Booking Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
        <section className="lg:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Revenue by Room Type
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Gross room revenue contribution
            </p>
          </header>
          <div className="flex flex-col gap-gutter-md">
            {data.roomTypes.map((rt) => (
              <div key={rt.name} className="flex flex-col gap-1">
                <div className="flex justify-between font-label text-label-md">
                  <span>{rt.name}</span>
                  <span className="font-mono tabular-nums">{rt.revenue}</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-light-surface-container-low overflow-hidden">
                  <div className={`h-full rounded-full ${rt.colorClass} ${rt.widthClass}`} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Booking Channels
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Reservation share &amp; cancellation rate
            </p>
          </header>
          <div className="divide-y divide-light-outline-variant">
            {data.channels.map((ch) => (
              <div key={ch.name} className="py-3 flex items-center justify-between">
                <span className="font-body text-body-md">{ch.name}</span>
                <span
                  className={`font-mono text-mono-sm tabular-nums ${
                    ch.highlight ? "text-light-primary" : "text-light-on-surface"
                  }`}
                >
                  {ch.value}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
