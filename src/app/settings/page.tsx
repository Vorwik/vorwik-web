"use client";

import React, { useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { apiFetch } from "@/lib/api";

interface PropertyConfig {
  id: string;
  checkInTime: string;
  checkOutTime: string;
  currency: string;
  vatRate: string;
  cityTax: string;
  channelSync: boolean;
  autoAssignHk: boolean;
}

export default function SettingsPage() {
  const { selectedProperty } = useAppContext();
  const { status: syncStatus, apiBaseUrl } = useBackend();
  const { data: liveProperties, isLive } = useServiceData<PropertyConfig[]>("/properties", []);

  const [checkInTime, setCheckInTime] = useState("15:00");
  const [checkOutTime, setCheckOutTime] = useState("11:00");
  const [currency, setCurrency] = useState("USD ($)");
  const [cityTax, setCityTax] = useState("3.50");
  const [vatRate, setVatRate] = useState("3.8");
  const [autoAssignHk, setAutoAssignHk] = useState(true);
  const [channelSync, setChannelSync] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const match = liveProperties.find((p) => p.id === selectedProperty.id);
    if (match) {
      setCheckInTime(match.checkInTime);
      setCheckOutTime(match.checkOutTime);
      setCurrency(match.currency);
      setCityTax(match.cityTax);
      setVatRate(match.vatRate);
      setAutoAssignHk(match.autoAssignHk);
      setChannelSync(match.channelSync);
    }
  }, [liveProperties, selectedProperty.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLive) {
      await apiFetch(`/properties/${selectedProperty.id}/settings`, {
        method: "PUT",
        body: JSON.stringify({
          checkInTime,
          checkOutTime,
          currency,
          vatRate,
          cityTax,
          channelSync,
          autoAssignHk,
        }),
      });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Property &amp; System Settings
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Configure operational hours, hospitality taxes, and microservice integrations for{" "}
            {selectedProperty.name}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {saved ? "check" : "save"}
          </span>
          <span>{saved ? "Settings Saved" : "Save Configuration"}</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
        {/* Operational Policies */}
        <section className="lg:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="border-b border-light-outline-variant pb-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Property Profile &amp; Policies
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Standard arrival, departure, and billing parameters
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Property Name
              </span>
              <input
                readOnly
                value={selectedProperty.name}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Location &amp; Inventory
              </span>
              <input
                readOnly
                value={`${selectedProperty.city} · ${selectedProperty.roomsCount} rooms`}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Standard Check-In
              </span>
              <input
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Standard Check-Out
              </span>
              <input
                type="time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-2 border-t border-light-outline-variant">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Billing Currency
              </span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option>USD ($)</option>
                <option>CHF (Fr.)</option>
                <option>EUR (€)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Hospitality VAT (%)
              </span>
              <input
                value={vatRate}
                onChange={(e) => setVatRate(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                City Tax / Night
              </span>
              <input
                value={cityTax}
                onChange={(e) => setCityTax(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
              />
            </label>
          </div>
        </section>

        {/* Microservices Gateway & Integrations */}
        <section className="lg:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="border-b border-light-outline-variant pb-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Integrations &amp; Platform Stack
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              API Gateway, PostgreSQL 16, Redis, and Redpanda event bus
            </p>
          </header>

          <div className="divide-y divide-light-outline-variant">
            <div className="py-3 flex items-center justify-between gap-gutter-sm">
              <div className="min-w-0">
                <p className="font-label text-label-md text-light-on-surface">
                  FastAPI Microservices Gateway
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                  {apiBaseUrl}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  PostgreSQL 16 + Redis + Redpanda + Celery
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                  syncStatus === "live"
                    ? "bg-success-container text-on-success-container"
                    : "bg-warning-container text-on-warning-container"
                }`}
              >
                {syncStatus === "live" ? "Live Auth" : "Demo Mode"}
              </span>
            </div>

            <label className="py-3 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-label text-label-md text-light-on-surface">
                  Real-Time OTA Channel Sync
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Booking.com, Expedia, and Direct Web engine
                </p>
              </div>
              <input
                type="checkbox"
                checked={channelSync}
                onChange={(e) => setChannelSync(e.target.checked)}
                className="rounded border-light-outline text-light-primary focus:ring-accent"
              />
            </label>

            <label className="py-3 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-label text-label-md text-light-on-surface">
                  Auto-Queue Turnover on Check-Out
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Flag room as Dirty immediately when guest departs
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoAssignHk}
                onChange={(e) => setAutoAssignHk(e.target.checked)}
                className="rounded border-light-outline text-light-primary focus:ring-accent"
              />
            </label>

            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="font-label text-label-md text-light-on-surface">
                  POS &amp; Payment Gateway
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Tokenized provider webhooks (zero PAN/CVV stored)
                </p>
              </div>
              <span className="rounded-full bg-success-container text-on-success-container px-2.5 py-0.5 font-label text-label-sm">
                Configured
              </span>
            </div>
          </div>
        </section>
      </form>
    </>
  );
}
