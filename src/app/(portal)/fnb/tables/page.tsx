"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { type FnbOutlet, useFnbRealtime } from "@/lib/fnbRealtime";

interface DiningArea {
  id: string;
  outletId: string | null;
  name: string;
  floorLabel: string;
}

interface FloorTable {
  id: string;
  outletId: string | null;
  outletName: string;
  areaId: string | null;
  areaName: string;
  tableNumber: string;
  name: string;
  capacity: number;
  status: "AVAILABLE" | "OCCUPIED" | "RESERVED" | "BILL_REQUESTED" | "CLEANING" | "OUT_OF_SERVICE";
  activeOrderId: string | null;
  activeOrderNumber: string | null;
  activeOrderStatus: string | null;
  activeOrderBalance: number;
  activeGuestName: string;
  qrToken: string | null;
}

interface InHouseRoom {
  reservationCode: string;
  roomNumber: string;
  guestName: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  folioCode: string;
  folioBalance: number;
}

const TABLE_COLORS: Record<FloorTable["status"], string> = {
  AVAILABLE: "border-emerald-400 bg-emerald-50 text-emerald-950",
  OCCUPIED: "border-violet-400 bg-violet-50 text-violet-950",
  RESERVED: "border-blue-400 bg-blue-50 text-blue-950",
  BILL_REQUESTED: "border-amber-500 bg-amber-50 text-amber-950",
  CLEANING: "border-orange-400 bg-orange-50 text-orange-950",
  OUT_OF_SERVICE: "border-slate-400 bg-slate-200 text-slate-800",
};

