"use client";

import React, { useState } from "react";
import Link from "next/link";
import { type Reservation } from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";

type ChartRange = "7D" | "30D" | "90D";

interface BarPoint {
  label: string;
  valueLabel: string;
  heightClass: string;
  colorClass: string;
  isCurrent?: boolean;
}

const CHART_DATA: Record<ChartRange, BarPoint[]> = {
  "7D": [
    { label: "Wed 25", valueLabel: "$22.4k", heightClass: "h-28", colorClass: "bg-light-secondary-container" },
    { label: "Thu 26", valueLabel: "$24.1k", heightClass: "h-32", colorClass: "bg-light-secondary-container" },
    { label: "Fri 27", valueLabel: "$21.8k", heightClass: "h-24", colorClass: "bg-light-secondary-container" },
    { label: "Sat 28", valueLabel: "$26.9k", heightClass: "h-36", colorClass: "bg-light-secondary-container" },
    { label: "Sun 29", valueLabel: "$31.2k", heightClass: "h-44", colorClass: "bg-accent" },
    { label: "Mon 30", valueLabel: "$29.6k", heightClass: "h-40", colorClass: "bg-accent" },
    { label: "Tue 01", valueLabel: "$28.5k", heightClass: "h-36", colorClass: "bg-light-primary", isCurrent: true },
  ],
  "30D": [
    { label: "W1 Nov", valueLabel: "$168k", heightClass: "h-28", colorClass: "bg-light-secondary-container" },
    { label: "W2 Nov", valueLabel: "$184k", heightClass: "h-32", colorClass: "bg-light-secondary-container" },
    { label: "W3 Nov", valueLabel: "$192k", heightClass: "h-36", colorClass: "bg-light-secondary-container" },
    { label: "W4 Nov", valueLabel: "$206k", heightClass: "h-40", colorClass: "bg-accent" },
    { label: "Nov 28", valueLabel: "$214k", heightClass: "h-44", colorClass: "bg-accent" },
    { label: "Nov 30", valueLabel: "$198k", heightClass: "h-36", colorClass: "bg-accent" },
    { label: "Dec 01", valueLabel: "$210k", heightClass: "h-40", colorClass: "bg-light-primary", isCurrent: true },
  ],
  "90D": [
    { label: "Sep W1", valueLabel: "$190k", heightClass: "h-32", colorClass: "bg-light-secondary-container" },
    { label: "Sep W3", valueLabel: "$204k", heightClass: "h-36", colorClass: "bg-light-secondary-container" },
    { label: "Oct W1", valueLabel: "$218k", heightClass: "h-40", colorClass: "bg-light-secondary-container" },
    { label: "Oct W3", valueLabel: "$195k", heightClass: "h-32", colorClass: "bg-light-secondary-container" },
    { label: "Nov W1", valueLabel: "$226k", heightClass: "h-44", colorClass: "bg-accent" },
    { label: "Nov W3", valueLabel: "$212k", heightClass: "h-40", colorClass: "bg-accent" },
    { label: "Dec W1", valueLabel: "$220k", heightClass: "h-40", colorClass: "bg-light-primary", isCurrent: true },
  ],
};

function statusBadge(status: string) {
  switch (status) {
    case "Checked In":
      return "bg-success-container text-on-success-container";
    case "Arriving Today":
      return "bg-warning-container text-on-warning-container";
    default:
      return "bg-light-secondary-container text-light-on-secondary-container";
  }
}

