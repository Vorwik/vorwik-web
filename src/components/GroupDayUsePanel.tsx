"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { GuestPicker } from "@/components/GuestPicker";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { formatRoomLabel, RoomPicker } from "@/components/RoomPicker";
import { type Guest } from "@/data/mockData";
import { apiFetch } from "@/lib/api";
import { isRestrictingRoomStatus } from "@/lib/roomStatus";
import { openWhatsAppLink } from "@/lib/whatsapp";

interface GroupSummary {
  groupCode: string;
  groupName?: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  roomsCount: number;
  checkedInCount: number;
  pendingCount: number;
  totalAmount: number;
  roomNumbers: string[];
  reservationCodes: string[];
}

interface GroupRoomDetail {
  id: string;
  code: string;
  guestName: string;
  email: string;
  phone: string;
  roomNumber: string;
  roomType: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  nights: number;
  nightlyRate: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  currency: string;
  paymentStatus: string;
  bookingStatus: string;
}

interface GroupDetail {
  groupCode: string;
  groupName: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  nights: number;
  currency: string;
  roomsCount: number;
  checkedInCount: number;
  pendingCount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  rooms: GroupRoomDetail[];
}

interface LiveRoom {
  id: string;
  number: string;
  unitName?: string;
  type: string;
  category?: string;
  operationalStatus?: string;
  baseRate?: number;
  floor: number;
  occupancy: "Occupied" | "Reserved" | "Available" | "Maintenance" | "Blocked" | "Out of Order";
  housekeeping: string;
}

interface SelectedGroupRoom {
  roomNumber: string;
  roomType: string;
  guestName: string;
  nightlyRate: number;
}

