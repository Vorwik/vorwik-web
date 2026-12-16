"use client";

import React, { useMemo, useState } from "react";
import QRCode from "qrcode";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { apiFetch, isPlanUpgradeError } from "@/lib/api";
import { escapeHtml } from "@/lib/html";

type OccupancyStatus = "Occupied" | "Reserved" | "Available" | "Out of Order";
type HousekeepingStatus = "Inspected" | "Clean" | "Cleaning" | "Dirty" | "Maintenance";

interface LiveRoom {
  uuid?: string;
  id: string;
  number: string;
  type: string;
  roomTypeId?: string | null;
  baseRate?: number;
  floor: number;
  details: string;
  occupancy: OccupancyStatus;
  housekeeping: HousekeepingStatus;
  occupantOrNote: string;
  currentReservation?: { id: string; guest: string; dates: string } | null;
}

interface RoomTypeItem {
  id: string;
  code: string;
  name: string;
  description: string;
  baseRate: number;
  minRateFloor?: number;
  maxRateCeiling?: number;
  maxAdults: number;
  maxChildren: number;
  bedConfig: string;
  sizeSqm: number;
  amenities: string[];
  roomCount: number;
}

function occupancyBadge(status: OccupancyStatus) {
  switch (status) {
    case "Occupied":
      return "bg-success-container text-on-success-container";
    case "Reserved":
      return "bg-light-secondary-container text-light-on-secondary-container";
    case "Available":
      return "bg-light-primary-container text-light-on-primary-container";
    case "Out of Order":
      return "bg-light-error-container text-light-on-error-container";
  }
}

function housekeepingTextColor(status: HousekeepingStatus) {
  switch (status) {
    case "Inspected":
    case "Clean":
      return "text-success";
    case "Dirty":
    case "Cleaning":
      return "text-warning";
    case "Maintenance":
      return "text-light-error";
  }
}

