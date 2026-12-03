"use client";

import React, { useMemo, useState } from "react";
import {
  INITIAL_ROOMS,
  type HousekeepingStatus,
  type OccupancyStatus,
  type Room,
} from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { apiFetch } from "@/lib/api";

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
  const { globalSearch } = useAppContext();
  const {
    data: rooms,
    setData: setRooms,
    isLive,
    reload,
  } = useServiceData<Room[]>("/rooms", INITIAL_ROOMS);

  const [selectedId, setSelectedId] = useState<string>(INITIAL_ROOMS[0].id);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [floorFilter, setFloorFilter] = useState("All Floors (1–4)");
  const [occupancyFilter, setOccupancyFilter] = useState("Occupancy: All");
  const [housekeepingFilter, setHousekeepingFilter] = useState("Housekeeping: All");
  const [draftHousekeeping, setDraftHousekeeping] = useState<HousekeepingStatus>(
    INITIAL_ROOMS[0].housekeeping
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      if (q) {
        const hit =
          r.number.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q) ||
          r.occupantOrNote.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (floorFilter !== "All Floors (1–4)") {
        const floorNum = Number(floorFilter.replace("Floor ", ""));
        if (r.floor !== floorNum) return false;
      }
      if (occupancyFilter !== "Occupancy: All" && r.occupancy !== occupancyFilter) return false;
      if (housekeepingFilter !== "Housekeeping: All" && r.housekeeping !== housekeepingFilter) {
        return false;
      }
      return true;
    });
  }, [rooms, globalSearch, floorFilter, occupancyFilter, housekeepingFilter]);

  const selected = rooms.find((r) => r.id === selectedId) ?? filtered[0] ?? rooms[0];

  const handleSelectRoom = (room: Room) => {
    setSelectedId(room.id);
    setDraftHousekeeping(room.housekeeping);
    setSavedNotice(false);
  };

  const handleUpdateRoom = async () => {
    if (isLive) {
      await apiFetch(`/rooms/${selected.id}/housekeeping`, {
        method: "PATCH",
        body: JSON.stringify({ housekeeping: draftHousekeeping }),
      });
      await reload();
    } else {
      setRooms((prev) =>
        prev.map((r) => (r.id === selected.id ? { ...r, housekeeping: draftHousekeeping } : r))
      );
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleToggleOOO = async () => {
    const nextOcc: OccupancyStatus =
      selected.occupancy === "Out of Order" ? "Available" : "Out of Order";
    const nextHk: HousekeepingStatus =
      nextOcc === "Out of Order" ? "Maintenance" : "Inspected";
    if (isLive) {
      await apiFetch(`/rooms/${selected.id}/toggle-ooo`, { method: "POST" });
      await reload();
    } else {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === selected.id ? { ...r, occupancy: nextOcc, housekeeping: nextHk } : r
        )
      );
    }
    setDraftHousekeeping(nextHk);
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Rooms &amp; Inventory
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            130 total rooms · Separate occupancy and housekeeping states
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Room view mode"
          className="inline-flex items-center gap-1 rounded bg-light-surface-container-low border border-light-outline-variant p-1 self-start"
        >
          <button
            role="tab"
            type="button"
            aria-selected={viewMode === "grid"}
            onClick={() => setViewMode("grid")}
            className={`inline-flex items-center gap-1.5 rounded-sm px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
              viewMode === "grid"
                ? "bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              grid_view
            </span>
            <span>Grid</span>
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={viewMode === "table"}
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1.5 rounded-sm px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
              viewMode === "table"
                ? "bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              table_rows
            </span>
            <span>Table</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-wrap items-center gap-gutter-sm">
        <select
          aria-label="Filter by floor"
          value={floorFilter}
          onChange={(e) => setFloorFilter(e.target.value)}
          className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-label-sm text-light-on-surface"
        >
          <option>All Floors (1–4)</option>
          <option>Floor 1</option>
          <option>Floor 2</option>
          <option>Floor 3</option>
          <option>Floor 4</option>
        </select>
        <select
          aria-label="Occupancy status"
          value={occupancyFilter}
          onChange={(e) => setOccupancyFilter(e.target.value)}
          className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-label-sm text-light-on-surface"
        >
          <option>Occupancy: All</option>
          <option>Available</option>
          <option>Occupied</option>
          <option>Reserved</option>
          <option>Out of Order</option>
        </select>
        <select
          aria-label="Housekeeping status"
          value={housekeepingFilter}
          onChange={(e) => setHousekeepingFilter(e.target.value)}
          className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-label-sm text-light-on-surface"
        >
          <option>Housekeeping: All</option>
          <option>Inspected</option>
          <option>Dirty</option>
          <option>Cleaning</option>
          <option>Maintenance</option>
        </select>
      </div>

      {/* Split View */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
        {viewMode === "grid" ? (
          <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {filtered.map((room) => {
              const isSelected = room.id === selected.id;
              return (
                <article
                  key={room.id}
                  onClick={() => handleSelectRoom(room)}
                  className={`cursor-pointer rounded-md bg-light-surface-container-lowest border p-gutter-md flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ${
                    isSelected
                      ? "border-light-primary ring-1 ring-light-primary/20"
                      : "border-light-outline-variant hover:border-accent"
                  }`}
                >
                  <header className="flex items-start justify-between">
                    <div>
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {room.number}
                      </span>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {room.type} · Fl {room.floor}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-label text-label-sm ${occupancyBadge(
                        room.occupancy
                      )}`}
                    >
                      {room.occupancy}
                    </span>
                  </header>
                  <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant">
                    <span
                      className={`font-label text-label-sm ${housekeepingTextColor(
                        room.housekeeping
                      )}`}
                    >
                      {room.housekeeping}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {room.occupantOrNote}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="xl:col-span-8 w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Room
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Type
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Occupancy
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Housekeeping
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                    Guest / Note
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((room) => (
                  <tr
                    key={room.id}
                    onClick={() => handleSelectRoom(room)}
                    className={`cursor-pointer ${
                      room.id === selected.id
                        ? "bg-light-primary-container/40"
                        : "hover:bg-light-surface-container-low/60"
                    }`}
                  >
                    <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {room.number}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant">
                      {room.type} · Fl {room.floor}
                    </td>
                    <td className="px-gutter-md py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-label text-label-sm ${occupancyBadge(
                          room.occupancy
                        )}`}
                      >
                        {room.occupancy}
                      </span>
                    </td>
                    <td
                      className={`px-gutter-md py-3 font-label text-label-sm ${housekeepingTextColor(
                        room.housekeeping
                      )}`}
                    >
                      {room.housekeeping}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant">
                      {room.occupantOrNote}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Room Detail Panel */}
        <aside className="xl:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between border-b border-light-outline-variant pb-gutter-md">
            <div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                {selected.number} · FLOOR {selected.floor}
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                {selected.type}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {selected.details}
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${occupancyBadge(
                selected.occupancy
              )}`}
            >
              {selected.occupancy}
            </span>
          </header>

          <div className="flex flex-col gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Housekeeping Status
              </span>
              <select
                value={draftHousekeeping}
                onChange={(e) => setDraftHousekeeping(e.target.value as HousekeepingStatus)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface"
              >
                <option value="Inspected">Inspected</option>
                <option value="Clean">Clean</option>
                <option value="Dirty">Dirty</option>
                <option value="Cleaning">Cleaning</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </label>

            <div className="rounded bg-light-surface-container-low p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Current Stay
              </span>
              {selected.currentReservation ? (
                <>
                  <p className="font-title text-title-md text-light-on-surface">
                    {selected.currentReservation.guest} ({selected.currentReservation.id})
                  </p>
                  <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {selected.currentReservation.dates}
                  </span>
                </>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No active stay · {selected.occupantOrNote}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={handleUpdateRoom}
              className="w-full rounded bg-light-primary text-light-on-primary py-2 font-label text-label-md hover:opacity-90"
            >
              {savedNotice ? "Room State Saved" : "Update Room State"}
            </button>
            <button
              type="button"
              onClick={handleToggleOOO}
              className="w-full rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface py-2 font-label text-label-md hover:bg-light-surface-container-low"
            >
              {selected.occupancy === "Out of Order" ? "Return Room to Service" : "Mark Out of Order"}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
