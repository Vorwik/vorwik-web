"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { collectSettledErrors, type FnbOrder, type FnbOutlet, useFnbRealtime } from "@/lib/fnbRealtime";

interface FnbDashboardPayload {
  currency: string;
  kpis: {
    todayRevenue: number;
    totalRevenue: number;
    activeOrders: number;
    billRequests: number;
    roomServiceRevenue: number;
    kotPending: number;
    botPending: number;
    readyForPickup: number;
    totalTables: number;
    occupiedTables: number;
    lowStockCount: number;
  };
}

export default function FnbDashboardPage() {
  const { selectedProperty } = useAppContext();
  const propId = selectedProperty.uuid;

  const [dash, setDash] = useState<FnbDashboardPayload | null>(null);
  const [outlets, setOutlets] = useState<FnbOutlet[]>([]);
  const [orders, setOrders] = useState<FnbOrder[]>([]);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!propId) return;
    const results = await Promise.allSettled([
      apiFetch<FnbDashboardPayload>("/fnb/dashboard", { propertyId: propId }),
      apiFetch<FnbOutlet[]>("/fnb/outlets", { propertyId: propId }),
      apiFetch<FnbOrder[]>("/fnb/orders?limit=12", { propertyId: propId }),
    ]);
    const [dR, outR, ordR] = results;
    if (dR.status === "fulfilled") setDash(dR.value);
    if (outR.status === "fulfilled") setOutlets(outR.value);
    if (ordR.status === "fulfilled") setOrders(ordR.value);
    setError(collectSettledErrors(results, "Could not load F&B dashboard"));
  }, [propId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const { connected } = useFnbRealtime({
    enabled: Boolean(propId),
    propertyId: propId,
    onEvents: () => void loadAll(),
  });

  const handleBootstrap = async () => {
    setBootstrapping(true);
    setError(null);
    try {
      const res = await apiFetch<{ status: string; outletsCreated?: number }>("/fnb/bootstrap", {
        method: "POST",
        propertyId: propId,
      });
      setNotice(
        res.status === "bootstrapped"
          ? "Starter Outlets (Main Restaurant, Lounge Bar, Room Service), KOT & BOT Stations, Tables T1–T6, and Cash Register initialized!"
          : "Outlets are already configured."
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to initialize starter outlets");
    } finally {
      setBootstrapping(false);
    }
  };

  const curr = dash?.currency || selectedProperty.currencyCode || "USD";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-headline text-headline-sm">F&amp;B Operations Command Center</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-mono border ${
                connected ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {connected ? "● LIVE F&B SYNC" : "↻ SYNCING"}
            </span>
          </div>
          <p className="text-body-md text-light-on-surface-variant">
            Multi-outlet restaurant, bar, poolside, room service, KOT/BOT preparation &amp; guest QR commerce for {selectedProperty.name}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/fnb/pos"
            className="rounded-lg bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md hover:opacity-95"
          >
            + Open Waiter POS
          </Link>
          <Link
            href="/fnb/kot"
            className="rounded-lg border border-amber-300 bg-amber-50 text-amber-950 px-3.5 py-2 font-label text-label-md"
          >
            Kitchen KOT ({dash?.kpis.kotPending ?? 0})
          </Link>
          <Link
            href="/fnb/bot"
            className="rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-950 px-3.5 py-2 font-label text-label-md"
          >
            Bar BOT ({dash?.kpis.botPending ?? 0})
          </Link>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-950">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-900">
          {error}
        </div>
      )}

      {outlets.length === 0 && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-title-md text-emerald-950">
              Initialize Property F&amp;B Outlets &amp; Stations
            </h2>
            <p className="text-body-sm text-emerald-900">
              Create your starter Main Restaurant, Main Bar &amp; Poolside, Room Service outlet, Kitchen KOT, Bar BOT, Tables T1–T6 with QR codes, and POS Cash Register in one click.
            </p>
          </div>
          <button
            type="button"
            disabled={bootstrapping}
            onClick={handleBootstrap}
            className="rounded-lg bg-light-primary text-light-on-primary px-5 py-2.5 font-label text-label-md disabled:opacity-50"
          >
            {bootstrapping ? "Initializing..." : "Bootstrap F&B Setup"}
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Today F&B Sales", value: `${curr} ${(dash?.kpis.todayRevenue ?? 0).toFixed(2)}`, sub: `All time ${curr} ${(dash?.kpis.totalRevenue ?? 0).toFixed(0)}` },
          { label: "Active Orders", value: String(dash?.kpis.activeOrders ?? 0), sub: `${dash?.kpis.billRequests ?? 0} bill requests` },
          { label: "Kitchen KOT Queue", value: String(dash?.kpis.kotPending ?? 0), sub: "Pending / Preparing" },
          { label: "Bar BOT Queue", value: String(dash?.kpis.botPending ?? 0), sub: `${dash?.kpis.readyForPickup ?? 0} ready pickup` },
          { label: "Tables Occupied", value: `${dash?.kpis.occupiedTables ?? 0}/${dash?.kpis.totalTables ?? 0}`, sub: "Floor plan status" },
          { label: "Low Stock Alerts", value: String(dash?.kpis.lowStockCount ?? 0), sub: "Ingredients <= par" },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4">
            <div className="text-xs text-light-on-surface-variant">{k.label}</div>
            <div className="font-mono text-xl font-bold text-light-on-surface mt-1">{k.value}</div>
            <div className="text-[11px] text-light-on-surface-variant mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Outlets & Live Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-md">Configured Outlets ({outlets.length})</h2>
            <Link href="/fnb/menu" className="text-xs font-semibold text-light-primary hover:underline">
              Configure Outlets &amp; Menus →
            </Link>
          </div>
          <div className="space-y-2">
            {outlets.map((o) => (
              <div key={o.id} className="rounded-lg border border-light-outline-variant p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm">{o.name}</div>
                  <div className="text-xs text-light-on-surface-variant">
                    {o.code} · {o.outletType} · {o.location || "Hotel"}
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] text-light-on-surface-variant">
                  <div>{o.itemCount} items · {o.tableCount} tbls</div>
                  <div>{o.stationCount} stations</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-md">Live Customer Orders</h2>
            <Link href="/fnb/orders" className="text-xs font-semibold text-light-primary hover:underline">
              Full Order Manager →
            </Link>
          </div>
          {orders.length === 0 ? (
            <p className="text-sm text-light-on-surface-variant py-6 text-center">No orders yet today.</p>
          ) : (
            <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
              {orders.map((ord) => (
                <div key={ord.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm">{ord.orderNumber}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium">
                        {ord.tableLabel || ord.orderType}
                      </span>
                      <span className="rounded-full bg-indigo-50 text-indigo-800 px-2 py-0.5 text-[11px] font-semibold">
                        {ord.orderStatus}
                      </span>
                      <span className="rounded-full bg-emerald-50 text-emerald-800 px-2 py-0.5 text-[11px] font-mono">
                        {ord.paymentStatus}
                      </span>
                    </div>
                    <div className="text-xs text-light-on-surface-variant mt-1">
                      {ord.outletName} · {ord.tickets.map((t) => `${t.ticketNumber}:${t.ticketStatus}`).join(" | ")}
                    </div>
                  </div>
                  <div className="text-right font-mono text-sm font-bold">
                    {ord.currency} {ord.totalAmount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
