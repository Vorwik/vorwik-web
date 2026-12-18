"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { RoomPicker, type PickerRoom } from "@/components/RoomPicker";
import { apiFetch } from "@/lib/api";
import { type RoomBlockItem } from "@/lib/accommodationTypes";
import { broadcastRoomStatusChanged } from "@/lib/roomStatus";

interface RoomBlockModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  propertyId?: string | null;
  rooms?: PickerRoom[];
  initialRoomNumber?: string;
  initialStartDate?: string;
  initialEndDate?: string;
  initialBlockType?: "MAINTENANCE" | "OWNER";
  editingBlock?: RoomBlockItem | null;
  canOwnerBlock?: boolean;
}

const MAINT_PRESETS = ["AC / Plumbing Repair", "Electrical Check", "Deep Renovation", "Furniture Refurbishment"];
const OWNER_PRESETS = ["Owner Family Stay", "Owner Personal Hold", "Chairman / Director Visit", "Resort Inspection Hold"];

function addDaysIso(baseIso: string, delta: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

export function RoomBlockModal({
  open,
  onClose,
  onSaved,
  propertyId,
  rooms,
  initialRoomNumber,
  initialStartDate,
  initialEndDate,
  initialBlockType = "MAINTENANCE",
  editingBlock = null,
  canOwnerBlock = true,
}: RoomBlockModalProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [roomNumber, setRoomNumber] = useState("");
  const [blockType, setBlockType] = useState<"MAINTENANCE" | "OWNER">(initialBlockType);
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(addDaysIso(todayIso, 2));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingBlock) {
      setRoomNumber(editingBlock.roomNumber);
      setBlockType(editingBlock.blockType === "OWNER" ? "OWNER" : "MAINTENANCE");
      setStartDate(editingBlock.startDate);
      setEndDate(editingBlock.endDate);
      setReason(editingBlock.reason || "");
    } else {
      const sd = initialStartDate || todayIso;
      const ed = initialEndDate && initialEndDate > sd ? initialEndDate : addDaysIso(sd, 2);
      setRoomNumber(initialRoomNumber || rooms?.[0]?.number || "");
      setBlockType(canOwnerBlock ? initialBlockType : "MAINTENANCE");
      setStartDate(sd);
      setEndDate(ed);
      setReason("");
    }
  }, [open, editingBlock, initialRoomNumber, initialStartDate, initialEndDate, initialBlockType, rooms, todayIso, canOwnerBlock]);

  const nights =
    startDate && endDate && endDate > startDate
      ? Math.round((new Date(`${endDate}T00:00:00Z`).getTime() - new Date(`${startDate}T00:00:00Z`).getTime()) / 86400000)
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNumber.trim()) {
      setError("Select a room, dormitory hall, bed, or villa.");
      return;
    }
    if (endDate <= startDate) {
      setError("End date must be strictly after start date.");
      return;
    }
    if (reason.trim().length < 2) {
      setError("Enter a clear reason for blocking this unit.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (editingBlock) {
        await apiFetch(`/rooms/blocks/${encodeURIComponent(editingBlock.id)}`, {
          method: "PATCH",
          propertyId: propertyId || undefined,
          body: JSON.stringify({
            blockType,
            startDate,
            endDate,
            reason: reason.trim(),
          }),
        });
      } else {
        await apiFetch("/rooms/blocks", {
          method: "POST",
          propertyId: propertyId || undefined,
          body: JSON.stringify({
            roomNumber: roomNumber.trim(),
            blockType,
            startDate,
            endDate,
            reason: reason.trim(),
          }),
        });
      }
      broadcastRoomStatusChanged({
        roomNumber: roomNumber.trim(),
        status: blockType === "OWNER" ? "Blocked" : "Maintenance",
        propertyId,
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save room block.");
    } finally {
      setBusy(false);
    }
  };

  const handleRelease = async () => {
    if (!editingBlock) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/rooms/blocks/${encodeURIComponent(editingBlock.id)}/release`, {
        method: "POST",
        propertyId: propertyId || undefined,
        body: JSON.stringify({ releaseReason: "Released early from block manager" }),
      });
      broadcastRoomStatusChanged({
        roomNumber: editingBlock.roomNumber,
        status: editingBlock.blockType === "OWNER" ? "Available" : "Dirty",
        propertyId,
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not release room block.");
    } finally {
      setBusy(false);
    }
  };

  const presets = blockType === "OWNER" ? OWNER_PRESETS : MAINT_PRESETS;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingBlock ? `Edit Room Block · ${editingBlock.roomNumber}` : "Schedule Room Block (Maintenance / Owner Use)"}
      subtitle="Places a date-range inventory lock with reason across Tape Chart, Reservations & Direct Booking Engine"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/60 dark:border-red-800 px-3 py-2 text-xs text-red-800 dark:text-red-200">
            {error}
          </div>
        )}

        {/* Block Purpose */}
        <div className="space-y-1.5">
          <span className="font-label text-label-sm text-light-on-surface-variant">Block Purpose</span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setBlockType("MAINTENANCE")}
              className={`rounded-lg border p-3 text-left transition-all ${
                blockType === "MAINTENANCE"
                  ? "border-[#DC2626] bg-[#FEE2E2]/80 text-[#991B1B] ring-1 ring-[#DC2626] dark:bg-red-950/60 dark:text-red-200"
                  : "border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant"
              }`}
            >
              <div className="flex items-center gap-1.5 font-label text-xs font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                <span>Maintenance</span>
              </div>
              <div className="text-[11px] opacity-85 mt-0.5">Repairs / servicing · clears to Dirty</div>
            </button>
            <button
              type="button"
              disabled={!canOwnerBlock}
              onClick={() => setBlockType("OWNER")}
              className={`rounded-lg border p-3 text-left transition-all disabled:opacity-45 ${
                blockType === "OWNER"
                  ? "border-[#475569] bg-[#E2E8F0] text-[#334155] ring-1 ring-[#475569] dark:bg-slate-800 dark:text-slate-100"
                  : "border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant"
              }`}
            >
              <div className="flex items-center gap-1.5 font-label text-xs font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-[#475569]" />
                <span>Owner Use</span>
              </div>
              <div className="text-[11px] opacity-85 mt-0.5">Owner / VIP hold · clears to Available</div>
            </button>
          </div>
        </div>

        {/* Unit Selector */}
        <div className="space-y-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Accommodation Unit (Room, Villa, Dorm Hall or Bed)
          </span>
          {editingBlock ? (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-sm font-semibold">
              {editingBlock.unitName || editingBlock.roomNumber} ({editingBlock.roomNumber})
            </div>
          ) : (
            <RoomPicker
              required
              value={roomNumber}
              onChange={(num) => setRoomNumber(num)}
              rooms={rooms}
              placeholder="Search room #, Villa, or Dormitory..."
            />
          )}
        </div>

        {/* Date Range */}
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Start Date (Inclusive)</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                const v = e.target.value;
                setStartDate(v);
                if (v && endDate <= v) setEndDate(addDaysIso(v, 1));
              }}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest dark:bg-slate-900 px-3 py-2 font-mono text-mono-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              End Date (Release Morning){nights > 0 ? ` · ${nights} night${nights === 1 ? "" : "s"}` : ""}
            </span>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest dark:bg-slate-900 px-3 py-2 font-mono text-mono-sm"
            />
          </label>
        </div>

        {/* Mandatory Reason */}
        <div className="space-y-1.5">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Reason (Required)
            </span>
            <input
              type="text"
              required
              minLength={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={blockType === "OWNER" ? "e.g. Owner family holiday stay" : "e.g. Bathroom waterproofing & repaint"}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest dark:bg-slate-900 px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setReason(p)}
                className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2.5 py-0.5 text-[11px] text-light-on-surface-variant hover:border-light-primary hover:text-light-on-surface"
              >
                + {p}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
          {editingBlock ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleRelease}
              className="rounded-lg border border-emerald-600/50 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 px-3 py-2 font-label text-xs disabled:opacity-50"
            >
              Release Block Now
            </button>
          ) : (
            <span className="text-[11px] text-light-on-surface-variant">
              Overlapping bookings or blocks are rejected automatically.
            </span>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-light-outline-variant px-3.5 py-2 font-label text-label-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm disabled:opacity-50"
            >
              {busy ? "Saving..." : editingBlock ? "Update Block" : "Place Room Block"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