export default function TablesAndRoomServicePage() {
  const { selectedProperty } = useAppContext();
  const propId = selectedProperty.uuid;

  const [tab, setTab] = useState<"floor" | "room_service">("floor");
  const [outlets, setOutlets] = useState<FnbOutlet[]>([]);
  const [areas, setAreas] = useState<DiningArea[]>([]);
  const [tables, setTables] = useState<FloorTable[]>([]);
  const [inHouse, setInHouse] = useState<InHouseRoom[]>([]);
  const [outletId, setOutletId] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add Table Form
  const [newNum, setNewNum] = useState("");
  const [newCap, setNewCap] = useState("4");
  const [newAreaId, setNewAreaId] = useState("");

  const loadAll = useCallback(async () => {
    if (!propId) return;
    const results = await Promise.allSettled([
      apiFetch<FnbOutlet[]>("/fnb/outlets", { propertyId: propId }),
      apiFetch<DiningArea[]>("/fnb/dining-areas", { propertyId: propId }),
      apiFetch<FloorTable[]>(`/fnb/tables${outletId ? `?outlet_id=${encodeURIComponent(outletId)}` : ""}`, { propertyId: propId }),
      apiFetch<InHouseRoom[]>("/fnb/room-service/in-house", { propertyId: propId }),
    ]);
    const [outsR, arsR, tblsR, ihrR] = results;
    const errs: string[] = [];
    if (outsR.status === "fulfilled") {
      setOutlets(outsR.value);
      if (!outletId && outsR.value.length > 0) setOutletId(outsR.value[0].id);
    } else {
      errs.push(outsR.reason instanceof Error ? outsR.reason.message : "Failed to load outlets");
    }
    if (arsR.status === "fulfilled") {
      setAreas(arsR.value);
    } else {
      errs.push(arsR.reason instanceof Error ? arsR.reason.message : "Failed to load dining areas");
    }
    if (tblsR.status === "fulfilled") {
      setTables(tblsR.value);
    } else {
      errs.push(tblsR.reason instanceof Error ? tblsR.reason.message : "Failed to load tables");
    }
    if (ihrR.status === "fulfilled") {
      setInHouse(ihrR.value);
    } else {
      errs.push(ihrR.reason instanceof Error ? ihrR.reason.message : "Failed to load in-house rooms");
    }
    setError(errs.length > 0 ? Array.from(new Set(errs)).join(" · ") : null);
  }, [propId, outletId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useFnbRealtime({
    enabled: Boolean(propId),
    propertyId: propId,
    onEvents: (ev) => {
      if (ev.some((e) => e.eventType.startsWith("table.") || e.eventType.startsWith("order.") || e.eventType === "bill.requested")) {
        void loadAll();
      }
    },
  });

  const handleStatusChange = async (tableId: string, nextStatus: FloorTable["status"]) => {
    setError(null);
    try {
      await apiFetch(`/fnb/tables/${encodeURIComponent(tableId)}`, {
        method: "PATCH",
        propertyId: propId,
        body: JSON.stringify({ status: nextStatus }),
      });
      setToast(`Updated table status to ${nextStatus}`);
      await loadAll();
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update table");
    }
  };

  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNum.trim() || !outletId) return;
    setError(null);
    try {
      await apiFetch("/fnb/tables", {
        method: "POST",
        propertyId: propId,
        body: JSON.stringify({
          outletId,
          areaId: newAreaId || areas[0]?.id || null,
          tableNumber: newNum.trim(),
          capacity: Math.max(1, Number(newCap) || 4),
        }),
      });
      setNewNum("");
      setToast("Created table & generated QR ordering token.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add table");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-sm">Table Floor Plan &amp; In-Room Dining</h1>
          <p className="text-body-md text-light-on-surface-variant">
            Manage multi-area table statuses, active orders, QR codes, and Checked-In PMS room service integration.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("floor")}
            className={`rounded-lg px-4 py-2 text-xs font-bold border ${
              tab === "floor" ? "bg-light-primary text-white border-light-primary" : "bg-white border-light-outline-variant"
            }`}
          >
            Table Floor Plan ({tables.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("room_service")}
            className={`rounded-lg px-4 py-2 text-xs font-bold border ${
              tab === "room_service" ? "bg-light-primary text-white border-light-primary" : "bg-white border-light-outline-variant"
            }`}
          >
            In-House Rooms &amp; Folios ({inHouse.length})
          </button>
        </div>
      </div>

      {toast && <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-950">✓ {toast}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900">{error}</div>}

      {tab === "floor" ? (
        <>
          <form
            onSubmit={handleCreateTable}
            className="flex flex-wrap items-end gap-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span>Outlet</span>
              <select
                value={outletId}
                onChange={(e) => setOutletId(e.target.value)}
                className="rounded border border-light-outline-variant px-2.5 py-1.5"
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span>Table #</span>
              <input
                required
                placeholder="e.g. T7 or P1"
                value={newNum}
                onChange={(e) => setNewNum(e.target.value)}
                className="rounded border border-light-outline-variant px-2.5 py-1.5 w-28"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span>Seats</span>
              <input
                type="number"
                min={1}
                value={newCap}
                onChange={(e) => setNewCap(e.target.value)}
                className="rounded border border-light-outline-variant px-2.5 py-1.5 w-20 font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span>Area</span>
              <select
                value={newAreaId}
                onChange={(e) => setNewAreaId(e.target.value)}
                className="rounded border border-light-outline-variant px-2.5 py-1.5"
              >
                <option value="">Default Area</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.floorLabel})
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="rounded-lg bg-light-primary text-white px-4 py-2 font-semibold">
              + Add Table
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {tables.map((t) => (
              <div key={t.id} className={`rounded-xl border-2 p-4 space-y-3 ${TABLE_COLORS[t.status]}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-mono text-lg font-bold">{t.tableNumber}</div>
                    <div className="text-xs opacity-80">
                      {t.areaName} · {t.capacity} seats
                    </div>
                  </div>
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase">
                    {t.status}
                  </span>
                </div>

                {t.activeOrderNumber ? (
                  <div className="rounded-lg bg-white/80 p-2.5 text-xs space-y-0.5">
                    <div className="font-mono font-bold">
                      {t.activeOrderNumber} ({t.activeOrderStatus})
                    </div>
                    {t.activeGuestName && <div>Guest: {t.activeGuestName}</div>}
                    <div className="font-mono">Due: {selectedProperty.currencyCode} {t.activeOrderBalance.toFixed(2)}</div>
                  </div>
                ) : (
                  <div className="text-xs opacity-75">Ready to seat guests</div>
                )}

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <Link
                    href="/fnb/pos"
                    className="rounded bg-white px-2.5 py-1 font-bold shadow-sm hover:opacity-90"
                  >
                    Open POS
                  </Link>
                  {t.qrToken && (
                    <Link
                      href={`/fnb/qr/${encodeURIComponent(t.qrToken)}`}
                      target="_blank"
                      className="rounded bg-white/80 px-2.5 py-1 font-semibold underline"
                    >
                      Guest QR ↗
                    </Link>
                  )}
                  <select
                    value={t.status}
                    onChange={(e) => void handleStatusChange(t.id, e.target.value as FloorTable["status"])}
                    className="ml-auto rounded border bg-white px-1.5 py-0.5 text-[11px]"
                  >
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="RESERVED">RESERVED</option>
                    <option value="OCCUPIED">OCCUPIED</option>
                    <option value="BILL_REQUESTED">BILL_REQUESTED</option>
                    <option value="CLEANING">CLEANING</option>
                    <option value="OUT_OF_SERVICE">OUT_OF_SERVICE</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-3">
          <h2 className="font-headline text-title-md">Checked-In Rooms &amp; Active PMS Folios</h2>
          <p className="text-xs text-light-on-surface-variant">
            Room service orders placed from Waiter POS or Mobile connect directly to these active reservations and post charges to the guest folio.
          </p>
          {inHouse.length === 0 ? (
            <p className="py-8 text-center text-sm text-light-on-surface-variant">
              No Checked-In rooms at this property right now.
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant border rounded-lg">
              {inHouse.map((r) => (
                <div key={r.reservationCode} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-mono font-bold mr-2">Room {r.roomNumber}</span>
                    <span className="font-semibold">{r.guestName}</span>
                    <div className="text-xs text-light-on-surface-variant">
                      Reservation {r.reservationCode} · Folio {r.folioCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold">
                      Folio Bal: {selectedProperty.currencyCode} {r.folioBalance.toFixed(2)}
                    </span>
                    <Link
                      href="/fnb/pos"
                      className="rounded-lg bg-light-primary text-white px-3 py-1.5 text-xs font-bold"
                    >
                      New Room Service Order
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