export default function RoomsPage() {
  const { globalSearch, selectedProperty, openSalesModal } = useAppContext();
  const { hasPermission, reloadProperties, entitlements } = useBackend();
  const canManage = hasPermission("rooms:manage");
  const currency = selectedProperty.currencyCode || "USD";
  const maxRoomsCap = entitlements?.maxRooms ?? 30;
  const unlimitedRooms = maxRoomsCap >= 9999;

  const {
    data: rooms,
    loading: roomsLoading,
    reload: reloadRooms,
  } = useServiceData<LiveRoom[]>("/rooms", []);

  const {
    data: roomTypes,
    loading: typesLoading,
    reload: reloadRoomTypes,
  } = useServiceData<RoomTypeItem[]>("/room-types", []);

  const [tab, setTab] = useState<"rooms" | "types">("rooms");
  const [roomPage, setRoomPage] = useState(1);
  const [roomPageSize, setRoomPageSize] = useState(18);
  const [selectedId, setSelectedId] = useState<string>("");
  const [floorFilter, setFloorFilter] = useState("All Floors");
  const [occupancyFilter, setOccupancyFilter] = useState("All");
  const [draftHousekeeping, setDraftHousekeeping] = useState<HousekeepingStatus>("Inspected");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add Single Room Modal
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [newRoomNum, setNewRoomNum] = useState("");
  const [newRoomFloor, setNewRoomFloor] = useState("1");
  const [newRoomTypeId, setNewRoomTypeId] = useState("");
  const [newRoomDetails, setNewRoomDetails] = useState("");

  // Bulk Generate Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkTypeId, setBulkTypeId] = useState("");
  const [bulkFloor, setBulkFloor] = useState("1");
  const [bulkStart, setBulkStart] = useState("101");
  const [bulkCount, setBulkCount] = useState("10");
  const [bulkPrefix, setBulkPrefix] = useState("RM ");

  // Add / Edit Room Type Modal
  const [rtModalOpen, setRtModalOpen] = useState(false);
  const [editingRoomType, setEditingRoomType] = useState<RoomTypeItem | null>(null);
  const [rtCode, setRtCode] = useState("");
  const [rtName, setRtName] = useState("");
  const [rtRate, setRtRate] = useState("150");
  const [rtFloor, setRtFloor] = useState("0");
  const [rtCeiling, setRtCeiling] = useState("100000");
  const [rtBed, setRtBed] = useState("King Bed");
  const [rtAdults, setRtAdults] = useState("2");
  const [rtChildren, setRtChildren] = useState("1");
  const [rtSize, setRtSize] = useState("30");
  const [rtDesc, setRtDesc] = useState("");

  const floors = useMemo(() => {
    const uniq = Array.from(new Set(rooms.map((r) => r.floor))).sort((a, b) => a - b);
    return uniq;
  }, [rooms]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      if (q) {
        const hit =
          r.number.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q) ||
          (r.occupantOrNote || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (floorFilter !== "All Floors" && String(r.floor) !== floorFilter) return false;
      if (occupancyFilter !== "All" && r.occupancy !== occupancyFilter) return false;
      return true;
    });
  }, [rooms, globalSearch, floorFilter, occupancyFilter]);

  const selected = rooms.find((r) => r.id === selectedId) ?? filtered[0] ?? null;

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleSelectRoom = (room: LiveRoom) => {
    setSelectedId(room.id);
    setDraftHousekeeping(room.housekeeping);
  };

  const handleUpdateHousekeeping = async () => {
    if (!selected) return;
    try {
      await apiFetch(`/rooms/${selected.id}/housekeeping`, {
        method: "PATCH",
        body: JSON.stringify({ housekeeping: draftHousekeeping }),
      });
      await reloadRooms();
      notify(`Updated ${selected.number} housekeeping to ${draftHousekeeping}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update room");
    }
  };

  const handleToggleOOO = async () => {
    if (!selected) return;
    try {
      const res = await apiFetch<{ occupancy: OccupancyStatus; housekeeping: HousekeepingStatus }>(
        `/rooms/${selected.id}/toggle-ooo`,
        { method: "POST" }
      );
      setDraftHousekeeping(res.housekeeping);
      await reloadRooms();
      notify(`${selected.number} is now ${res.occupancy}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to toggle Out of Order");
    }
  };

  const handleDeleteRoom = async (room: LiveRoom) => {
    try {
      await apiFetch(`/rooms/${room.id}`, { method: "DELETE" });
      await Promise.all([reloadRooms(), reloadRoomTypes(), reloadProperties()]);
      notify(`Removed ${room.number} from active inventory.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not remove room");
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetType = newRoomTypeId || roomTypes[0]?.id;
    if (!targetType) {
      setErrorMsg("Create a Room Type first.");
      return;
    }
    try {
      await apiFetch("/rooms", {
        method: "POST",
        body: JSON.stringify({
          roomNumber: newRoomNum.trim(),
          roomTypeId: targetType,
          floor: Number(newRoomFloor) || 1,
          details: newRoomDetails.trim(),
        }),
      });
      setNewRoomNum("");
      setNewRoomDetails("");
      setAddRoomOpen(false);
      await Promise.all([reloadRooms(), reloadRoomTypes(), reloadProperties()]);
      notify("Room added to live inventory.");
    } catch (err) {
      if (isPlanUpgradeError(err)) setAddRoomOpen(false);
      setErrorMsg(err instanceof Error ? err.message : "Failed to create room");
    }
  };

  const handleBulkCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetType = bulkTypeId || roomTypes[0]?.id;
    if (!targetType) {
      setErrorMsg("Create a Room Type first.");
      return;
    }
    try {
      const res = await apiFetch<{ createdCount: number }>("/rooms/bulk", {
        method: "POST",
        body: JSON.stringify({
          roomTypeId: targetType,
          floor: Number(bulkFloor),
          startNumber: Number(bulkStart),
          count: Number(bulkCount),
          prefix: bulkPrefix,
        }),
      });
      setBulkOpen(false);
      await Promise.all([reloadRooms(), reloadRoomTypes(), reloadProperties()]);
      notify(`Bulk generated ${res.createdCount} rooms on Floor ${bulkFloor}.`);
    } catch (err) {
      if (isPlanUpgradeError(err)) setBulkOpen(false);
      setErrorMsg(err instanceof Error ? err.message : "Bulk generation failed");
    }
  };

  const openCreateRoomType = () => {
    setEditingRoomType(null);
    setRtCode("");
    setRtName("");
    setRtDesc("");
    setRtRate("120");
    setRtFloor("0");
    setRtCeiling("100000");
    setRtBed("Queen Bed");
    setRtAdults("2");
    setRtChildren("1");
    setRtSize("26");
    setRtModalOpen(true);
  };

  const openEditRoomType = (rt: RoomTypeItem) => {
    setEditingRoomType(rt);
    setRtCode(rt.code);
    setRtName(rt.name);
    setRtDesc(rt.description || "");
    setRtRate(String(rt.baseRate));
    setRtFloor(String(rt.minRateFloor ?? 0));
    setRtCeiling(String(rt.maxRateCeiling ?? 100000));
    setRtBed(rt.bedConfig || "Queen Bed");
    setRtAdults(String(rt.maxAdults ?? 2));
    setRtChildren(String(rt.maxChildren ?? 0));
    setRtSize(String(rt.sizeSqm ?? 26));
    setRtModalOpen(true);
  };

  const handleSaveRoomType = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingRoomType) {
        await apiFetch(`/room-types/${editingRoomType.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: rtName.trim(),
            description: rtDesc.trim(),
            baseRate: Number(rtRate),
            minRateFloor: Number(rtFloor) || 0,
            maxRateCeiling: Number(rtCeiling) || 100000,
            bedConfig: rtBed.trim(),
            maxAdults: Number(rtAdults) || 2,
            maxChildren: Number(rtChildren) || 0,
            sizeSqm: Number(rtSize) || 26,
          }),
        });
        setEditingRoomType(null);
        setRtModalOpen(false);
        await Promise.all([reloadRoomTypes(), reloadRooms()]);
        notify(`Updated room type ${rtName.trim()}.`);
      } else {
        await apiFetch("/room-types", {
          method: "POST",
          body: JSON.stringify({
            code: rtCode.trim().toUpperCase(),
            name: rtName.trim(),
            description: rtDesc.trim(),
            baseRate: Number(rtRate),
            minRateFloor: Number(rtFloor) || 0,
            maxRateCeiling: Number(rtCeiling) || 100000,
            bedConfig: rtBed.trim(),
            maxAdults: Number(rtAdults) || 2,
            maxChildren: Number(rtChildren) || 0,
            sizeSqm: Number(rtSize) || 26,
            amenities: ["High-Speed Wi-Fi", "Air Conditioning", "Private Bath"],
          }),
        });
        setRtCode("");
        setRtName("");
        setRtDesc("");
        setRtModalOpen(false);
        await reloadRoomTypes();
        notify("Room type created.");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingRoomType
            ? "Failed to update room type"
            : "Failed to create room type"
      );
    }
  };

  const handleDeleteRoomType = async (rt: RoomTypeItem) => {
    try {
      await apiFetch(`/room-types/${rt.id}`, { method: "DELETE" });
      await reloadRoomTypes();
      notify(`Deleted room type ${rt.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Cannot delete room type");
    }
  };

  const handlePrintRoomQrCards = async () => {
    if (rooms.length === 0) return;
    const slug = selectedProperty.slug || selectedProperty.id;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://vorwik.com";
    const h = escapeHtml;
    const cardsHtml: string[] = [];
    for (const rm of rooms) {
      const url = `${origin}/room/${encodeURIComponent(slug)}/${encodeURIComponent(rm.number)}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, width: 170 });
      cardsHtml.push(`
        <div class="card">
          <div class="hotel">${h(selectedProperty.name)}</div>
          <div class="room">${h(rm.number)} · ${h(rm.type)}</div>
          <div class="qr">${svg}</div>
          <div class="cta">Scan for In-Room Digital Concierge</div>
          <div class="sub">Late Checkout · Breakfast · Transfers · Extra Towels · Housekeeping</div>
        </div>
      `);
    }
    const win = window.open("", "_blank", "width=900,height=900");
    if (!win) return;
    win.opener = null;
    win.document.write(`
      <html>
        <head>
          <title>Room QR Tent Cards — ${h(selectedProperty.name)}</title>
          <style>
            body { font-family: Inter, Arial, sans-serif; margin: 24px; color: #18392B; }
            .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
            .card { border: 2px solid #066839; border-radius: 12px; padding: 20px; text-align: center; page-break-inside: avoid; }
            .hotel { font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #066839; font-weight: 700; }
            .room { font-size: 20px; font-weight: 800; margin: 4px 0 12px; }
            .qr { display: inline-block; padding: 8px; background: #fff; border: 1px solid #d8e3dd; border-radius: 8px; }
            .cta { font-size: 14px; font-weight: 700; margin-top: 10px; color: #0F5132; }
            .sub { font-size: 11px; color: #4c5852; margin-top: 4px; }
            @media print { body { margin: 8px; } }
          </style>
        </head>
        <body>
          <div class="grid">${cardsHtml.join("")}</div>
          <script>window.onload = function(){ window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-sm text-light-on-surface">
            Rooms & Room Categories
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage live physical inventory, room types, base nightly rates ({currency}), and housekeeping readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {rooms.length > 0 && (
            <button
              type="button"
              onClick={handlePrintRoomQrCards}
              className="rounded border border-light-primary text-light-primary bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-primary-container/30"
            >
              Print Room QR Cards
            </button>
          )}
          {canManage && (
            <>
              <button
                type="button"
                onClick={openCreateRoomType}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-surface-container-low"
              >
                + Room Type
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => {
                  setBulkTypeId(roomTypes[0]?.id ?? "");
                  setBulkOpen(true);
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-surface-container-low disabled:opacity-50"
              >
                Bulk Generate Floor
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => {
                  setNewRoomTypeId(roomTypes[0]?.id ?? "");
                  setAddRoomOpen(true);
                }}
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md hover:opacity-95 disabled:opacity-50"
              >
                + Add Room
              </button>
            </>
          )}
        </div>
      </div>

      {/* Plan Room Quota Indicator */}
      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="rounded bg-light-primary-container/60 px-2 py-0.5 font-mono text-light-on-primary-container uppercase">
            {entitlements?.packageName ?? "Active"} Plan
          </span>
          <span className="font-mono text-light-on-surface">
            Active Rooms: <strong>{rooms.length}</strong> /{" "}
            <strong>{unlimitedRooms ? "Unlimited" : maxRoomsCap}</strong>
          </span>
          {!unlimitedRooms && rooms.length >= maxRoomsCap && (
            <span className="text-amber-800 font-semibold">· Room limit reached</span>
          )}
        </div>
        {!unlimitedRooms && (
          <button
            type="button"
            onClick={() => openSalesModal("Higher Room Capacity / Plan Upgrade")}
            className="font-label text-light-primary hover:underline"
          >
            Need more rooms? Talk to VORWIK Sales →
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-light-outline-variant pb-2">
        <button
          type="button"
          onClick={() => setTab("rooms")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            tab === "rooms"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Physical Rooms ({rooms.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("types")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            tab === "types"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Room Types & Base Rates ({roomTypes.length})
        </button>
      </div>

      {feedback && (
        <div className="rounded-md border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {errorMsg}
        </div>
      )}

      {tab === "rooms" ? (
        roomsLoading ? (
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center font-body text-body-md text-light-on-surface-variant">
            Loading live room inventory...
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-10 text-center space-y-3">
            <h2 className="font-headline text-title-md text-light-on-surface">
              No rooms configured yet for {selectedProperty.name}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md mx-auto">
              Create your first Room Type (with base nightly rate), then use the Bulk Room Generator to build entire floors in seconds.
            </p>
            {canManage && (
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={openCreateRoomType}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
                >
                  1. Create First Room Type
                </button>
                {roomTypes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setBulkTypeId(roomTypes[0].id);
                      setBulkOpen(true);
                    }}
                    className="rounded border border-light-primary text-light-primary px-4 py-2 font-label text-label-md"
                  >
                    2. Bulk Generate Rooms
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-4">
              <div className="flex flex-wrap gap-3">
                <select
                  value={floorFilter}
                  onChange={(e) => setFloorFilter(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
                >
                  <option value="All Floors">All Floors ({floors.length})</option>
                  {floors.map((fl) => (
                    <option key={fl} value={String(fl)}>
                      Floor {fl}
                    </option>
                  ))}
                </select>
                <select
                  value={occupancyFilter}
                  onChange={(e) => setOccupancyFilter(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
                >
                  <option value="All">Occupancy: All</option>
                  <option value="Available">Available</option>
                  <option value="Occupied">Occupied</option>
                  <option value="Reserved">Reserved</option>
                  <option value="Out of Order">Out of Order</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.slice((roomPage - 1) * roomPageSize, roomPage * roomPageSize).map((room) => {
                  const isSel = selected?.id === room.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => handleSelectRoom(room)}
                      className={`text-left rounded-lg border p-4 bg-light-surface-container-lowest transition-all ${
                        isSel
                          ? "border-light-primary ring-1 ring-light-primary"
                          : "border-light-outline-variant hover:border-light-outline"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-md font-semibold text-light-on-surface">
                          {room.number}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 font-label text-label-sm ${occupancyBadge(
                            room.occupancy
                          )}`}
                        >
                          {room.occupancy}
                        </span>
                      </div>
                      <div className="mt-2 font-label text-label-md text-light-on-surface">
                        {room.type}
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant truncate">
                        Floor {room.floor} · {currency} {(room.baseRate ?? 0).toFixed(2)}/nt
                      </div>
                      <div className="mt-3 pt-2 border-t border-light-outline-variant flex items-center justify-between text-body-sm">
                        <span className={`font-label ${housekeepingTextColor(room.housekeeping)}`}>
                          {room.housekeeping}
                        </span>
                        <span className="text-light-on-surface-variant truncate max-w-[110px]">
                          {room.occupantOrNote || "Ready"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              {filtered.length > roomPageSize && (
                <div className="rounded-lg border border-light-outline-variant overflow-hidden">
                  <Pagination
                    totalItems={filtered.length}
                    currentPage={roomPage}
                    pageSize={roomPageSize}
                    onPageChange={setRoomPage}
                    onPageSizeChange={setRoomPageSize}
                    pageSizeOptions={[12, 18, 30, 60]}
                    itemLabel="rooms"
                  />
                </div>
              )}
            </div>

            {selected && (
              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4 h-fit">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-headline text-title-md text-light-on-surface">
                      {selected.number}
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {selected.type} · Floor {selected.floor}
                    </p>
                  </div>
                  <span
                    className={`rounded px-2.5 py-1 font-label text-label-sm ${occupancyBadge(
                      selected.occupancy
                    )}`}
                  >
                    {selected.occupancy}
                  </span>
                </div>

                <div className="rounded bg-light-surface-container-low p-3 text-body-sm space-y-1">
                  <div>
                    <strong>Base Rate:</strong> {currency} {(selected.baseRate ?? 0).toFixed(2)} / night
                  </div>
                  <div className="text-light-on-surface-variant">{selected.details}</div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Housekeeping Status</span>
                  <select
                    value={draftHousekeeping}
                    onChange={(e) => setDraftHousekeeping(e.target.value as HousekeepingStatus)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
                  >
                    <option value="Inspected">Inspected (Ready for Check-In)</option>
                    <option value="Clean">Clean</option>
                    <option value="Cleaning">Cleaning in Progress</option>
                    <option value="Dirty">Dirty</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={handleUpdateHousekeeping}
                  className="w-full rounded bg-light-primary text-light-on-primary py-2 font-label text-label-md"
                >
                  Save Housekeeping Status
                </button>

                {canManage && (
                  <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleToggleOOO}
                      className="w-full rounded border border-light-outline-variant py-2 font-label text-label-md hover:bg-light-surface-container-low"
                    >
                      {selected.occupancy === "Out of Order"
                        ? "Return Room to Service"
                        : "Mark Out of Order (OOO)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRoom(selected)}
                      className="w-full rounded border border-light-error/40 text-light-error py-2 font-label text-label-sm hover:bg-light-error-container/40"
                    >
                      Remove Room from Inventory
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      ) : (
        /* Room Types Tab */
        <div className="space-y-4">
          {typesLoading ? (
            <div className="p-6 text-center text-light-on-surface-variant">Loading room categories...</div>
          ) : roomTypes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-10 text-center space-y-3">
              <p className="font-headline text-title-md">No room types defined yet</p>
              {canManage && (
                <button
                  type="button"
                  onClick={openCreateRoomType}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
                >
                  + Create Room Type
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {roomTypes.map((rt) => (
                <div
                  key={rt.id}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-light-primary">{rt.code}</span>
                      <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-2 py-0.5 font-mono text-mono-sm">
                        {rt.roomCount} rooms
                      </span>
                    </div>
                    <h3 className="font-headline text-title-md text-light-on-surface">{rt.name}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {rt.bedConfig} · {rt.sizeSqm} m² · Max {rt.maxAdults} Adults, {rt.maxChildren} Children
                    </p>
                    {rt.description && (
                      <p className="font-body text-body-sm text-light-on-surface-variant">{rt.description}</p>
                    )}
                  </div>
                  <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between">
                    <span className="font-mono text-title-md text-light-on-surface">
                      {currency} {rt.baseRate.toFixed(2)}
                      <span className="text-body-sm text-light-on-surface-variant">/nt</span>
                      <span className="block text-[11px] text-light-on-surface-variant">
                        Guardrail: {currency} {(rt.minRateFloor ?? 0).toFixed(0)}–{(rt.maxRateCeiling ?? 100000).toFixed(0)}
                      </span>
                    </span>
                    {canManage && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditRoomType(rt)}
                          className="font-label text-label-sm text-light-primary hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRoomType(rt)}
                          className="font-label text-label-sm text-light-error hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Create / Edit Room Type */}
      <Modal
        open={rtModalOpen}
        onClose={() => {
          setRtModalOpen(false);
          setEditingRoomType(null);
        }}
        title={editingRoomType ? `Edit Room Type — ${editingRoomType.code}` : "Create Room Type"}
      >
        <form onSubmit={handleSaveRoomType} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Code</span>
              <input
                required
                disabled={Boolean(editingRoomType)}
                value={rtCode}
                onChange={(e) => setRtCode(e.target.value.toUpperCase())}
                placeholder="DLX_K"
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm disabled:opacity-60 disabled:bg-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Base Rate ({currency})</span>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={rtRate}
                onChange={(e) => setRtRate(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Min Rate Floor ({currency})</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={rtFloor}
                onChange={(e) => setRtFloor(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Max Rate Ceiling ({currency})</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={rtCeiling}
                onChange={(e) => setRtCeiling(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Category Name</span>
            <input
              required
              value={rtName}
              onChange={(e) => setRtName(e.target.value)}
              placeholder="Deluxe Ocean King"
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Bed Config</span>
              <input
                value={rtBed}
                onChange={(e) => setRtBed(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Max Adults</span>
              <input
                type="number"
                min="1"
                value={rtAdults}
                onChange={(e) => setRtAdults(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Max Children</span>
              <input
                type="number"
                min="0"
                value={rtChildren}
                onChange={(e) => setRtChildren(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Size (m²)</span>
              <input
                type="number"
                min="5"
                value={rtSize}
                onChange={(e) => setRtSize(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Description</span>
            <textarea
              rows={2}
              value={rtDesc}
              onChange={(e) => setRtDesc(e.target.value)}
              placeholder="Optional description shown on direct booking engine..."
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setRtModalOpen(false);
                setEditingRoomType(null);
              }}
              className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
            >
              Cancel
            </button>
            <button type="submit" className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md">
              {editingRoomType ? "Save Changes" : "Create Room Type"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add Single Room */}
      <Modal open={addRoomOpen} onClose={() => setAddRoomOpen(false)} title="Add Physical Room">
        <form onSubmit={handleCreateRoom} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Room Label / Number</span>
              <input
                required
                value={newRoomNum}
                onChange={(e) => setNewRoomNum(e.target.value)}
                placeholder="RM 101"
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Floor</span>
              <input
                type="number"
                required
                value={newRoomFloor}
                onChange={(e) => setNewRoomFloor(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Room Type</span>
            <select
              value={newRoomTypeId}
              onChange={(e) => setNewRoomTypeId(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name} ({currency} {rt.baseRate}/nt)
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Notes / View (optional)</span>
            <input
              value={newRoomDetails}
              onChange={(e) => setNewRoomDetails(e.target.value)}
              placeholder="Ocean view · Corner balcony"
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddRoomOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md">
              Add Room
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Bulk Generate Floor */}
      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title="Bulk Generate Rooms">
        <form onSubmit={handleBulkCreate} className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Room Type</span>
            <select
              value={bulkTypeId}
              onChange={(e) => setBulkTypeId(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name} ({currency} {rt.baseRate}/nt)
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Floor</span>
              <input
                type="number"
                required
                value={bulkFloor}
                onChange={(e) => setBulkFloor(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Prefix</span>
              <input
                value={bulkPrefix}
                onChange={(e) => setBulkPrefix(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Start #</span>
              <input
                type="number"
                min="1"
                required
                value={bulkStart}
                onChange={(e) => setBulkStart(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Count (1–100)</span>
              <input
                type="number"
                min="1"
                max="100"
                required
                value={bulkCount}
                onChange={(e) => setBulkCount(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBulkOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md">
              Generate {bulkCount} Rooms
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
