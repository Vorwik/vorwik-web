"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import {
  type FnbStation,
  type FnbTicket,
  playFnbAlertChime,
  useFnbRealtime,
} from "@/lib/fnbRealtime";

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

function ticketBadgeStyle(status: string, isDelayed: boolean) {
  if (isDelayed && status !== "READY" && status !== "SERVED") {
    return "bg-red-100 text-red-900 border-red-300";
  }
  switch (status) {
    case "NEW":
      return "bg-blue-100 text-blue-900 border-blue-300";
    case "ACKNOWLEDGED":
      return "bg-indigo-100 text-indigo-900 border-indigo-300";
    case "PREPARING":
      return "bg-amber-100 text-amber-950 border-amber-300";
    case "PARTIALLY_READY":
      return "bg-teal-100 text-teal-900 border-teal-300";
    case "READY":
      return "bg-emerald-100 text-emerald-950 border-emerald-400";
    case "SERVED":
      return "bg-slate-200 text-slate-700 border-slate-300";
    case "CANCELLED":
      return "bg-rose-100 text-rose-800 border-rose-300";
    default:
      return "bg-slate-100 text-slate-700 border-slate-300";
  }
}

export function FnbDisplayBoard({
  ticketKind,
  title,
  subtitle,
}: {
  ticketKind: "KOT" | "BOT";
  title: string;
  subtitle: string;
}) {
  const { selectedProperty } = useAppContext();
  const propId = selectedProperty.uuid;

  const [tickets, setTickets] = useState<FnbTicket[]>([]);
  const [stations, setStations] = useState<FnbStation[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string>("");
  const [includeCompleted, setIncludeCompleted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [alertBanner, setAlertBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(0);

  // Local 1s timer so elapsed counters tick smoothly on display monitors
  useEffect(() => {
    const id = setInterval(() => setNowTick((x) => x + 1), 5000);
    return () => clearInterval(id);
  }, []);

  const loadBoard = useCallback(async () => {
    if (!propId) return;
    const qs = new URLSearchParams({
      ticket_kind: ticketKind,
      include_completed: includeCompleted ? "true" : "false",
    });
    if (selectedStationId) qs.set("station_id", selectedStationId);
    const [tRes, sRes] = await Promise.allSettled([
      apiFetch<FnbTicket[]>(`/fnb/tickets?${qs.toString()}`, { propertyId: propId }),
      apiFetch<FnbStation[]>("/fnb/stations", { propertyId: propId }),
    ]);
    const errs: string[] = [];
    if (tRes.status === "fulfilled") {
      setTickets(tRes.value);
    } else {
      errs.push(tRes.reason instanceof Error ? tRes.reason.message : "Failed to load tickets");
    }
    if (sRes.status === "fulfilled") {
      setStations(
        sRes.value.filter((s) =>
          ticketKind === "BOT" ? s.ticketPrefix === "BOT" || ["bar", "coffee"].includes(s.stationType) : s.ticketPrefix !== "BOT"
        )
      );
    } else {
      errs.push(sRes.reason instanceof Error ? sRes.reason.message : "Failed to load stations");
    }
    setError(errs.length > 0 ? Array.from(new Set(errs)).join(" · ") : null);
  }, [propId, ticketKind, selectedStationId, includeCompleted]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  const { connected } = useFnbRealtime({
    enabled: Boolean(propId),
    propertyId: propId,
    onEvents: (events) => {
      const relevant = events.filter((e) => {
        if (e.eventType === "ticket.created" && e.payload?.ticketKind === ticketKind) return true;
        return ["ticket.updated", "item.updated", "order.updated"].includes(e.eventType);
      });
      if (relevant.length > 0) {
        const newTicket = events.find(
          (e) => e.eventType === "ticket.created" && e.payload?.ticketKind === ticketKind
        );
        if (newTicket) {
          if (soundEnabled) playFnbAlertChime(ticketKind === "BOT" ? "bot" : "kot");
          setAlertBanner(
            `New ${ticketKind} ${String(newTicket.payload?.ticketNumber || "")} arrived for Order ${String(newTicket.payload?.orderNumber || "")}`
          );
          setTimeout(() => setAlertBanner(null), 6000);
        }
        void loadBoard();
      }
    },
  });

  const handleTransitionTicket = async (ticketId: string, nextStatus: string, notes?: string) => {
    setBusyId(ticketId);
    setError(null);
    try {
      await apiFetch(`/fnb/tickets/${encodeURIComponent(ticketId)}/status`, {
        method: "PATCH",
        propertyId: propId,
        body: JSON.stringify({ status: nextStatus, internalNotes: notes ?? null }),
      });
      await loadBoard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update ticket");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleItemReady = async (ticketId: string, ticketItemId: string, curStatus: string) => {
    setBusyId(ticketItemId);
    setError(null);
    const nextStatus = curStatus === "READY" ? "PREPARING" : "READY";
    try {
      await apiFetch(`/fnb/tickets/${encodeURIComponent(ticketId)}/items/${encodeURIComponent(ticketItemId)}`, {
        method: "PATCH",
        propertyId: propId,
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadBoard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update item");
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = useMemo(
    () => tickets.filter((t) => ["NEW", "ACKNOWLEDGED", "PREPARING", "PARTIALLY_READY"].includes(t.ticketStatus)).length,
    [tickets]
  );

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-headline text-headline-sm">{title}</h1>
            <span className="rounded-full bg-light-primary text-light-on-primary px-3 py-0.5 font-mono text-xs font-bold">
              {pendingCount} Active
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-mono border ${
                connected ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {connected ? "● REALTIME SYNC" : "↻ RECONNECTING"}
            </span>
          </div>
          <p className="text-body-sm text-light-on-surface-variant">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedStationId}
            onChange={(e) => setSelectedStationId(e.target.value)}
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-sm font-medium"
          >
            <option value="">All {ticketKind} Stations ({stations.length})</option>
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
              soundEnabled
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            {soundEnabled ? "🔊 Sound Alerts ON" : "🔇 Sound Muted"}
          </button>

          <button
            type="button"
            onClick={() => setIncludeCompleted((v) => !v)}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
              includeCompleted
                ? "bg-light-primary text-light-on-primary border-light-primary"
                : "bg-light-surface-container-low border-light-outline-variant"
            }`}
          >
            {includeCompleted ? "Showing Completed" : "Show History / Recall"}
          </button>

          <button
            type="button"
            onClick={() => void loadBoard()}
            className="rounded-lg border border-light-outline-variant px-3 py-2 text-xs font-semibold hover:bg-light-surface-container-low"
          >
            Refresh
          </button>
        </div>
      </div>

      {alertBanner && (
        <div className="rounded-xl border-2 border-blue-500 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-950 animate-pulse">
          🔔 {alertBanner}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-900">{error}</div>
      )}

      {/* High-Visibility Ticket Grid */}
      {tickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-12 text-center text-light-on-surface-variant">
          No {ticketKind} tickets waiting right now. New orders sent to {ticketKind} stations appear here immediately.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4" data-tick={nowTick}>
          {tickets.map((t) => {
            const elapsedDisplay = formatElapsed(t.elapsedSeconds);
            return (
              <div
                key={t.id}
                className={`rounded-xl border-2 flex flex-col justify-between bg-light-surface-container-lowest shadow-sm overflow-hidden ${
                  t.isDelayed && t.ticketStatus !== "READY" && t.ticketStatus !== "SERVED"
                    ? "border-red-500"
                    : t.ticketStatus === "READY"
                    ? "border-emerald-500"
                    : t.ticketStatus === "NEW"
                    ? "border-blue-500"
                    : "border-light-outline-variant"
                }`}
              >
                {/* Ticket Header */}
                <div>
                  <div className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-lg font-bold text-light-on-surface">
                          {t.ticketNumber}
                        </span>
                        {t.isAddendum && (
                          <span className="rounded bg-purple-100 text-purple-900 px-1.5 py-0.5 text-[10px] font-bold">
                            ADD-ON
                          </span>
                        )}
                        {t.priority !== "normal" && (
                          <span className="rounded bg-rose-600 text-white px-1.5 py-0.5 text-[10px] font-bold uppercase">
                            {t.priority}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-light-on-surface mt-0.5">
                        {t.tableLabel || t.roomNumber || t.orderType} · {t.orderNumber}
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant">
                        {t.stationName} · {t.outletName} · {t.source.toUpperCase()}
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ticketBadgeStyle(
                          t.ticketStatus,
                          t.isDelayed
                        )}`}
                      >
                        {t.ticketStatus}
                      </span>
                      <div
                        className={`font-mono text-xs mt-1 font-semibold ${
                          t.isDelayed ? "text-red-600" : "text-light-on-surface-variant"
                        }`}
                      >
                        ⏱ {elapsedDisplay} {t.isDelayed ? "DELAYED" : ""}
                      </div>
                    </div>
                  </div>

                  {t.orderNotes && (
                    <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs font-medium text-amber-950">
                      Note: {t.orderNotes}
                    </div>
                  )}

                  {/* Interactive Item List */}
                  <div className="divide-y divide-light-outline-variant">
                    {t.items.map((item) => {
                      const isDone = item.status === "READY" || item.status === "SERVED";
                      const isVoid = item.status === "CANCELLED";
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={busyId === item.id || isVoid}
                          onClick={() => void handleToggleItemReady(t.id, item.id, item.status)}
                          className={`w-full text-left px-4 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                            isVoid
                              ? "bg-rose-50/70 opacity-65 line-through"
                              : isDone
                              ? "bg-emerald-50/70"
                              : "hover:bg-light-surface-container-low"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-base font-bold text-light-primary">
                                {item.quantity}×
                              </span>
                              <span className="text-sm font-semibold text-light-on-surface">
                                {item.name}
                                {item.variantName ? ` (${item.variantName})` : ""}
                              </span>
                            </div>
                            {item.modifiers.length > 0 && (
                              <div className="text-xs text-light-on-surface-variant pl-6">
                                + {item.modifiers.map((m) => m.name).join(", ")}
                              </div>
                            )}
                            {item.prepNotes && (
                              <div className="text-xs font-medium text-amber-800 pl-6">
                                ↳ {item.prepNotes}
                              </div>
                            )}
                          </div>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              isVoid
                                ? "bg-rose-200 text-rose-900"
                                : isDone
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-200 text-slate-800"
                            }`}
                          >
                            {item.status}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="p-3 border-t border-light-outline-variant bg-light-surface-container-low flex flex-wrap gap-2">
                  {t.ticketStatus === "NEW" && (
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => void handleTransitionTicket(t.id, "PREPARING")}
                      className="flex-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white py-2 px-3 text-xs font-bold"
                    >
                      Start Preparing
                    </button>
                  )}
                  {(t.ticketStatus === "ACKNOWLEDGED" ||
                    t.ticketStatus === "PREPARING" ||
                    t.ticketStatus === "PARTIALLY_READY" ||
                    t.ticketStatus === "NEW") && (
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => void handleTransitionTicket(t.id, "READY")}
                      className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-3 text-xs font-bold"
                    >
                      Mark {ticketKind} Ready
                    </button>
                  )}
                  {t.ticketStatus === "READY" && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => void handleTransitionTicket(t.id, "SERVED")}
                        className="flex-1 rounded-lg bg-light-primary text-light-on-primary py-2 px-3 text-xs font-bold"
                      >
                        Mark Served
                      </button>
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => void handleTransitionTicket(t.id, "PREPARING", "Recalled to station")}
                        className="rounded-lg border border-amber-400 bg-amber-50 text-amber-900 py-2 px-3 text-xs font-bold"
                      >
                        Recall
                      </button>
                    </>
                  )}
                  {t.ticketStatus === "SERVED" && (
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => void handleTransitionTicket(t.id, "READY", "Recalled from completed")}
                      className="w-full rounded-lg border border-slate-300 bg-white py-1.5 px-3 text-xs font-semibold"
                    >
                      Recall Ticket
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
