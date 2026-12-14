"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { EmeraldUpgradeAdBanner } from "@/components/PlanUpgradeBanner";
import { apiFetch } from "@/lib/api";
import { RoomPicker } from "@/components/RoomPicker";

interface ChannelConnection {
  id: string;
  roomNumber: string;
  channelName: string;
  channelLabel: string;
  providerType: string;
  label: string;
  exportToken: string;
  exportUrl: string;
  importUrl: string;
  lastSyncedAt: string | null;
  lastSyncStatus: string;
  lastSyncEvents: number;
  collisionCount: number;
  lastError: string;
  isActive: boolean;
}

interface RoomOption {
  number: string;
  type: string;
}

export function ChannelManagerPanel() {
  const { openSalesModal } = useAppContext();
  const { status: syncStatus, activeProperty, hasPermission, hasFeature, entitlements } = useBackend();
  const canManage = hasPermission("rooms:manage");
  const enabled = hasFeature("ota_ical_sync");
  const propUuid = activeProperty?.uuid;

  const [connections, setConnections] = useState<ChannelConnection[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [roomNumber, setRoomNumber] = useState("");
  const [channelName, setChannelName] = useState("booking_com");
  const [importUrl, setImportUrl] = useState("");

  const [busy, setBusy] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (syncStatus !== "live" || !propUuid || !enabled) return;
    try {
      const [chList, rmList] = await Promise.all([
        apiFetch<ChannelConnection[]>("/channels", { propertyId: propUuid }),
        apiFetch<RoomOption[]>("/rooms", { propertyId: propUuid }),
      ]);
      setConnections(chList);
      setRooms(rmList);
      if (rmList.length > 0 && !roomNumber) {
        setRoomNumber(rmList[0].number);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load OTA channels");
    }
  }, [syncStatus, propUuid, roomNumber]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!enabled) {
    return (
      <EmeraldUpgradeAdBanner
        tier="pro"
        featureName="Two-Way OTA iCal Channel Sync"
        currentPlan={entitlements?.packageName ?? "Starter"}
        compact
        description="Sync room calendars automatically across Booking.com, Airbnb, Vrbo, and Expedia with two-way .ics feeds and collision alerts."
        onRequestUpgrade={() => openSalesModal("Two-Way OTA iCal Channel Sync")}
      />
    );
  }

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNumber || !propUuid) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await apiFetch<ChannelConnection>("/channels", {
        method: "POST",
        propertyId: propUuid,
        body: JSON.stringify({
          propertyId: propUuid,
          roomNumber,
          channelName,
          providerType: "ical",
          importUrl: importUrl.trim(),
        }),
      });
      setImportUrl("");
      await loadData();
      setNotice(
        `Connected ${created.channelLabel} for ${created.roomNumber}. Copy the export .ics URL below and paste it into your ${created.channelLabel} calendar settings.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create OTA connection");
    } finally {
      setBusy(false);
    }
  };

  const handleSyncOne = async (conn: ChannelConnection) => {
    setSyncingId(conn.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        status: string;
        importedEvents: number;
        collisions: Array<{ externalDates: string; vorwikReservationCode: string }>;
      }>(`/channels/${conn.id}/sync`, { method: "POST" });
      await loadData();
      if (res.collisions.length > 0) {
        setNotice(
          `Synced ${conn.channelLabel} (${conn.roomNumber}): imported ${res.importedEvents} stay block(s) with ⚠️ ${res.collisions.length} overlap collision(s) detected — check Tape Chart!`
        );
      } else {
        setNotice(
          `Synced ${conn.channelLabel} (${conn.roomNumber}): ${res.importedEvents} external stay block(s) active on Tape Chart & Direct Booking Engine.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "iCal sync failed");
    } finally {
      setSyncingId(null);
    }
  };

  const handleSyncAll = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ syncedCount: number }>("/channels/sync-all", { method: "POST" });
      await loadData();
      setNotice(`Batch iCal sync completed across ${res.syncedCount} external channel feed(s).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch sync failed");
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async (conn: ChannelConnection) => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/channels/${conn.id}`, { method: "DELETE" });
      await loadData();
      setNotice(`Disconnected ${conn.channelLabel} from ${conn.roomNumber} and cleared its imported blocks.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disconnect channel");
    } finally {
      setBusy(false);
    }
  };

  const getPublicIcalUrl = (conn: ChannelConnection) => {
    if (conn.exportToken) {
      return `https://www.vorwik.com/ical/${conn.exportToken}.ics`;
    }
    const suffix = conn.exportUrl.split("/ical/")[1];
    return suffix ? `https://www.vorwik.com/ical/${suffix}` : conn.exportUrl;
  };

  const handleCopyExport = async (conn: ChannelConnection) => {
    try {
      await navigator.clipboard.writeText(getPublicIcalUrl(conn));
      setCopiedId(conn.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-light-outline-variant pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-light-primary text-light-on-primary px-2.5 py-0.5 font-label text-[11px]">
              $0 Two-Way iCal · RFC 5545
            </span>
            <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-2.5 py-0.5 font-label text-[11px]">
              Channex Webhook Ready
            </span>
          </div>
          <h2 className="font-headline text-headline-md text-light-on-surface mt-1">
            OTA Channel Manager &amp; Calendar Sync
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Prevent double-bookings with Booking.com, Airbnb, Vrbo, Expedia &amp; Google Calendar. Export VORWIK rooms as zero-PII `.ics` feeds and import external OTA bookings onto your Tape Chart &amp; Direct Booking Engine.
          </p>
        </div>
        {canManage && connections.some((c) => c.importUrl) && (
          <button
            type="button"
            disabled={busy}
            onClick={handleSyncAll}
            className="shrink-0 rounded border border-light-primary text-light-primary px-3.5 py-2 font-label text-label-sm hover:bg-light-primary-container/40 disabled:opacity-50"
          >
            Sync All Feeds Now
          </button>
        )}
      </div>

      {notice && (
        <div className="rounded-md border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {/* Add Connection Form */}
      {canManage && (
        <form
          onSubmit={handleConnect}
          className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-sm">Room</span>
            <RoomPicker
              required
              value={roomNumber}
              onChange={(num) => setRoomNumber(num)}
              rooms={rooms}
              placeholder="Search room #..."
            />
          </div>
          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-sm">OTA Channel</span>
            <select
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              <option value="booking_com">Booking.com</option>
              <option value="airbnb">Airbnb</option>
              <option value="vrbo">Vrbo</option>
              <option value="expedia">Expedia</option>
              <option value="google_calendar">Google Calendar</option>
              <option value="custom">Custom iCal (.ics)</option>
            </select>
          </label>
          <label className="md:col-span-4 flex flex-col gap-1">
            <span className="font-label text-label-sm">External Import `.ics` URL (Optional)</span>
            <input
              type="url"
              placeholder="https://admin.booking.com/.../calendar.ics"
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
          </label>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={busy || !roomNumber}
              className="w-full rounded bg-light-primary text-light-on-primary py-2 px-3 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
            >
              + Connect Room
            </button>
          </div>
        </form>
      )}

      {(() => {
        const selectedRm = rooms.find((r) => r.number === roomNumber);
        const sameTypeCount = selectedRm ? rooms.filter((r) => r.type === selectedRm.type).length : 0;
        return (
          <div className="rounded-lg border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 space-y-1.5">
            <div className="font-label text-label-sm flex items-center gap-1.5 text-amber-900">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                verified_user
              </span>
              Booking.com Anti-Overbooking Rule (Read Before Connecting iCal)
            </div>
            <p>
              Booking.com only exports an iCal block when <strong>all units in a Booking.com Room Type</strong> sell out, and polls `.ics` feeds every ~15 min–3 hours.{" "}
              {sameTypeCount > 1 && selectedRm ? (
                <span className="font-semibold text-red-900">
                  Room {selectedRm.number} shares &ldquo;{selectedRm.type}&rdquo; with {sameTypeCount} rooms here: on Booking.com Extranet, map each physical room as its own 1-unit room/listing (up to 20) — or use a real-time XML Channel Manager (Channex) for pooled inventory.
                </span>
              ) : (
                <span>
                  Keep each iCal-connected listing on Booking.com set to <strong>1 physical unit</strong>, connect both Export &amp; Import `.ics` URLs, and VORWIK auto-refreshes stale feeds every 3 minutes before any direct booking.
                </span>
              )}
            </p>
          </div>
        );
      })()}

      {/* Connections Table */}
      {connections.length === 0 ? (
        <div className="rounded-lg border border-dashed border-light-outline-variant p-6 text-center text-body-sm text-light-on-surface-variant">
          No OTA calendar connections yet. Select a room above to generate a live RFC 5545 `.ics` feed for Booking.com or Airbnb.
        </div>
      ) : (
        <div className="space-y-3">
          {connections.map((conn) => (
            <div
              key={conn.id}
              className="rounded-lg border border-light-outline-variant p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-label text-label-md text-light-on-surface">
                    {conn.roomNumber} · {conn.channelLabel}
                  </strong>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-label ${
                      conn.lastSyncStatus === "Collision"
                        ? "bg-light-error-container text-light-on-error-container"
                        : conn.lastSyncStatus === "Synced"
                        ? "bg-success-container text-on-success-container"
                        : conn.lastSyncStatus === "Error"
                        ? "bg-warning-container text-on-warning-container"
                        : "bg-light-secondary-container text-light-on-secondary-container"
                    }`}
                  >
                    {conn.lastSyncStatus}
                    {conn.lastSyncEvents > 0 ? ` · ${conn.lastSyncEvents} blocked` : ""}
                    {conn.collisionCount > 0 ? ` · ${conn.collisionCount} collision(s)` : ""}
                  </span>
                </div>

                <div className="text-xs text-light-on-surface-variant">
                  <span className="font-semibold">Export URL (paste into {conn.channelLabel}): </span>
                  <span className="font-mono break-all text-light-primary">{getPublicIcalUrl(conn)}</span>
                </div>

                {conn.importUrl && (
                  <div className="text-xs text-light-on-surface-variant">
                    <span className="font-semibold">Import Feed: </span>
                    <span className="font-mono break-all">{conn.importUrl}</span>
                  </div>
                )}

                {conn.lastError && (
                  <div className="text-xs text-light-error">Last Error: {conn.lastError}</div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyExport(conn)}
                  className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm hover:bg-light-surface-container-low"
                >
                  {copiedId === conn.id ? "Copied .ics ✓" : "Copy Export .ics"}
                </button>
                {canManage && conn.importUrl && (
                  <button
                    type="button"
                    disabled={syncingId === conn.id}
                    onClick={() => handleSyncOne(conn)}
                    className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
                  >
                    {syncingId === conn.id ? "Syncing..." : "Sync Now"}
                  </button>
                )}
                {canManage && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDisconnect(conn)}
                    className="rounded border border-light-error/40 text-light-error px-2.5 py-1.5 font-label text-label-sm hover:bg-light-error-container/40"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