export function GroupDayUsePanel({
  onChanged,
  embedded = false,
}: {
  onChanged?: () => void;
  embedded?: boolean;
}) {
  const { selectedProperty } = useAppContext();
  const { data: liveRooms } = useServiceData<LiveRoom[]>("/rooms", []);
  const { data: liveGuests } = useServiceData<Guest[]>("/guests", []);
  const currency = selectedProperty.currencyCode || "USD";

  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [groupPage, setGroupPage] = useState(1);
  const [groupPageSize, setGroupPageSize] = useState(8);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Day-Use Modal state
  const [dayUseOpen, setDayUseOpen] = useState(false);
  const [duGuest, setDuGuest] = useState("");
  const [duRoom, setDuRoom] = useState("");
  const [duDate, setDuDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [duStart, setDuStart] = useState("10:00");
  const [duEnd, setDuEnd] = useState("17:00");
  const [duRate, setDuRate] = useState("65");

  // Group Booking Modal state
  const [groupOpen, setGroupOpen] = useState(false);
  const [grpName, setGrpName] = useState("");
  const [grpIn, setGrpIn] = useState(() => new Date().toISOString().slice(0, 10));
  const [grpOut, setGrpOut] = useState(() => new Date(Date.now() + 86400_000 * 2).toISOString().slice(0, 10));
  const [roomSearch, setRoomSearch] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [selectedRooms, setSelectedRooms] = useState<SelectedGroupRoom[]>([]);
  const [customRoomNum, setCustomRoomNum] = useState("");
  const [grpUnavailable, setGrpUnavailable] = useState<Set<string>>(new Set());
  const [duUnavailable, setDuUnavailable] = useState<Set<string>>(new Set());

  // Reinstate Modal state
  const [reinstateOpen, setReinstateOpen] = useState(false);
  const [rsCode, setRsCode] = useState("");
  const [rsReason, setRsReason] = useState("");

  // Group Details Popup state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [groupDetail, setGroupDetail] = useState<GroupDetail | null>(null);

  async function openGroupDetails(groupCode: string) {
    setDetailOpen(true);
    setDetailLoading(true);
    setError("");
    const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    try {
      const data = await apiFetch<GroupDetail>(`/reservations/groups/${encodeURIComponent(groupCode)}${pq}`);
      setGroupDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load group details.");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3500);
  };

  const loadGroups = useCallback(async () => {
    const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    try {
      const data = await apiFetch<GroupSummary[]>(`/reservations/groups${pq}`);
      setGroups(data);
    } catch {
      /* ignore */
    }
  }, [selectedProperty.uuid]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  // Live date-range availability check for Group Booking modal
  useEffect(() => {
    if (!groupOpen || !grpIn || !grpOut || grpOut <= grpIn) return;
    let cancelled = false;
    const pq = selectedProperty.uuid ? `&property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    apiFetch<{ availableRooms?: Array<{ number: string }>; unavailableRoomNumbers?: string[] }>(
      `/availability/quote?check_in=${encodeURIComponent(grpIn)}&check_out=${encodeURIComponent(grpOut)}${pq}`
    )
      .then((res) => {
        if (cancelled) return;
        const availSet = new Set((res.availableRooms || []).map((r) => r.number));
        const unavail = new Set<string>(res.unavailableRoomNumbers || []);
        liveRooms.forEach((rm) => {
          if (availSet.size > 0 && !availSet.has(rm.number)) unavail.add(rm.number);
          if (isRestrictingRoomStatus(rm.operationalStatus || rm.occupancy)) unavail.add(rm.number);
        });
        setGrpUnavailable(unavail);
        // Auto-remove any previously selected room that is unavailable for the new date range
        setSelectedRooms((prev) => prev.filter((item) => !unavail.has(item.roomNumber)));
      })
      .catch(() => {
        if (cancelled) return;
        // Fallback: at minimum block rooms currently Occupied (if range includes today) or Maintenance/Blocked
        const todayStr = new Date().toISOString().slice(0, 10);
        const includesToday = grpIn <= todayStr && todayStr < grpOut;
        const unavail = new Set<string>();
        liveRooms.forEach((rm) => {
          if (
            isRestrictingRoomStatus(rm.operationalStatus || rm.occupancy) ||
            (includesToday && rm.occupancy === "Occupied")
          ) {
            unavail.add(rm.number);
          }
        });
        setGrpUnavailable(unavail);
      });
    return () => {
      cancelled = true;
    };
  }, [groupOpen, grpIn, grpOut, selectedProperty.uuid, liveRooms]);

  // Live date-range availability check for Day-Use modal
  useEffect(() => {
    if (!dayUseOpen || !duDate) return;
    let cancelled = false;
    const nextDay = new Date(new Date(duDate).getTime() + 86400_000).toISOString().slice(0, 10);
    const pq = selectedProperty.uuid ? `&property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    apiFetch<{ availableRooms?: Array<{ number: string }>; unavailableRoomNumbers?: string[] }>(
      `/availability/quote?check_in=${encodeURIComponent(duDate)}&check_out=${encodeURIComponent(nextDay)}${pq}`
    )
      .then((res) => {
        if (cancelled) return;
        const availSet = new Set((res.availableRooms || []).map((r) => r.number));
        const unavail = new Set<string>(res.unavailableRoomNumbers || []);
        liveRooms.forEach((rm) => {
          if (availSet.size > 0 && !availSet.has(rm.number)) unavail.add(rm.number);
          if (isRestrictingRoomStatus(rm.operationalStatus || rm.occupancy)) unavail.add(rm.number);
        });
        setDuUnavailable(unavail);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      cancelled = true;
    };
  }, [dayUseOpen, duDate, selectedProperty.uuid, liveRooms]);

  const isRoomBlockedForGroupDates = useCallback(
    (room: LiveRoom) => {
      if (grpUnavailable.has(room.number)) return true;
      if (isRestrictingRoomStatus(room.operationalStatus || room.occupancy)) {
        return true;
      }
      const todayStr = new Date().toISOString().slice(0, 10);
      if (grpIn <= todayStr && todayStr < grpOut && room.occupancy === "Occupied") return true;
      return false;
    },
    [grpUnavailable, grpIn, grpOut]
  );

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return liveRooms.filter((r) => {
      if (onlyAvailable && isRoomBlockedForGroupDates(r)) return false;
      if (!q) return true;
      return (
        r.number.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        `floor ${r.floor}`.includes(q) ||
        `f${r.floor}`.includes(q) ||
        r.occupancy.toLowerCase().includes(q)
      );
    });
  }, [liveRooms, roomSearch, onlyAvailable, isRoomBlockedForGroupDates]);

  const selectedRoomNumbers = useMemo(
    () => new Set(selectedRooms.map((r) => r.roomNumber)),
    [selectedRooms]
  );

  const grpNights = useMemo(() => {
    const d1 = new Date(grpIn);
    const d2 = new Date(grpOut);
    const diff = Math.round((d2.getTime() - d1.getTime()) / 86400_000);
    return Number.isFinite(diff) && diff > 0 ? diff : 1;
  }, [grpIn, grpOut]);

  const grpEstimatedTotal = useMemo(
    () => selectedRooms.reduce((sum, r) => sum + (Number(r.nightlyRate) || 0) * grpNights, 0),
    [selectedRooms, grpNights]
  );

  function toggleRoomSelection(room: LiveRoom) {
    if (isRoomBlockedForGroupDates(room)) return;
    setSelectedRooms((prev) => {
      const exists = prev.some((item) => item.roomNumber === room.number);
      if (exists) {
        return prev.filter((item) => item.roomNumber !== room.number);
      }
      return [
        ...prev,
        {
          roomNumber: room.number,
          roomType: room.type || "Deluxe",
          guestName: grpName.trim() ? `${grpName.trim()} - ${formatRoomLabel(room.number)}` : "",
          nightlyRate: Number(room.baseRate) > 0 ? Number(room.baseRate) : 120,
        },
      ];
    });
  }

  function addCustomRoom() {
    const num = customRoomNum.trim();
    if (!num) return;
    if (grpUnavailable.has(num)) {
      setError(`${formatRoomLabel(num)} is already occupied or blocked for ${grpIn} to ${grpOut}.`);
      return;
    }
    if (selectedRoomNumbers.has(num)) {
      setCustomRoomNum("");
      return;
    }
    setSelectedRooms((prev) => [
      ...prev,
      {
        roomNumber: num,
        roomType: "Deluxe",
        guestName: grpName.trim() ? `${grpName.trim()} - ${formatRoomLabel(num)}` : "",
        nightlyRate: 120,
      },
    ]);
    setCustomRoomNum("");
  }

  function updateSelectedRoom(roomNumber: string, patch: Partial<SelectedGroupRoom>) {
    setSelectedRooms((prev) =>
      prev.map((r) => (r.roomNumber === roomNumber ? { ...r, ...patch } : r))
    );
  }

  function removeSelectedRoom(roomNumber: string) {
    setSelectedRooms((prev) => prev.filter((r) => r.roomNumber !== roomNumber));
  }

  async function submitDayUse(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!duRoom.trim()) {
      setError("Please select or enter a room number.");
      return;
    }
    try {
      const res = await apiFetch<{ code: string }>("/reservations/day-use", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          guestName: duGuest,
          roomNumber: duRoom.trim(),
          useDate: duDate,
          startTime: duStart,
          endTime: duEnd,
          rate: Number(duRate) || 0,
        }),
      });
      setDayUseOpen(false);
      setDuGuest("");
      setDuRoom("");
      notify(`Day-Use booking ${res.code} created (${duStart}–${duEnd}).`);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create Day-Use booking.");
    }
  }

  async function submitGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (selectedRooms.length === 0) {
      setError("Please search and select at least one room for the group booking.");
      return;
    }
    const payloadRooms = selectedRooms.map((r, idx) => ({
      roomNumber: r.roomNumber,
      guestName: r.guestName.trim() || `${grpName.trim() || "Group"} Guest ${idx + 1}`,
      roomType: r.roomType || "Deluxe",
      nightlyRate: Number(r.nightlyRate) || 100,
    }));
    try {
      const res = await apiFetch<{ groupCode: string; roomsCount: number }>("/reservations/group", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          groupName: grpName,
          checkInDate: grpIn,
          checkOutDate: grpOut,
          rooms: payloadRooms,
        }),
      });
      setGroupOpen(false);
      setGrpName("");
      setRoomSearch("");
      setSelectedRooms([]);
      notify(`Group ${res.groupCode} created with ${res.roomsCount} linked room(s).`);
      loadGroups();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create group booking.");
    }
  }

  async function bulkCheckIn(groupCode: string) {
    setError("");
    try {
      const res = await apiFetch<{ checkedInCount: number }>(`/reservations/groups/${groupCode}/checkin`, {
        method: "POST",
      });
      notify(`Checked in ${res.checkedInCount} room(s) for Group ${groupCode}.`);
      loadGroups();
      if (detailOpen && groupDetail?.groupCode === groupCode) {
        openGroupDetails(groupCode);
      }
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Group check-in failed.");
    }
  }

  async function submitReinstate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch(`/reservations/${encodeURIComponent(rsCode.trim())}/reinstate`, {
        method: "POST",
        body: JSON.stringify({ reason: rsReason }),
      });
      setReinstateOpen(false);
      setRsCode("");
      setRsReason("");
      notify(`Reservation ${rsCode.trim()} reinstated to Confirmed (audited).`);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reinstate reservation.");
    }
  }

  return (
    <section className={`${embedded ? "mt-0" : "mt-6"} rounded-2xl bg-white border border-slate-200 p-5 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Group Check-In, Day-Use Rooms &amp; Reinstatements</h2>
          <p className="text-xs text-slate-500">
            Sell same-day Day-Use rooms without blocking overnight inventory, check in multi-room groups in 1 click, or reinstate bookings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setDayUseOpen(true)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            + Day-Use Room
          </button>
          <button type="button" onClick={() => setGroupOpen(true)} className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold hover:bg-[#145240]">
            + Group Booking
          </button>
          <button type="button" onClick={() => setReinstateOpen(true)} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
            Reinstate Booking
          </button>
        </div>
      </div>

      {toast && <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs text-[#065F46]">{toast}</div>}
      {error && <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#B91C1C]">{error}</div>}

      {groups.length === 0 ? (
        <p className="text-xs text-slate-500">No multi-room group blocks yet. Click &ldquo;+ Group Booking&rdquo; to create a linked group.</p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {groups.slice((groupPage - 1) * groupPageSize, groupPage * groupPageSize).map((g) => (
            <div
              key={g.groupCode}
              onClick={() => openGroupDetails(g.groupCode)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openGroupDetails(g.groupCode);
                }
              }}
              className="rounded-xl border border-slate-200 hover:border-[#0D3B2E]/50 hover:bg-slate-50/70 transition-colors p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-[#0D3B2E]">{g.groupCode}</span>
                  {g.groupName && g.groupName !== g.groupCode && (
                    <span className="text-xs font-semibold text-slate-900 truncate">{g.groupName}</span>
                  )}
                  <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[11px] font-semibold">
                    {g.roomsCount} rooms ({g.roomNumbers.join(", ")})
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  {g.checkInDate} &rarr; {g.checkOutDate} · {g.checkedInCount}/{g.roomsCount} checked in ·{" "}
                  <span className="font-mono font-semibold text-slate-800">
                    {currency} {g.totalAmount.toLocaleString("en-US")}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => openGroupDetails(g.groupCode)}
                  className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  View Details
                </button>
                {g.pendingCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => bulkCheckIn(g.groupCode)}
                    className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    1-Click Check-In ({g.pendingCount})
                  </button>
                ) : (
                  <span className="rounded-full bg-[#ECFDF5] text-[#065F46] px-2.5 py-1 text-[11px] font-semibold">
                    All Checked In
                  </span>
                )}
              </div>
            </div>
          ))}
          </div>
          {groups.length > groupPageSize && (
            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <Pagination
                totalItems={groups.length}
                currentPage={groupPage}
                pageSize={groupPageSize}
                onPageChange={setGroupPage}
                onPageSizeChange={setGroupPageSize}
                pageSizeOptions={[8, 16, 24]}
                itemLabel="group blocks"
              />
            </div>
          )}
        </div>
      )}

      {/* Modal: Day-Use */}
      <Modal open={dayUseOpen} onClose={() => setDayUseOpen(false)} title="Create Day-Use Room Booking">
        <form onSubmit={submitDayUse} className="space-y-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">Guest</span>
            <GuestPicker
              required
              value={duGuest}
              onChange={(name) => setDuGuest(name)}
              guests={liveGuests}
              placeholder="Search guest profile or type full name..."
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">Room</span>
            <RoomPicker
              required
              value={duRoom}
              onChange={(num, rm) => {
                setDuRoom(num);
                if (rm?.baseRate && Number(rm.baseRate) > 0) {
                  setDuRate(String(Math.round(Number(rm.baseRate) * 0.5)));
                }
              }}
              rooms={liveRooms}
              unavailableRoomNumbers={duUnavailable}
              showAvailableToggle
              placeholder="Search room #, type, or floor..."
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Date</span>
              <input type="date" required value={duDate} onChange={(e) => setDuDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Start</span>
              <input type="time" value={duStart} onChange={(e) => setDuStart(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">End</span>
              <input type="time" value={duEnd} onChange={(e) => setDuEnd(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">Day-Use Rate ({currency})</span>
            <input type="number" step="0.01" required value={duRate} onChange={(e) => setDuRate(e.target.value)} placeholder="Day-Use Rate" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          </label>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Create Day-Use Booking</button>
        </form>
      </Modal>

      {/* Modal: Multi-Room Group Booking — Spacious Left/Right Split Layout */}
      <Modal
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        size="xl"
        title="Create Multi-Room Group Booking"
        subtitle="Select rooms on the right, then assign guest profiles and nightly rates on the left"
      >
        <form onSubmit={submitGroup} className="space-y-4">
          {/* Top Bar: Group Name & Stay Dates */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <label className="md:col-span-6 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Group / Tour Name</span>
              <input
                type="text"
                required
                value={grpName}
                onChange={(e) => setGrpName(e.target.value)}
                placeholder="e.g. Silva Wedding, Colombo Corp Retreat"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Check-In</span>
              <input type="date" required value={grpIn} onChange={(e) => setGrpIn(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Check-Out</span>
              <input type="date" required value={grpOut} onChange={(e) => setGrpOut(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </label>
          </div>

          {/* Two-Column Desktop Split: Left = Selected Rooms, Right = Search & Pick Rooms */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Selected Rooms & Guest Assignment */}
            <div className="lg:col-span-6 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-800">
                  Selected Rooms ({selectedRooms.length})
                </span>
                <span className="font-mono text-xs font-semibold text-[#0D3B2E] tabular-nums">
                  {grpNights} {grpNights === 1 ? "night" : "nights"} · Est. {currency}{" "}
                  {grpEstimatedTotal.toLocaleString("en-US")}
                </span>
              </div>

              {selectedRooms.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-lg border border-dashed border-slate-300 bg-white/70">
                  <span className="material-symbols-outlined text-[28px] text-slate-400">bed</span>
                  <p className="text-xs font-semibold text-slate-600 mt-1">No rooms selected yet</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pick one or more rooms from the searchable list on the right.
                  </p>
                </div>
              ) : (
                <div className="max-h-[340px] overflow-y-auto space-y-2.5 pr-1">
                  {selectedRooms.map((item) => (
                    <div
                      key={item.roomNumber}
                      className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-bold text-[#0D3B2E]">
                            {formatRoomLabel(item.roomNumber)}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">{item.roomType}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-slate-400 font-mono">{currency}</span>
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={item.nightlyRate}
                              onChange={(e) =>
                                updateSelectedRoom(item.roomNumber, {
                                  nightlyRate: Number(e.target.value) || 0,
                                })
                              }
                              aria-label={`Nightly rate for ${item.roomNumber}`}
                              className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-mono text-right"
                            />
                            <span className="text-[10px] text-slate-400">/nt</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeSelectedRoom(item.roomNumber)}
                            aria-label={`Remove ${item.roomNumber}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 text-sm font-bold"
                          >
                            ×
                          </button>
                        </div>
                      </div>

                      <GuestPicker
                        compact
                        value={item.guestName}
                        onChange={(name) =>
                          updateSelectedRoom(item.roomNumber, { guestName: name })
                        }
                        guests={liveGuests}
                        placeholder="Search guest profile or type guest name..."
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Search & Select Rooms */}
            <div className="lg:col-span-6 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-800">
                  Available Property Rooms ({liveRooms.length})
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="rounded border-slate-300 text-[#0D3B2E] focus:ring-[#0D3B2E]"
                  />
                  Available only
                </label>
              </div>

              <div className="relative">
                <span className="material-symbols-outlined text-[17px] text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="search"
                  value={roomSearch}
                  onChange={(e) => setRoomSearch(e.target.value)}
                  placeholder="Search room #, type, floor, or status..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
                />
              </div>

              <div className="max-h-[260px] overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-slate-50/30">
                {filteredRooms.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">
                    {liveRooms.length === 0
                      ? "No rooms configured yet. Add a custom room number below."
                      : "No rooms match your search."}
                  </div>
                ) : (
                  filteredRooms.map((room) => {
                    const isSelected = selectedRoomNumbers.has(room.number);
                    const isBlocked = isRoomBlockedForGroupDates(room);
                    return (
                      <button
                        key={room.id}
                        type="button"
                        disabled={isBlocked}
                        onClick={() => toggleRoomSelection(room)}
                        className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                          isBlocked
                            ? "bg-slate-50 text-slate-400 opacity-60 cursor-not-allowed"
                            : isSelected
                              ? "bg-[#ECFDF5] text-[#065F46]"
                              : "hover:bg-slate-100/80 text-slate-800"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] ${
                              isBlocked
                                ? "bg-slate-200 border-slate-300 text-slate-400"
                                : isSelected
                                  ? "bg-[#0D3B2E] border-[#0D3B2E] text-white"
                                  : "border-slate-300 bg-white"
                            }`}
                          >
                            {isBlocked ? "–" : isSelected ? "✓" : ""}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-bold">
                                {formatRoomLabel(room.number)}
                              </span>
                              <span className="text-[11px] text-slate-400">F{room.floor}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{room.type}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isBlocked ? (
                            <span className="rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-[10px] font-semibold">
                              {room.occupancy === "Out of Order" ? "Out of Order" : "Occupied / Booked"}
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-semibold">
                              Available
                            </span>
                          )}
                          <span className="font-mono text-xs font-semibold tabular-nums">
                            {currency} {Number(room.baseRate || 120).toLocaleString("en-US")}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Quick custom room fallback */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customRoomNum}
                  onChange={(e) => setCustomRoomNum(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomRoom();
                    }
                  }}
                  placeholder="Or type custom room # (e.g. 205)..."
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addCustomRoom}
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  + Add
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setGroupOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={selectedRooms.length === 0}
              className="px-6 py-2.5 rounded-xl bg-[#0D3B2E] hover:bg-[#145240] text-white text-sm font-semibold disabled:opacity-50"
            >
              Create Linked Group ({selectedRooms.length}{" "}
              {selectedRooms.length === 1 ? "Room" : "Rooms"})
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Group Reservation Details (Left/Right on Desktop, Single Column on Mobile) */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        size="xl"
        title={groupDetail ? `${groupDetail.groupName} · ${groupDetail.groupCode}` : "Group Reservation Details"}
        subtitle={
          groupDetail
            ? `${groupDetail.checkInDate || "—"} → ${groupDetail.checkOutDate || "—"} · ${groupDetail.nights} ${groupDetail.nights === 1 ? "night" : "nights"} · ${groupDetail.roomsCount} linked rooms`
            : "Loading linked rooms and guest breakdown..."
        }
      >
        {detailLoading || !groupDetail ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading group reservation details...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Group Summary, Financials & Actions */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <div className="font-mono text-xs font-bold text-[#0D3B2E]">{groupDetail.groupCode}</div>
                  <div className="text-sm font-bold text-slate-900">{groupDetail.groupName}</div>
                </div>
                {groupDetail.pendingCount === 0 ? (
                  <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] px-2.5 py-1 text-[11px] font-semibold">
                    All Checked In
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-1 text-[11px] font-semibold">
                    {groupDetail.pendingCount} Pending
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500">Rooms</div>
                  <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {groupDetail.checkedInCount}/{groupDetail.roomsCount}
                  </div>
                  <div className="text-[10px] text-slate-400">Checked in</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500">Stay Length</div>
                  <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {groupDetail.nights} nt{groupDetail.nights === 1 ? "" : "s"}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {groupDetail.checkInDate} → {groupDetail.checkOutDate}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500">Group Total</div>
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {groupDetail.currency} {groupDetail.totalAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] text-emerald-700">
                    Paid: {groupDetail.currency} {groupDetail.paidAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500">Balance Due</div>
                  <div className={`font-mono text-base font-bold tabular-nums ${groupDetail.balanceDue > 0 ? "text-amber-700" : "text-emerald-700"}`}>
                    {groupDetail.currency} {groupDetail.balanceDue.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] text-slate-400">Across {groupDetail.roomsCount} folios</div>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {groupDetail.pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => bulkCheckIn(groupDetail.groupCode)}
                    className="w-full rounded-xl bg-[#0D3B2E] hover:bg-[#145240] text-white py-2.5 text-xs font-semibold"
                  >
                    1-Click Group Check-In ({groupDetail.pendingCount} Remaining)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const roomLines = groupDetail.rooms
                      .map(
                        (r) =>
                          `• ${formatRoomLabel(r.roomNumber)} (${r.roomType}) — ${r.guestName} [${r.code}]`
                      )
                      .join("\n");
                    const msg = [
                      `*${selectedProperty.name} — Group Booking Summary*`,
                      `Group: *${groupDetail.groupName}* (${groupDetail.groupCode})`,
                      `Dates: ${groupDetail.checkInDate} to ${groupDetail.checkOutDate} (${groupDetail.nights} nights)`,
                      `Total: ${groupDetail.currency} ${groupDetail.totalAmount.toLocaleString("en-US")}`,
                      ``,
                      `*Rooms (${groupDetail.roomsCount}):*`,
                      roomLines,
                    ].join("\n");
                    const leadPhone = groupDetail.rooms.find((r) => r.phone)?.phone || "";
                    openWhatsAppLink(leadPhone, msg, groupDetail.groupName);
                  }}
                  className="w-full rounded-xl bg-[#066839] hover:bg-[#05522d] text-white py-2.5 text-xs font-semibold"
                >
                  WhatsApp Group Summary
                </button>
                <Link
                  href="/billing"
                  onClick={() => setDetailOpen(false)}
                  className="w-full text-center rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 py-2 text-xs font-semibold"
                >
                  Open Linked Folios in Billing
                </Link>
              </div>
            </div>

            {/* RIGHT COLUMN: Linked Rooms Breakdown */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Linked Rooms &amp; Guests ({groupDetail.rooms.length})
                </span>
                <span className="text-[11px] text-slate-500">Individual reservation codes &amp; folios</span>
              </div>

              <div className="max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
                {groupDetail.rooms.map((rm) => (
                  <div
                    key={rm.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[#0D3B2E]">
                          {formatRoomLabel(rm.roomNumber)}
                        </span>
                        <span className="text-xs text-slate-500">{rm.roomType}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {rm.code}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            rm.bookingStatus === "Checked In"
                              ? "bg-emerald-100 text-emerald-800"
                              : rm.bookingStatus === "Cancelled"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {rm.bookingStatus}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            rm.paymentStatus === "Paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {rm.paymentStatus}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-100">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">{rm.guestName}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {rm.email && rm.email !== "group@guest.local" ? rm.email : "Group guest"}
                          {rm.phone ? ` · ${rm.phone}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-right">
                          <div className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                            {rm.currency} {rm.totalAmount.toLocaleString("en-US")}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                            {rm.currency} {rm.nightlyRate}/nt × {rm.nights}
                          </div>
                        </div>
                        {rm.bookingStatus === "Checked In" && (
                          <button
                            type="button"
                            onClick={async () => {
                              const reason = window.prompt(
                                `Undo check-in for ${formatRoomLabel(rm.roomNumber)} (${rm.code})? Enter audit reason:`,
                                "Accidental check-in"
                              );
                              if (!reason || reason.trim().length < 4) return;
                              try {
                                await apiFetch(`/reservations/${encodeURIComponent(rm.code)}/reinstate`, {
                                  method: "POST",
                                  body: JSON.stringify({ reason: reason.trim() }),
                                });
                                notify(`Reverted ${rm.code} (${formatRoomLabel(rm.roomNumber)}) to Confirmed.`);
                                openGroupDetails(groupDetail.groupCode);
                                loadGroups();
                                onChanged?.();
                              } catch (err) {
                                setError(err instanceof Error ? err.message : "Could not undo check-in.");
                              }
                            }}
                            className="rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900"
                          >
                            Undo Check-In
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            openWhatsAppLink(
                              rm.phone,
                              `Hello ${rm.guestName},\nYour room *${formatRoomLabel(rm.roomNumber)}* (${rm.roomType}) at *${selectedProperty.name}* (${rm.code}) is ${rm.bookingStatus} for ${rm.checkInDate} to ${rm.checkOutDate}.`,
                              rm.guestName
                            )
                          }
                          className="rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800"
                        >
                          WhatsApp
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Reinstate */}
      <Modal open={reinstateOpen} onClose={() => setReinstateOpen(false)} title="Reinstate Cancelled / Checked-Out Booking">
        <form onSubmit={submitReinstate} className="space-y-3">
          <input type="text" required value={rsCode} onChange={(e) => setRsCode(e.target.value)} placeholder="Reservation Code (e.g. VRV-8821)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          <input type="text" required minLength={4} value={rsReason} onChange={(e) => setRsReason(e.target.value)} placeholder="Mandatory audit reason..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Reinstate to Confirmed (Audited)</button>
        </form>
      </Modal>
    </section>
  );
}
