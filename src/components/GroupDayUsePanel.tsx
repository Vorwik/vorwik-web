"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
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

export function GroupDayUsePanel({ onChanged }: { onChanged?: () => void }) {
  const { selectedProperty } = useAppContext();
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Modals
  const [dayUseOpen, setDayUseOpen] = useState(false);
  const [duGuest, setDuGuest] = useState("");
  const [duRoom, setDuRoom] = useState("101");
  const [duDate, setDuDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [duStart, setDuStart] = useState("10:00");
  const [duEnd, setDuEnd] = useState("17:00");
  const [duRate, setDuRate] = useState("65");

  const [groupOpen, setGroupOpen] = useState(false);
  const [grpName, setGrpName] = useState("");
  const [grpIn, setGrpIn] = useState(() => new Date().toISOString().slice(0, 10));
  const [grpOut, setGrpOut] = useState(() => new Date(Date.now() + 86400_000 * 2).toISOString().slice(0, 10));
  const [grpRoomsText, setGrpRoomsText] = useState("101, Guest 1, 120\n102, Guest 2, 120");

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

  async function submitDayUse(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const res = await apiFetch<{ code: string }>("/reservations/day-use", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          guestName: duGuest,
          roomNumber: duRoom,
          useDate: duDate,
          startTime: duStart,
          endTime: duEnd,
          rate: Number(duRate) || 0,
        }),
      });
      setDayUseOpen(false);
      setDuGuest("");
      notify(`Day-Use booking ${res.code} created (${duStart}–${duEnd}).`);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create Day-Use booking.");
    }
  }

  async function submitGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const parsedRooms = grpRoomsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [roomNumber, guestName, rateStr] = l.split(",").map((s) => s.trim());
        return {
          roomNumber: roomNumber || "101",
          guestName: guestName || grpName,
          roomType: "Deluxe",
          nightlyRate: Number(rateStr) || 100,
        };
      });
    if (parsedRooms.length === 0) return;
    try {
      const res = await apiFetch<{ groupCode: string; roomsCount: number }>("/reservations/group", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          groupName: grpName,
          checkInDate: grpIn,
          checkOutDate: grpOut,
          rooms: parsedRooms,
        }),
      });
      setGroupOpen(false);
      setGrpName("");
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
          <input type="text" required value={duGuest} onChange={(e) => setDuGuest(e.target.value)} placeholder="Guest Full Name" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input type="text" required value={duRoom} onChange={(e) => setDuRoom(e.target.value)} placeholder="Room #" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="date" required value={duDate} onChange={(e) => setDuDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="time" value={duStart} onChange={(e) => setDuStart(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="time" value={duEnd} onChange={(e) => setDuEnd(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <input type="number" step="0.01" required value={duRate} onChange={(e) => setDuRate(e.target.value)} placeholder="Day-Use Rate" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Create Day-Use Booking</button>
        </form>
      </Modal>

      {/* Modal: Group Booking */}
      <Modal open={groupOpen} onClose={() => setGroupOpen(false)} title="Create Multi-Room Group Booking">
        <form onSubmit={submitGroup} className="space-y-3">
          <input type="text" required value={grpName} onChange={(e) => setGrpName(e.target.value)} placeholder="Group / Tour Name (e.g. Silva Wedding)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input type="date" required value={grpIn} onChange={(e) => setGrpIn(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="date" required value={grpOut} onChange={(e) => setGrpOut(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Rooms (one per line: Room #, Guest Name, Nightly Rate)</label>
            <textarea rows={4} required value={grpRoomsText} onChange={(e) => setGrpRoomsText(e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-xs font-mono" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Create Linked Group</button>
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