export default function OverviewPage() {
  const { selectedProperty, globalSearch } = useAppContext();
  const { user, properties, selectProperty } = useBackend();
  const [chartRange, setChartRange] = useState<ChartRange>("7D");

  const { data: allReservations } = useServiceData<Reservation[]>("/reservations", []);

  const handlePropertyChange = (value: string) => {
    const match = properties.find((p) => p.slug === value || p.uuid === value);
    if (match) selectProperty(match);
  };

  const recentActivity = allReservations.slice(0, 4).filter((res) => {
    if (!globalSearch.trim()) return true;
    const q = globalSearch.toLowerCase();
    return (
      res.id.toLowerCase().includes(q) ||
      res.guestName.toLowerCase().includes(q) ||
      res.roomNumber.toLowerCase().includes(q) ||
      res.roomType.toLowerCase().includes(q)
    );
  });

  const activeCount = allReservations.length;
  const firstName = (user?.full_name || "Manager").split(" ")[0];
  const businessDateLabel = selectedProperty.businessDate
    ? new Date(`${selectedProperty.businessDate}T00:00:00`).toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "2-digit",
        year: "numeric",
      })
    : new Date().toLocaleDateString();
  const bars = CHART_DATA[chartRange];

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
        <div className="flex items-center gap-gutter-sm">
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
          <Link
            href="/reservations"
            className="inline-flex items-center justify-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90 transition-opacity duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>New Reservation</span>
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <section aria-label="Key property metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Occupancy Rate
            </h2>
            <span className="font-label text-label-sm text-success tabular-nums">+4.2%</span>
          </header>
          <div className="flex flex-col gap-0.5">
            <p className="font-display text-display-lg text-light-on-surface tabular-nums">84.6%</p>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              110 / 130 rooms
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
              18 / 14
            </p>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              6 pending check-in
            </span>
          </div>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Available Rooms
            </h2>
            <span className="font-label text-label-sm text-warning tabular-nums">3 OOO</span>
          </header>
          <div className="flex flex-col gap-0.5">
            <p className="font-display text-display-lg text-light-on-surface tabular-nums">20</p>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              14 clean · 6 dirty
            </span>
          </div>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Today&apos;s Revenue
            </h2>
            <span className="font-label text-label-sm text-success tabular-nums">+8.1%</span>
          </header>
          <div className="flex flex-col gap-0.5">
            <p className="font-display text-display-lg text-light-on-surface tabular-nums">
              $28,450
            </p>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {activeCount} active reservations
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
              $258.60
            </span>
          </div>
          <span className="rounded-full bg-success-container text-on-success-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
            +$11.40
          </span>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface-variant">RevPAR</span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              $218.80
            </span>
          </div>
          <span className="rounded-full bg-success-container text-on-success-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
            +6.4%
          </span>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Active Reservations
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {activeCount}
            </span>
          </div>
          <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
            38% Direct
          </span>
        </div>
      </section>

      {/* Revenue Chart & Quick Operations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
        <section className="lg:col-span-8 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Revenue &amp; Occupancy Trend
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Daily room &amp; ancillary revenue (USD)
              </p>
            </div>
            <div
              role="tablist"
              aria-label="Chart date range"
              className="inline-flex items-center gap-1 rounded bg-light-surface-container-low border border-light-outline-variant p-1 self-start"
            >
              {(["7D", "30D", "90D"] as ChartRange[]).map((range) => {
                const selected = chartRange === range;
                return (
                  <button
                    key={range}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setChartRange(range)}
                    className={`rounded-sm px-2.5 py-1 font-label text-label-sm transition-colors duration-state-change ${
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

          <div className="w-full pt-gutter-sm">
            <div className="grid grid-cols-7 gap-gutter-md items-end h-52 border-b border-light-outline-variant pb-gutter-sm">
              {bars.map((bar) => (
                <div key={bar.label} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span
                    className={`font-mono text-mono-sm tabular-nums ${
                      bar.isCurrent ? "text-light-primary" : "text-light-on-surface-variant"
                    }`}
                  >
                    {bar.valueLabel}
                  </span>
                  <div
                    className={`w-full max-w-[40px] rounded-t-sm transition-all duration-surface-enter ${bar.colorClass} ${bar.heightClass}`}
                  />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-gutter-md pt-gutter-sm text-center">
              {bars.map((bar) => (
                <span
                  key={bar.label}
                  className={`font-label text-label-sm ${
                    bar.isCurrent ? "text-light-on-surface" : "text-light-on-surface-variant"
                  }`}
                >
                  {bar.label}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Room Readiness Snapshot */}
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
                <span className="font-mono text-mono-sm text-success tabular-nums">82</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface">
                  Cleaning in Progress
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">18</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface">
                  Dirty (Turnovers)
                </span>
                <span className="font-mono text-mono-sm text-warning tabular-nums">27</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="font-body text-body-md text-light-on-surface">
                  Maintenance / OOO
                </span>
                <span className="font-mono text-mono-sm text-light-error tabular-nums">3</span>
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

      {/* Recent Reservation Activity */}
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
                const total = res.nights * res.nightlyRate + res.taxAmount;
                return (
                  <tr key={res.id} className="hover:bg-light-surface-container-low/60">
                    <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {res.id}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                      {res.guestName}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {res.roomNumber} · {res.roomType.replace(" Suite", "")}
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
                          res.overviewStatus
                        )}`}
                      >
                        {res.overviewStatus}
                      </span>
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                      ${total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
