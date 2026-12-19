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
  category?: string;
  priority: "Low" | "Normal" | "High" | "Urgent";
  status: "Open" | "In Progress" | "Resolved";
  blocksRoom: boolean;
  oooStartDate: string | null;
  oooEndDate: string | null;
  reportedBy: string;
  assignedTo: string | null;
  assignedBy?: string;
  assignedAt?: string | null;
  startedAt?: string | null;
  resolvedBy?: string;
  resolutionNotes?: string;
  estimatedCost?: number;
  resolvedAt: string | null;
  createdAt: string | null;
}

interface MaintenanceEvent {
  id: string;
  ticketCode?: string;
  eventType: string;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  fromStatus: string;
  toStatus: string;
  assignedTo: string | null;
  notes: string;
  createdAt: string | null;
}

interface StaffOption {
  id: string;
  name: string;
  role: string;
}

const FAULT_CATEGORIES = [
  "General",
  "Plumbing",
  "Electrical",
  "HVAC / AC",
  "Furniture / Carpentry",
  "IT / Wi-Fi",
  "Appliances",
];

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
  const { data: staffList } = useServiceData<StaffOption[]>("/staff", []);

  const [sectionTab, setSectionTab] = useState<"tickets" | "blocks" | "history">("tickets");
  const [blockFilter, setBlockFilter] = useState<"ALL" | "MAINTENANCE_ALL" | "OWNER" | "RELEASED">("ALL");
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<RoomBlockItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [localSearch, setLocalSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | "Open" | "In Progress" | "Resolved">("All");
  const [priorityFilter, setPriorityFilter] = useState<"All" | "Urgent" | "High" | "Normal" | "Low">("All");
  const [roomFilter, setRoomFilter] = useState("All");
  const [oooOnly, setOooOnly] = useState(false);
  const [roomNumber, setRoomNumber] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [priority, setPriority] = useState<"Low" | "Normal" | "High" | "Urgent">("High");
  const [blocksRoom, setBlocksRoom] = useState(true);
  const [oooStart, setOooStart] = useState(new Date().toISOString().slice(0, 10));
  const [oooEnd, setOooEnd] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [assignedTo, setAssignedTo] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("0");

  // Assign / Close / Ticket History / Room History states
  const [assignTarget, setAssignTarget] = useState<MaintenanceTicket | null>(null);
  const [assignTech, setAssignTech] = useState("");
  const [assignNotes, setAssignNotes] = useState("");
  const [resolveTarget, setResolveTarget] = useState<MaintenanceTicket | null>(null);
  const [resolveNotes, setResolveNotes] = useState("");
  const [resolveCost, setResolveCost] = useState("");
  const [historyTarget, setHistoryTarget] = useState<MaintenanceTicket | null>(null);
  const [ticketEvents, setTicketEvents] = useState<MaintenanceEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [roomHistTarget, setRoomHistTarget] = useState("");
  const [roomHistData, setRoomHistData] = useState<{
    roomNumber: string;
    summary: { totalFaults: number; openFaults: number; resolvedFaults: number; totalCost: number };
    tickets: MaintenanceTicket[];
    events: MaintenanceEvent[];
  } | null>(null);
  const [roomHistLoading, setRoomHistLoading] = useState(false);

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
      if (statusFilter === "Open" && t.status !== "Open") return false;
      if (statusFilter === "In Progress" && t.status !== "In Progress") return false;
      if (statusFilter === "Resolved" && t.status !== "Resolved") return false;
      if (priorityFilter !== "All" && t.priority !== priorityFilter) return false;
      if (roomFilter !== "All" && t.roomNumber !== roomFilter) return false;
      if (oooOnly && !(t.blocksRoom && t.status !== "Resolved")) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.roomNumber.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        (t.assignedTo || "").toLowerCase().includes(q) ||
        (t.category || "").toLowerCase().includes(q) ||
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
          category,
          priority,
          blocksRoom,
          oooStartDate: blocksRoom ? oooStart : null,
          oooEndDate: blocksRoom ? oooEnd : null,
          assignedTo: assignedTo.trim() || null,
          estimatedCost: Number(estimatedCost) || 0,
        }),
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setAssignedTo("");
      setEstimatedCost("0");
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

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || assignTech.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/maintenance/${encodeURIComponent(assignTarget.id)}/assign`, {
        method: "POST",
        body: JSON.stringify({ assignedTo: assignTech.trim(), notes: assignNotes.trim() }),
      });
      setAssignTarget(null);
      setAssignTech("");
      setAssignNotes("");
      await reload();
      setNotice(`Assigned ${assignTarget.id} (${assignTarget.roomNumber}) to ${assignTech.trim()} → In Progress.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign technician");
    } finally {
      setBusy(false);
    }
  };

  const openResolveModal = (ticket: MaintenanceTicket) => {
    setResolveTarget(ticket);
    setResolveNotes(ticket.resolutionNotes || "");
    setResolveCost(String(ticket.estimatedCost ?? 0));
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ housekeepingTask: string }>(
        `/maintenance/${encodeURIComponent(resolveTarget.id)}/resolve`,
        {
          method: "POST",
          body: JSON.stringify({
            resolutionNotes: resolveNotes.trim() || "Repaired and ready for housekeeping inspection",
            actualCost: resolveCost.trim() ? Number(resolveCost) : undefined,
          }),
        }
      );
      const closedCode = resolveTarget.id;
      const closedRoom = resolveTarget.roomNumber;
      setResolveTarget(null);
      await Promise.all([reload(), reloadRooms(), reloadBlocks()]);
      broadcastRoomStatusChanged({
        roomNumber: closedRoom,
        status: "Dirty",
        propertyId: activeProperty?.uuid,
      });
      setNotice(
        `Closed ${closedCode} (${closedRoom}). OOO block released & Housekeeping task ${res.housekeepingTask} auto-created (Room → Dirty).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to close maintenance fault");
    } finally {
      setBusy(false);
    }
  };

  const handleReopenTicket = async (ticket: MaintenanceTicket) => {
    const reason = window.prompt(`Reopen ${ticket.id} (${ticket.roomNumber})? Enter reason:`, "Fault recurred");
    if (!reason || reason.trim().length < 2) return;
    setError(null);
    try {
      await apiFetch(`/maintenance/${encodeURIComponent(ticket.id)}/reopen`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim() }),
      });
      await reload();
      setNotice(`Reopened ${ticket.id} (${ticket.roomNumber}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reopen ticket");
    }
  };

  const openTicketHistory = async (ticket: MaintenanceTicket) => {
    setHistoryTarget(ticket);
    setTicketEvents([]);
    setEventsLoading(true);
    try {
      const res = await apiFetch<{ events: MaintenanceEvent[] }>(`/maintenance/${encodeURIComponent(ticket.id)}/history`);
      setTicketEvents(res.events || []);
    } catch {
      setTicketEvents([]);
    } finally {
      setEventsLoading(false);
    }
  };

  const loadRoomHistory = async (rn: string) => {
    const clean = rn.trim();
    if (!clean) return;
    setRoomHistTarget(clean);
    setSectionTab("history");
    setRoomHistLoading(true);
    try {
      const res = await apiFetch<{
        roomNumber: string;
        summary: { totalFaults: number; openFaults: number; resolvedFaults: number; totalCost: number };
        tickets: MaintenanceTicket[];
        events: MaintenanceEvent[];
      }>(`/maintenance/rooms/${encodeURIComponent(clean)}/history`);
      setRoomHistData(res);
    } catch {
      setRoomHistData(null);
    } finally {
      setRoomHistLoading(false);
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
      <div className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-2">
        <button
          type="button"
          onClick={() => setSectionTab("tickets")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            sectionTab === "tickets"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Maintenance Fault Log ({tickets.length})
        </button>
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
          onClick={() => {
            setSectionTab("history");
            if (!roomHistTarget && rooms[0]?.number) {
              void loadRoomHistory(rooms[0].number);
            }
          }}
          className={`px-4 py-2 rounded font-label text-label-md ${
            sectionTab === "history"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Room Repair History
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
          onChange={(e) => setStatusFilter(e.target.value as "All" | "Open" | "In Progress" | "Resolved")}
          className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-xs text-light-on-surface"
        >
          <option value="All">All Statuses</option>
          <option value="Open">Open (Unassigned)</option>
          <option value="In Progress">In Progress (Assigned)</option>
          <option value="Resolved">Resolved / Closed</option>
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
                <th className="py-3 px-4">Fault &amp; Category</th>
                <th className="py-3 px-4">Assigned To</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">OOO Date Block</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant text-body-sm">
              {visible.slice((page - 1) * pageSize, page * pageSize).map((t) => (
                <tr key={t.id} className="hover:bg-light-surface-container-low/50">
                  <td className="py-3 px-4 font-mono text-mono-sm">
                    <div>{t.id}</div>
                    <div className="text-[10px] text-light-on-surface-variant">
                      {t.createdAt ? t.createdAt.slice(0, 10) : ""}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-mono-sm font-semibold">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => loadRoomHistory(t.roomNumber)}
                        title={`View full repair history for ${t.roomNumber}`}
                        className="hover:underline text-light-primary"
                      >
                        {t.roomNumber}
                      </button>
                      {t.status !== "Resolved" && (
                        <RoomStatusBadge status={t.blocksRoom ? "Blocked" : "Maintenance"} size="xs" />
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <span className="font-label text-label-md text-light-on-surface">{t.title}</span>
                      {t.category && (
                        <span className="rounded bg-slate-100 text-slate-700 px-1.5 py-0.5 text-[10px] font-label">
                          {t.category}
                        </span>
                      )}
                    </div>
                    {t.description && (
                      <div className="text-light-on-surface-variant text-[12px]">{t.description}</div>
                    )}
                    {t.resolutionNotes && (
                      <div className="text-emerald-700 text-[11px] mt-0.5">
                        Resolution: {t.resolutionNotes}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {t.assignedTo ? (
                      <span className="rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-0.5 font-label">
                        {t.assignedTo}
                      </span>
                    ) : (
                      <span className="text-light-on-surface-variant italic">Unassigned</span>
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
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                        t.status === "Resolved"
                          ? "bg-[#DCFCE7] text-[#166534]"
                          : t.status === "In Progress"
                            ? "bg-[#DBEAFE] text-[#1E40AF]"
                            : "bg-[#FEF3C7] text-[#92400E]"
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openTicketHistory(t)}
                        className="rounded border border-light-outline-variant px-2 py-1 font-label text-[11px] hover:bg-light-surface-container-low"
                      >
                        Timeline
                      </button>
                      {t.status !== "Resolved" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setAssignTarget(t);
                              setAssignTech(t.assignedTo || staffList[0]?.name || "");
                              setAssignNotes("");
                            }}
                            className="rounded border border-indigo-300 bg-indigo-50 text-indigo-800 px-2.5 py-1 font-label text-[11px] hover:bg-indigo-100"
                          >
                            {t.assignedTo ? "Reassign" : "Assign"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openResolveModal(t)}
                            className="rounded bg-light-primary text-light-on-primary px-2.5 py-1 font-label text-[11px]"
                          >
                            Close Fault
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleReopenTicket(t)}
                          className="rounded border border-amber-300 text-amber-800 px-2 py-1 font-label text-[11px] hover:bg-amber-50"
                        >
                          Reopen
                        </button>
                      )}
                    </div>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Fault Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                {FAULT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Assign Technician (Optional)</span>
              <input
                list="maint-staff-options"
                placeholder="Select or type technician name..."
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
              <datalist id="maint-staff-options">
                {staffList.map((s) => (
                  <option key={s.id} value={s.name}>{s.role}</option>
                ))}
              </datalist>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Fault Description &amp; Notes</span>
            <input
              placeholder="Describe the issue in detail..."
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

      {sectionTab === "history" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <span className="font-label text-label-sm block mb-1">Inspect Maintenance History by Unit</span>
              <RoomPicker
                value={roomHistTarget}
                onChange={(num) => void loadRoomHistory(num)}
                rooms={rooms}
                placeholder="Select room, villa, or dorm unit..."
              />
            </div>
            {roomHistData && (
              <div className="flex flex-wrap gap-3 text-xs">
                <div className="rounded border border-light-outline-variant px-3 py-2">
                  <span className="text-light-on-surface-variant block">Total Faults</span>
                  <strong className="text-base">{roomHistData.summary.totalFaults}</strong>
                </div>
                <div className="rounded border border-light-outline-variant px-3 py-2">
                  <span className="text-light-on-surface-variant block">Open / Active</span>
                  <strong className="text-base text-warning">{roomHistData.summary.openFaults}</strong>
                </div>
                <div className="rounded border border-light-outline-variant px-3 py-2">
                  <span className="text-light-on-surface-variant block">Resolved</span>
                  <strong className="text-base text-success">{roomHistData.summary.resolvedFaults}</strong>
                </div>
              </div>
            )}
          </div>

          {roomHistLoading ? (
            <div className="p-8 text-center text-light-on-surface-variant">Loading unit repair history...</div>
          ) : roomHistData ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-3">
                <h3 className="font-headline text-title-sm">
                  Work Orders for {roomHistData.roomNumber} ({roomHistData.tickets.length})
                </h3>
                {roomHistData.tickets.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant">Zero faults recorded for this room.</p>
                ) : (
                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                    {roomHistData.tickets.map((t) => (
                      <div key={t.id} className="rounded border border-light-outline-variant p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold">{t.id} · {t.title}</span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-label">{t.status}</span>
                        </div>
                        <div className="text-light-on-surface-variant">
                          Category: {t.category || "General"} · Priority: {t.priority} · Assigned: {t.assignedTo || "Unassigned"}
                        </div>
                        {t.resolutionNotes && (
                          <div className="text-emerald-700">Resolution: {t.resolutionNotes}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-3">
                <h3 className="font-headline text-title-sm">
                  Chronological Repair Audit Log ({roomHistData.events.length})
                </h3>
                {roomHistData.events.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant">No timeline events recorded.</p>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto text-xs">
                    {roomHistData.events.map((ev) => (
                      <div key={ev.id} className="border-b border-light-outline-variant/60 pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold uppercase text-[11px] text-light-primary">
                            {ev.ticketCode ? `${ev.ticketCode} · ` : ""}{ev.eventType}
                          </span>
                          <span className="font-mono text-[10px] text-light-on-surface-variant">
                            {ev.createdAt ? ev.createdAt.slice(0, 16).replace("T", " ") : ""}
                          </span>
                        </div>
                        <div className="text-light-on-surface mt-0.5">{ev.notes}</div>
                        <div className="text-[11px] text-light-on-surface-variant">
                          By {ev.actorName || ev.actorEmail || "Staff"} ({ev.actorRole || "Staff"})
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-light-on-surface-variant">Select a room to view its repair history.</div>
          )}
        </div>
      )}

      {/* Assign Technician Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={assignTarget ? `Assign Fault · ${assignTarget.id} (${assignTarget.roomNumber})` : "Assign Fault"}
        subtitle="Moves ticket to In Progress and records assignment in Maintenance Audit Log"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Technician / Staff Member</span>
            <input
              required
              minLength={2}
              list="assign-staff-options"
              value={assignTech}
              onChange={(e) => setAssignTech(e.target.value)}
              placeholder="e.g. Kamal Perera"
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
            <datalist id="assign-staff-options">
              {staffList.map((s) => (
                <option key={s.id} value={s.name}>{s.role}</option>
              ))}
            </datalist>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Instructions / Assignment Note (Optional)</span>
            <input
              value={assignNotes}
              onChange={(e) => setAssignNotes(e.target.value)}
              placeholder="e.g. Replace AC capacitor and test cooling"
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAssignTarget(null)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-60">
              {busy ? "Assigning..." : "Confirm Assignment"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Close / Resolve Fault Modal */}
      <Modal
        open={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={resolveTarget ? `Close Fault · ${resolveTarget.id} (${resolveTarget.roomNumber})` : "Close Fault"}
        subtitle="Releases OOO block (if any), sets room → Dirty, and creates a Housekeeping inspection task"
      >
        <form onSubmit={handleResolveSubmit} className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Resolution / Repair Summary</span>
            <textarea
              rows={3}
              required
              value={resolveNotes}
              onChange={(e) => setResolveNotes(e.target.value)}
              placeholder="What was fixed or replaced?"
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Repair Cost (Optional)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={resolveCost}
              onChange={(e) => setResolveCost(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setResolveTarget(null)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-60">
              {busy ? "Closing..." : "Close & Create HK Inspection"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Ticket Event Timeline Modal */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={historyTarget ? `Fault Timeline · ${historyTarget.id} (${historyTarget.roomNumber})` : "Fault Timeline"}
        subtitle={historyTarget?.title || ""}
      >
        {eventsLoading ? (
          <div className="py-6 text-center text-sm text-light-on-surface-variant">Loading fault history...</div>
        ) : ticketEvents.length === 0 ? (
          <div className="py-6 text-center text-sm text-light-on-surface-variant">No log events recorded yet.</div>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto text-xs">
            {ticketEvents.map((ev) => (
              <div key={ev.id} className="rounded border border-light-outline-variant p-2.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold uppercase text-light-primary">
                    {ev.eventType} {ev.fromStatus || ev.toStatus ? `(${ev.fromStatus || "New"} → ${ev.toStatus})` : ""}
                  </span>
                  <span className="font-mono text-[10px] text-light-on-surface-variant">
                    {ev.createdAt ? ev.createdAt.slice(0, 16).replace("T", " ") : ""}
                  </span>
                </div>
                {ev.notes && <div className="text-light-on-surface">{ev.notes}</div>}
                <div className="text-[11px] text-light-on-surface-variant">
                  Actor: {ev.actorName || ev.actorEmail} ({ev.actorRole})
                  {ev.assignedTo ? ` · Assigned To: ${ev.assignedTo}` : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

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
