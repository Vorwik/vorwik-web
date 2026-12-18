"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { RoomBlockModal } from "@/components/RoomBlockModal";
import { RoomPicker } from "@/components/RoomPicker";
import { RoomStatusBadge } from "@/components/RoomStatusBadge";
import { type RoomBlockItem, type RoomBlocksResponse } from "@/lib/accommodationTypes";
import { apiFetch } from "@/lib/api";
import { broadcastRoomStatusChanged } from "@/lib/roomStatus";

interface MaintenanceTicket {
  uuid: string;
  id: string;
  roomNumber: string;
  title: string;
  description: string;
  priority: "Low" | "Normal" | "High" | "Urgent";
  status: "Open" | "In Progress" | "Resolved";
  blocksRoom: boolean;
  oooStartDate: string | null;
  oooEndDate: string | null;
  reportedBy: string;
  assignedTo: string | null;
  resolvedAt: string | null;
  createdAt: string | null;
}

interface RoomRef {
  id: string;
  number: string;
  type: string;
  occupancy: string;
}

function priorityStyle(p: string) {
  if (p === "Urgent") return "bg-light-error-container text-light-on-error-container";
  if (p === "High") return "bg-warning-container text-on-warning-container";
  return "bg-light-secondary-container text-light-on-secondary-container";
}

