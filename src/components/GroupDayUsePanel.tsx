"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { GuestPicker } from "@/components/GuestPicker";
import { Modal } from "@/components/Modal";
import { type Guest } from "@/data/mockData";
import { apiFetch } from "@/lib/api";

interface GroupSummary {
  groupCode: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  roomsCount: number;
  checkedInCount: number;
  pendingCount: number;
  totalAmount: number;
  roomNumbers: string[];
  reservationCodes: string[];
}

interface LiveRoom {
  id: string;
  number: string;
  type: string;
  baseRate?: number;
  floor: number;
  occupancy: "Occupied" | "Reserved" | "Available" | "Out of Order";
  housekeeping: string;
}

interface SelectedGroupRoom {
  roomNumber: string;
  roomType: string;
  guestName: string;
  nightlyRate: number;
}

export function GroupDayUsePanel({ onChanged }: { onChanged?: () => void }) {
  const { selectedProperty } = useAppContext();
  const { data: liveRooms } = useServiceData<LiveRoom[]>("/rooms", []);
  const { data: liveGuests } = useServiceData<Guest[]>("/guests", []);
  const currency = selectedProperty.currencyCode || "USD";

  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Day-Use Modal state
  const [dayUseOpen, setDayUseOpen] = useState(false);
  const [duGuest, setDuGuest] = useState("");
  const [duRoom, setDuRoom] = useState("");
  const [duRoomSearch, setDuRoomSearch] = useState("");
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

  // Reinstate Modal state
  const [reinstateOpen, setReinstateOpen] = useState(false);
  const [rsCode, setRsCode] = useState("");
  const [rsReason, setRsReason] = useState("");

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

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return liveRooms.filter((r) => {
      if (onlyAvailable && r.occupancy !== "Available") return false;
      if (!q) return true;
      return (
        r.number.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        `floor ${r.floor}`.includes(q) ||
        r.occupancy.toLowerCase().includes(q)
      );
    });
  }, [liveRooms, roomSearch, onlyAvailable]);

  const filteredDayUseRooms = useMemo(() => {
    const q = duRoomSearch.trim().toLowerCase();
    return liveRooms.filter((r) => {
      if (!q) return true;
      return (
        r.number.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        `floor ${r.floor}`.includes(q)
      );
    });
  }, [liveRooms, duRoomSearch]);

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
          guestName: grpName.trim() ? `${grpName.trim()} - Rm ${room.number}` : "",
          nightlyRate: Number(room.baseRate) > 0 ? Number(room.baseRate) : 120,
        },
      ];
    });
  }

  function addCustomRoom() {
    const num = customRoomNum.trim();
    if (!num) return;
    if (selectedRoomNumbers.has(num)) {
      setCustomRoomNum("");
      return;
    }
    setSelectedRooms((prev) => [
      ...prev,
      {
        roomNumber: num,
        roomType: "Deluxe",
        guestName: grpName.trim() ? `${grpName.trim()} - Rm ${num}` : "",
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
      setDuRoomSearch("");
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
    <section className="mt-6 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {groups.map((g) => (
            <div key={g.groupCode} className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0D3B2E]">{g.groupCode}</span>
                  <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[11px] font-semibold">
                    {g.roomsCount} rooms ({g.roomNumbers.join(", ")})
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  {g.checkInDate} &rarr; {g.checkOutDate} · {g.checkedInCount}/{g.roomsCount} checked in
                </div>
              </div>
              {g.pendingCount > 0 ? (
                <button
                  type="button"
                  onClick={() => bulkCheckIn(g.groupCode)}
                  className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold shrink-0"
                >
                  1-Click Group Check-In ({g.pendingCount})
                </button>
              ) : (
                <span className="rounded-full bg-[#ECFDF5] text-[#065F46] px-2.5 py-1 text-[11px] font-semibold">
                  All Checked In
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal: Day-Use */}
      <Modal open={dayUseOpen} onClose={() => setDayUseOpen(false)} title="Create Day-Use Room Booking">
        <form onSubmit={submitDayUse} className="space-y-3">
          <GuestPicker
            required
            value={duGuest}
            onChange={(name) => setDuGuest(name)}
            guests={liveGuests}
            placeholder="Search guest profile or type full name..."
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">Search &amp; Pick Room</label>
            <input
              type="search"
              value={duRoomSearch}
              onChange={(e) => setDuRoomSearch(e.target.value)}
              placeholder="Search room #, type, or floor..."
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            {liveRooms.length > 0 && (
              <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-slate-50/50">
                {filteredDayUseRooms.slice(0, 20).map((rm) => {
                  const picked = duRoom === rm.number;
                  return (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() => {
                        setDuRoom(rm.number);
                        if (rm.baseRate && Number(rm.baseRate) > 0) {
                          setDuRate(String(Math.round(Number(rm.baseRate) * 0.5)));
                        }
                      }}
                      className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between hover:bg-emerald-50 ${
                        picked ? "bg-emerald-100/80 font-semibold text-[#0D3B2E]" : "text-slate-700"
                      }`}
                    >
                      <span>
                        Rm {rm.number} · {rm.type} <span className="text-slate-400">(F{rm.floor})</span>
                      </span>
                      <span className="text-[11px]">{rm.occupancy}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="text" required value={duRoom} onChange={(e) => setDuRoom(e.target.value)} placeholder="Selected Room #" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="date" required value={duDate} onChange={(e) => setDuDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="time" value={duStart} onChange={(e) => setDuStart(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="time" value={duEnd} onChange={(e) => setDuEnd(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <input type="number" step="0.01" required value={duRate} onChange={(e) => setDuRate(e.target.value)} placeholder="Day-Use Rate" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Create Day-Use Booking</button>
        </form>
      </Modal>

      {/* Modal: Group Booking with Searchable Room Picker */}
      <Modal open={groupOpen} onClose={() => setGroupOpen(false)} title="Create Multi-Room Group Booking">
        <form onSubmit={submitGroup} className="space-y-3">
          <input
            type="text"
            required
            value={grpName}
            onChange={(e) => setGrpName(e.target.value)}
            placeholder="Group / Tour Name (e.g. Silva Wedding)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500">Check-In</span>
              <input type="date" required value={grpIn} onChange={(e) => setGrpIn(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500">Check-Out</span>
              <input type="date" required value={grpOut} onChange={(e) => setGrpOut(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
          </div>

          {/* Searchable Room Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Search &amp; Select Rooms ({liveRooms.length} property rooms)
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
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
              <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                search
              </span>
              <input
                type="search"
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="Search by room #, type, floor, or status (e.g. 101, Deluxe, Floor 2)..."
                className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>

            {/* Matching Rooms List */}
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
              {filteredRooms.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-500">
                  {liveRooms.length === 0
                    ? "No rooms configured yet. Add a custom room number below."
                    : "No rooms match your search."}
                </div>
              ) : (
                filteredRooms.map((room) => {
                  const isSelected = selectedRoomNumbers.has(room.number);
                  const isAvailable = room.occupancy === "Available";
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => toggleRoomSelection(room)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? "bg-[#ECFDF5] text-[#065F46]"
                          : "hover:bg-slate-100/80 text-slate-800"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] ${
                            isSelected
                              ? "bg-[#0D3B2E] border-[#0D3B2E] text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {isSelected ? "✓" : ""}
                        </span>
                        <span className="font-mono text-xs font-bold shrink-0">Rm {room.number}</span>
                        <span className="text-xs text-slate-600 truncate">{room.type}</span>
                        <span className="text-[11px] text-slate-400 shrink-0">F{room.floor}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isAvailable
                              ? "bg-emerald-100 text-emerald-800"
                              : room.occupancy === "Out of Order"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {room.occupancy}
                        </span>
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
            <div className="flex items-center gap-2">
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
                className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                + Add
              </button>
            </div>
          </div>

          {/* Selected Rooms Assignment Table */}
          {selectedRooms.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Selected Rooms ({selectedRooms.length})
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {grpNights} {grpNights === 1 ? "night" : "nights"} · Est. {currency}{" "}
                  {grpEstimatedTotal.toLocaleString("en-US")}
                </span>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-0.5">
                {selectedRooms.map((item) => (
                  <div
                    key={item.roomNumber}
                    className="grid grid-cols-12 gap-1.5 items-center rounded-lg border border-slate-200 bg-slate-50/70 p-2"
                  >
                    <div className="col-span-3 min-w-0">
                      <div className="font-mono text-xs font-bold text-[#0D3B2E] truncate">
                        Rm {item.roomNumber}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{item.roomType}</div>
                    </div>
                    <div className="col-span-5">
                      <GuestPicker
                        compact
                        value={item.guestName}
                        onChange={(name) =>
                          updateSelectedRoom(item.roomNumber, { guestName: name })
                        }
                        guests={liveGuests}
                        placeholder="Guest profile / name"
                      />
                    </div>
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
                      aria-label={`Nightly rate for room ${item.roomNumber}`}
                      className="col-span-3 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono text-right"
                    />
                    <button
                      type="button"
                      onClick={() => removeSelectedRoom(item.roomNumber)}
                      aria-label={`Remove room ${item.roomNumber}`}
                      className="col-span-1 flex items-center justify-center text-slate-400 hover:text-red-600 text-sm font-bold"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={selectedRooms.length === 0}
            className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold disabled:opacity-50"
          >
            Create Linked Group ({selectedRooms.length}{" "}
            {selectedRooms.length === 1 ? "Room" : "Rooms"})
          </button>
        </form>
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