export default function MaintenancePage() {
  const { globalSearch } = useAppContext();
  const { activeProperty, hasPermission } = useBackend();
  const canOwnerBlock =
    hasPermission("rooms:manage") ||
    hasPermission("operations:manage") ||
    hasPermission("operations:front_desk");
  const { data: tickets, loading, reload } = useServiceData<MaintenanceTicket[]>("/maintenance", []);
  const { data: blocksData, reload: reloadBlocks } = useServiceData<RoomBlocksResponse | null>("/rooms/blocks?include_released=true", null);
  const { data: rooms, reload: reloadRooms } = useServiceData<RoomRef[]>("/rooms", []);

  const [sectionTab, setSectionTab] = useState<"blocks" | "tickets">("blocks");
  const [blockFilter, setBlockFilter] = useState<"ALL" | "MAINTENANCE_ALL" | "OWNER" | "RELEASED">("ALL");
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<RoomBlockItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [localSearch, setLocalSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | "Open" | "Resolved">("All");
  const [priorityFilter, setPriorityFilter] = useState<"All" | "Urgent" | "High" | "Normal" | "Low">("All");
  const [roomFilter, setRoomFilter] = useState("All");
  const [oooOnly, setOooOnly] = useState(false);
  const [roomNumber, setRoomNumber] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"Low" | "Normal" | "High" | "Urgent">("High");
  const [blocksRoom, setBlocksRoom] = useState(true);
  const [oooStart, setOooStart] = useState(new Date().toISOString().slice(0, 10));
  const [oooEnd, setOooEnd] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [assignedTo, setAssignedTo] = useState("");

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const uniqueTicketRooms = useMemo(
    () => Array.from(new Set(tickets.map((t) => t.roomNumber).filter(Boolean))).sort(),
    [tickets]
  );

  useEffect(() => {
    setPage(1);
  }, [localSearch, globalSearch, statusFilter, priorityFilter, roomFilter, oooOnly]);

  const visible = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter === "Open" && t.status === "Resolved") return false;
      if (statusFilter === "Resolved" && t.status !== "Resolved") return false;
      if (priorityFilter !== "All" && t.priority !== priorityFilter) return false;
      if (roomFilter !== "All" && t.roomNumber !== roomFilter) return false;
      if (oooOnly && !(t.blocksRoom && t.status !== "Resolved")) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.roomNumber.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        (t.description || "").toLowerCase().includes(q)
      );
    });
  }, [tickets, localSearch, globalSearch, statusFilter, priorityFilter, roomFilter, oooOnly]);

  const hasActiveFilters =
    Boolean(localSearch.trim()) ||
    statusFilter !== "All" ||
    priorityFilter !== "All" ||
    roomFilter !== "All" ||
    oooOnly;

  const clearFilters = () => {
    setLocalSearch("");
    setStatusFilter("All");
    setPriorityFilter("All");
    setRoomFilter("All");
    setOooOnly(false);
  };

  const openCount = tickets.filter((t) => t.status !== "Resolved").length;
  const oooCount = tickets.filter((t) => t.status !== "Resolved" && t.blocksRoom).length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRoom = roomNumber || rooms[0]?.number;
    if (!targetRoom) {
      setError("No rooms configured yet.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ id: string; blocksRoom: boolean }>("/maintenance", {
        method: "POST",
        body: JSON.stringify({
          roomNumber: targetRoom,
          title: title.trim(),
          description: description.trim(),
          priority,
          blocksRoom,
          oooStartDate: blocksRoom ? oooStart : null,
          oooEndDate: blocksRoom ? oooEnd : null,
          assignedTo: assignedTo.trim() || null,
        }),
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      await Promise.all([reload(), reloadRooms(), reloadBlocks()]);
      broadcastRoomStatusChanged({
        roomNumber: targetRoom,
        status: res.blocksRoom ? "Blocked" : undefined,
        propertyId: activeProperty?.uuid,
      });
      setNotice(
        `Created ${res.id} for ${targetRoom}` +
          (res.blocksRoom ? ` — OOO block (${oooStart} → ${oooEnd}) placed on Tape Chart.` : ".")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create work order");
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async (ticket: MaintenanceTicket) => {
    setError(null);
    try {
      const res = await apiFetch<{ housekeepingTask: string }>(
        `/maintenance/${ticket.id}/resolve`,
        {
          method: "POST",
          body: JSON.stringify({ resolutionNotes: "Repaired and ready for housekeeping inspection" }),
        }
      );
      await Promise.all([reload(), reloadRooms(), reloadBlocks()]);
      broadcastRoomStatusChanged({
        roomNumber: ticket.roomNumber,
        status: "Dirty",
        propertyId: activeProperty?.uuid,
      });
      setNotice(
        `Resolved ${ticket.id} (${ticket.roomNumber}). Blocked lock released & Housekeeping task ${res.housekeepingTask} auto-created (Room → Dirty).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resolve ticket");
    }
  };

  const handleQuickReleaseBlock = async (blk: RoomBlockItem) => {
    setError(null);
    try {
      await apiFetch(`/rooms/blocks/${encodeURIComponent(blk.id)}/release`, {
        method: "POST",
        body: JSON.stringify({ releaseReason: "Released from Maintenance & Room Blocking console" }),
      });
      await Promise.all([reloadBlocks(), reloadRooms(), reload()]);
      broadcastRoomStatusChanged({
        roomNumber: blk.roomNumber,
        status: blk.blockType === "OWNER" ? "Available" : "Dirty",
        propertyId: activeProperty?.uuid,
      });
      setNotice(`Released ${blk.blockLabel} block on ${blk.roomNumber} (${blk.startDate} → ${blk.endDate}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not release room block");
    }
  };

  const visibleBlocks = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return (blocksData?.blocks || []).filter((b) => {
      if (blockFilter === "RELEASED" && b.isActive) return false;
      if (blockFilter !== "RELEASED" && !b.isActive) return false;
      if (blockFilter === "OWNER" && b.blockType !== "OWNER") return false;
      if (blockFilter === "MAINTENANCE_ALL" && b.blockType !== "MAINTENANCE" && b.blockType !== "OOO") return false;
      if (!q) return true;
      return (
        b.roomNumber.toLowerCase().includes(q) ||
        b.unitName.toLowerCase().includes(q) ||
        b.reason.toLowerCase().includes(q) ||
        b.blockLabel.toLowerCase().includes(q)
      );
    });
  }, [blocksData, blockFilter, localSearch, globalSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Maintenance &amp; Room Blocking (Maintenance / Owner Use)
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Block rooms, villas, or dormitory units for maintenance or owner use with mandatory reason &amp; date range, and track repair work orders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => {
              setEditingBlock(null);
              setBlockModalOpen(true);
            }}
            className="rounded border border-slate-700 bg-slate-900 text-white hover:bg-slate-800 px-4 py-2 font-label text-label-md"
          >
            + Block Room (Maint. / Owner Use)
          </button>
          <button
            type="button"
            onClick={() => {
              setRoomNumber(rooms[0]?.number ?? "");
              setCreateOpen(true);
            }}
            className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
          >
            + Report Maintenance Issue
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex items-center gap-2 border-b border-light-outline-variant pb-2">
        <button
          type="button"
          onClick={() => setSectionTab("blocks")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            sectionTab === "blocks"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Room Blocking Schedule ({blocksData?.summary.activeTotal ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setSectionTab("tickets")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            sectionTab === "tickets"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Maintenance Work Orders ({tickets.length})
        </button>
      </div>

      {sectionTab === "blocks" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
              <div className="font-label text-label-sm text-light-on-surface-variant">Active Date Blocks</div>
              <div className="font-display text-display-lg mt-1">{blocksData?.summary.activeTotal ?? 0}</div>
            </div>
            <div className="rounded-lg border border-[#FCA5A5] bg-[#FEE2E2]/45 p-4">
              <div className="font-label text-label-sm text-[#991B1B]">Maintenance / OOO</div>
              <div className="font-display text-display-lg text-[#991B1B] mt-1">{blocksData?.summary.maintenanceCount ?? 0}</div>
            </div>
            <div className="rounded-lg border border-[#CBD5E1] bg-[#E2E8F0]/55 p-4">
              <div className="font-label text-label-sm text-[#334155]">Owner Use Blocks</div>
              <div className="font-display text-display-lg text-[#334155] mt-1">{blocksData?.summary.ownerUseCount ?? 0}</div>
            </div>
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
              <div className="font-label text-label-sm text-light-on-surface-variant">Scheduled Future</div>
              <div className="font-display text-display-lg mt-1">{blocksData?.summary.scheduledFutureCount ?? 0}</div>
            </div>
          </div>

          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["ALL", "All Active"],
                  ["MAINTENANCE_ALL", "Maintenance / OOO"],
                  ["OWNER", "Owner Use"],
                  ["RELEASED", "Released History"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBlockFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-label border ${
                    blockFilter === key
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search unit or block reason..."
              className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 text-xs min-w-[220px]"
            />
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

          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
            {visibleBlocks.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="font-headline text-title-md">No room blocks match this view</p>
                <p className="text-body-sm text-light-on-surface-variant">
                  Use &ldquo;+ Block Room (Maint. / Owner Use)&rdquo; to reserve dates out of guest inventory.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm font-label text-light-on-surface-variant">
                    <th className="py-3 px-4">Unit</th>
                    <th className="py-3 px-4">Block Type</th>
                    <th className="py-3 px-4">Date Range</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Lifecycle</th>
                    <th className="py-3 px-4">Logged By</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant text-body-sm">
                  {visibleBlocks.map((blk) => (
                    <tr key={blk.id} className="hover:bg-light-surface-container-low/50">
                      <td className="py-3 px-4 font-mono text-mono-sm font-semibold">
                        <div>{blk.unitName || blk.roomNumber}</div>
                        <div className="text-[11px] font-sans font-normal text-light-on-surface-variant">
                          {blk.roomNumber} · {blk.roomType || "Unit"}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <RoomStatusBadge
                          status={blk.blockType === "MAINTENANCE" ? "Maintenance" : "Blocked"}
                          prefixLabel=""
                          size="xs"
                          className="mr-1.5"
                        />
                        <span className="font-label text-xs">{blk.blockLabel}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-mono-sm">
                        <div>{blk.startDate} → {blk.endDate}</div>
                        <div className="text-[11px] text-light-on-surface-variant">{blk.nights} night{blk.nights === 1 ? "" : "s"}</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="text-light-on-surface">{blk.reason}</div>
                        {blk.releaseReason && (
                          <div className="text-[11px] text-light-on-surface-variant">Released: {blk.releaseReason}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-label ${
                            blk.lifecycle === "Active Now"
                              ? "bg-[#FEE2E2] text-[#991B1B]"
                              : blk.lifecycle === "Scheduled"
                                ? "bg-[#DBEAFE] text-[#1E40AF]"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {blk.lifecycle}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-light-on-surface-variant">
                        {blk.createdByName || blk.createdByEmail || "Staff"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {blk.isActive ? (
                          <div className="inline-flex items-center gap-1.5">
                            {blk.blockType !== "ICAL" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBlock(blk);
                                  setBlockModalOpen(true);
                                }}
                                className="rounded border border-light-outline-variant px-2.5 py-1 text-xs font-label hover:bg-light-surface-container-low"
                              >
                                Edit
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleQuickReleaseBlock(blk)}
                              className="rounded bg-light-primary text-light-on-primary px-2.5 py-1 text-xs font-label"
                            >
                              Release
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-light-on-surface-variant">Released</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {sectionTab === "tickets" && (
      <div className="space-y-6">

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => {
            setOooOnly(false);
            setStatusFilter((prev) => (prev === "Open" ? "All" : "Open"));
          }}
          className={`text-left rounded-lg border bg-light-surface-container-lowest p-4 transition-all ${
            statusFilter === "Open" && !oooOnly
              ? "border-light-primary ring-1 ring-light-primary"
              : "border-light-outline-variant hover:border-light-outline"
          }`}
        >
          <div className="font-label text-label-sm text-light-on-surface-variant">Open Tickets</div>
          <div className="font-display text-display-lg text-light-on-surface mt-1">{openCount}</div>
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter("All");
            setOooOnly((prev) => !prev);
          }}
          className={`text-left rounded-lg border bg-light-surface-container-lowest p-4 transition-all ${
            oooOnly
              ? "border-light-error ring-1 ring-light-error"
              : "border-light-outline-variant hover:border-light-outline"
          }`}
        >
          <div className="font-label text-label-sm text-light-on-surface-variant">Active OOO Room Blocks</div>
          <div className="font-display text-display-lg text-light-error mt-1">{oooCount}</div>
        </button>
        <button
          type="button"
          onClick={() => {
            setOooOnly(false);
            setStatusFilter((prev) => (prev === "Resolved" ? "All" : "Resolved"));
          }}
          className={`text-left rounded-lg border bg-light-surface-container-lowest p-4 transition-all ${
            statusFilter === "Resolved"
              ? "border-success ring-1 ring-success"
              : "border-light-outline-variant hover:border-light-outline"
          }`}
        >
          <div className="font-label text-label-sm text-light-on-surface-variant">Resolved Tickets</div>
          <div className="font-display text-display-lg text-success mt-1">
            {tickets.filter((t) => t.status === "Resolved").length}
          </div>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3.5 flex flex-wrap items-center gap-2.5">
        <label className="relative flex items-center flex-1 min-w-[200px]">
          <span className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none" aria-hidden="true">
            search
          </span>
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search ticket ID, room, or issue..."
            className="w-full rounded-lg bg-light-surface-container-low border border-light-outline-variant pl-9 pr-3 py-1.5 text-xs text-light-on-surface placeholder:text-light-outline focus:border-accent focus:ring-1 focus:ring-accent"
          />
        </label>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "All" | "Open" | "Resolved")}
          className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-xs text-light-on-surface"
        >
          <option value="All">All Statuses</option>
          <option value="Open">Open</option>
          <option value="Resolved">Resolved</option>
        </select>
        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as "All" | "Urgent" | "High" | "Normal" | "Low")}
          className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-xs text-light-on-surface"
        >
          <option value="All">All Priorities</option>
          <option value="Urgent">Urgent</option>
          <option value="High">High</option>
          <option value="Normal">Normal</option>
          <option value="Low">Low</option>
        </select>
        <select
          aria-label="Filter by room"
          value={roomFilter}
          onChange={(e) => setRoomFilter(e.target.value)}
          className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-xs text-light-on-surface"
        >
          <option value="All">All Rooms</option>
          {uniqueTicketRooms.map((rm) => (
            <option key={rm} value={rm}>
              {rm}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs font-label text-light-on-surface-variant cursor-pointer px-1">
          <input
            type="checkbox"
            checked={oooOnly}
            onChange={(e) => setOooOnly(e.target.checked)}
            className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
          />
          <span>OOO Only</span>
        </label>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg border border-light-outline-variant bg-white hover:bg-light-surface-container-low px-2.5 py-1.5 font-label text-xs text-light-primary"
          >
            Clear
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

      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-light-on-surface-variant">Loading maintenance tickets...</div>
        ) : visible.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="font-headline text-title-md">No maintenance work orders</p>
            <p className="text-body-sm text-light-on-surface-variant">
              All physical rooms are operating normally with zero engineering blocks.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm font-label text-light-on-surface-variant">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-4">Room</th>
                <th className="py-3 px-4">Issue</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">OOO Date Block</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant text-body-sm">
              {visible.slice((page - 1) * pageSize, page * pageSize).map((t) => (
                <tr key={t.id} className="hover:bg-light-surface-container-low/50">
                  <td className="py-3 px-4 font-mono text-mono-sm">{t.id}</td>
                  <td className="py-3 px-4 font-mono text-mono-sm font-semibold">
                    <div className="flex items-center gap-2">
                      <span>{t.roomNumber}</span>
                      {t.status !== "Resolved" && (
                        <RoomStatusBadge status={t.blocksRoom ? "Blocked" : "Maintenance"} size="xs" />
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-label text-label-md text-light-on-surface">{t.title}</div>
                    {t.description && (
                      <div className="text-light-on-surface-variant text-[12px]">{t.description}</div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`rounded px-2 py-0.5 font-label text-label-sm ${priorityStyle(t.priority)}`}>
                      {t.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-mono-sm">
                    {t.blocksRoom && t.oooStartDate && t.oooEndDate ? (
                      <span className="text-light-error">
                        OOO: {t.oooStartDate} → {t.oooEndDate}
                      </span>
                    ) : (
                      <span className="text-light-on-surface-variant">None</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-label">
                    <span className={t.status === "Resolved" ? "text-success" : "text-warning"}>
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {t.status !== "Resolved" ? (
                      <button
                        type="button"
                        onClick={() => handleResolve(t)}
                        className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-label-sm"
                      >
                        Resolve &amp; Inspect
                      </button>
                    ) : (
                      <span className="text-light-on-surface-variant text-label-sm">Completed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pagination
          totalItems={visible.length}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="tickets"
        />
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Report Maintenance Issue"
        subtitle="Optionally block dates Out-of-Order (OOO) on the Tape Chart & Booking Engine"
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Room</span>
              <RoomPicker
                required
                value={roomNumber}
                onChange={(num) => setRoomNumber(num)}
                rooms={rooms}
                placeholder="Search room # or type..."
              />
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as "Low" | "Normal" | "High" | "Urgent")}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Issue Title</span>
            <input
              required
              placeholder="e.g. AC compressor leaking water"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Details &amp; Assigned Technician</span>
            <input
              placeholder="Optional technician notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          <label className="flex items-center gap-2 rounded bg-light-surface-container-low p-3 border border-light-outline-variant cursor-pointer">
            <input
              type="checkbox"
              checked={blocksRoom}
              onChange={(e) => setBlocksRoom(e.target.checked)}
              className="rounded text-light-primary"
            />
            <span className="font-label text-label-sm">
              Place Out-of-Order (OOO) date block — prevents new bookings during repair
            </span>
          </label>

          {blocksRoom && (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">OOO Start Date</span>
                <input
                  type="date"
                  required
                  value={oooStart}
                  onChange={(e) => setOooStart(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">OOO End Date</span>
                <input
                  type="date"
                  required
                  value={oooEnd}
                  onChange={(e) => setOooEnd(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-60">
              {busy ? "Creating..." : "Create Work Order"}
            </button>
          </div>
        </form>
      </Modal>
      </div>
      )}

      <RoomBlockModal
        open={blockModalOpen}
        onClose={() => {
          setBlockModalOpen(false);
          setEditingBlock(null);
        }}
        onSaved={async () => {
          await Promise.all([reloadBlocks(), reloadRooms(), reload()]);
        }}
        propertyId={activeProperty?.uuid}
        rooms={rooms}
        editingBlock={editingBlock}
        canOwnerBlock={canOwnerBlock}
      />
    </div>
  );
}
