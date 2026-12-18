"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RoomStatusBadge } from "@/components/RoomStatusBadge";
import { apiFetch } from "@/lib/api";
import { broadcastRoomStatusChanged, isRestrictingRoomStatus, ROOM_STATUSES } from "@/lib/roomStatus";
import {
  type DormitoryBedItem,
  type OperationalStatus,
  OPERATIONAL_STATUS_OPTIONS,
} from "@/lib/accommodationTypes";

interface DormitoryManagementPanelProps {
  hallKey: string;
  hallName: string;
  hallBedRoomTypeId?: string | null;
  currency: string;
  canManage: boolean;
  onChanged: () => Promise<void> | void;
}

export function DormitoryManagementPanel({
  hallKey,
  hallName,
  hallBedRoomTypeId,
  currency,
  canManage,
  onChanged,
}: DormitoryManagementPanelProps) {
  const [beds, setBeds] = useState<DormitoryBedItem[]>([]);
  const [hallStatus, setHallStatus] = useState<string>("Available");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Add configurable beds form
  const [addCount, setAddCount] = useState("1");
  const [addPrefix, setAddPrefix] = useState("");
  const [addBedType, setAddBedType] = useState("Single Bunk Bed");
  const [addCapacity, setAddCapacity] = useState("1");
  const [addRate, setAddRate] = useState("");

  // Edit single bed inline
  const [editingBedKey, setEditingBedKey] = useState<string | null>(null);
  const [editBedNum, setEditBedNum] = useState("");
  const [editBedName, setEditBedName] = useState("");
  const [editBedType, setEditBedType] = useState("");
  const [editBedCap, setEditBedCap] = useState("1");
  const [editBedStatus, setEditBedStatus] = useState<OperationalStatus>("Available");
  const [editBedRate, setEditBedRate] = useState("");

  const loadBeds = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await apiFetch<{ hall: { operationalStatus: string }; beds: DormitoryBedItem[] }>(
        `/rooms/${encodeURIComponent(hallKey)}/beds`
      );
      setBeds(res.beds || []);
      setHallStatus(res.hall?.operationalStatus || "Available");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed loading beds");
    } finally {
      setLoading(false);
    }
  }, [hallKey]);

  useEffect(() => {
    void loadBeds();
  }, [loadBeds]);

  const handleAddBeds = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const cnt = Math.max(1, Number(addCount) || 1);
      await apiFetch(`/rooms/${encodeURIComponent(hallKey)}/beds`, {
        method: "POST",
        body: JSON.stringify({
          bedRoomTypeId: hallBedRoomTypeId || null,
          bedCount: cnt,
          bedPrefix: addPrefix.trim(),
          defaultBedType: addBedType.trim() || "Single Bunk Bed",
          defaultBedCapacity: Math.max(1, Number(addCapacity) || 1),
          defaultBedRate: addRate.trim() ? Number(addRate) : null,
        }),
      });
      setAddCount("1");
      setAddPrefix("");
      setMsg(`Added ${cnt} bed(s) to ${hallName}.`);
      await Promise.all([loadBeds(), onChanged()]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed adding beds");
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (bed: DormitoryBedItem) => {
    setEditingBedKey(bed.id);
    setEditBedNum(bed.number);
    setEditBedName(bed.unitName);
    setEditBedType(bed.bedType);
    setEditBedCap(String(bed.capacity));
    setEditBedStatus(bed.operationalStatus);
    setEditBedRate(bed.baseRateOverride !== null ? String(bed.baseRateOverride) : "");
  };

  const handleSaveBed = async (bed: DormitoryBedItem) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await apiFetch(
        `/rooms/${encodeURIComponent(hallKey)}/beds/${encodeURIComponent(bed.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            bedNumber: editBedNum.trim() !== bed.number ? editBedNum.trim() : null,
            bedName: editBedName.trim(),
            bedType: editBedType.trim(),
            capacity: Math.max(1, Number(editBedCap) || 1),
            operationalStatus: editBedStatus,
            baseRateOverride: editBedRate.trim() ? Number(editBedRate) : null,
          }),
        }
      );
      setEditingBedKey(null);
      setMsg(`Updated bed ${editBedNum.trim() || bed.number}.`);
      await Promise.all([loadBeds(), onChanged()]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed updating bed");
    } finally {
      setBusy(false);
    }
  };

  const handleQuickBedStatus = async (bed: DormitoryBedItem, nextStatus: OperationalStatus) => {
    setBusy(true);
    setErr(null);
    try {
      await apiFetch(
        `/rooms/${encodeURIComponent(hallKey)}/beds/${encodeURIComponent(bed.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ operationalStatus: nextStatus }),
        }
      );
      broadcastRoomStatusChanged({ roomNumber: bed.number, status: nextStatus });
      await Promise.all([loadBeds(), onChanged()]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed changing bed status");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveBed = async (bed: DormitoryBedItem) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await apiFetch(
        `/rooms/${encodeURIComponent(hallKey)}/beds/${encodeURIComponent(bed.id)}`,
        { method: "DELETE" }
      );
      setMsg(`Removed bed ${bed.number}.`);
      await Promise.all([loadBeds(), onChanged()]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Cannot remove bed");
    } finally {
      setBusy(false);
    }
  };

  const availableBedsCount = beds.filter((b) => b.operationalStatus === "Available").length;

  return (
    <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-headline text-title-sm text-light-on-surface">
            Dormitory Bed Inventory — {hallName}
          </h3>
          <p className="text-xs text-light-on-surface-variant">
            Total Beds: <strong>{beds.length}</strong> · Operational &amp; Available: <strong>{availableBedsCount}</strong> · Hall Status:{" "}
            <strong>{hallStatus}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <RoomStatusBadge status={hallStatus} size="sm" prefixLabel="Hall: " />
          {isRestrictingRoomStatus(hallStatus) && (
            <span className="rounded bg-light-error-container text-light-on-error-container px-2.5 py-1 text-xs font-semibold">
              Hall {hallStatus}: Child beds restricted
            </span>
          )}
        </div>
      </div>
      {beds.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {ROOM_STATUSES.map((st) => {
            const count = beds.filter((b) => b.operationalStatus === st).length;
            if (count === 0) return null;
            return <RoomStatusBadge key={st} status={st} size="xs" prefixLabel={`${count} `} />;
          })}
        </div>
      )}

      {err && (
        <div className="rounded border border-light-error/40 bg-light-error-container/50 px-3 py-2 text-xs text-light-on-error-container">
          {err}
        </div>
      )}
      {msg && (
        <div className="rounded border border-success/40 bg-success-container/40 px-3 py-2 text-xs text-on-success-container">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-light-on-surface-variant py-3">Loading dormitory beds...</div>
      ) : beds.length === 0 ? (
        <div className="rounded border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-4 text-xs text-light-on-surface-variant">
          No beds configured in this hall yet. Add any number of beds below.
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {beds.map((bed) => {
            const isEditing = editingBedKey === bed.id;
            return (
              <div
                key={bed.id}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-2.5 text-xs space-y-2"
              >
                {isEditing ? (
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-light-on-surface-variant">Bed ID</span>
                      <input
                        value={editBedNum}
                        onChange={(e) => setEditBedNum(e.target.value)}
                        className="rounded border border-light-outline-variant px-2 py-1 font-mono"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-light-on-surface-variant">Display Name</span>
                      <input
                        value={editBedName}
                        onChange={(e) => setEditBedName(e.target.value)}
                        className="rounded border border-light-outline-variant px-2 py-1"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-light-on-surface-variant">Bed Type</span>
                      <input
                        value={editBedType}
                        onChange={(e) => setEditBedType(e.target.value)}
                        className="rounded border border-light-outline-variant px-2 py-1"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-light-on-surface-variant">Rate ({currency})</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editBedRate}
                        onChange={(e) => setEditBedRate(e.target.value)}
                        placeholder={String(bed.baseRate)}
                        className="rounded border border-light-outline-variant px-2 py-1 font-mono"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-light-on-surface-variant">Status</span>
                      <select
                        value={editBedStatus}
                        onChange={(e) => setEditBedStatus(e.target.value as OperationalStatus)}
                        className="rounded border border-light-outline-variant px-2 py-1"
                      >
                        {OPERATIONAL_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveBed(bed)}
                        className="rounded bg-light-primary text-light-on-primary px-2.5 py-1 font-label"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingBedKey(null)}
                        className="rounded border border-light-outline-variant px-2 py-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-semibold text-light-on-surface">
                        {bed.number}
                      </span>
                      <span className="text-light-on-surface-variant">
                        {bed.bedType} · Cap {bed.capacity} · {currency} {bed.baseRate.toFixed(2)}/nt
                      </span>
                      {bed.activeReservationCount > 0 && (
                        <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-1.5 py-0.5 text-[10px]">
                          {bed.activeReservationCount} active res
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <RoomStatusBadge status={bed.operationalStatus} size="xs" />
                      <select
                        aria-label={`Status for ${bed.number}`}
                        value={bed.operationalStatus}
                        disabled={busy}
                        onChange={(e) =>
                          handleQuickBedStatus(bed, e.target.value as OperationalStatus)
                        }
                        className="rounded border border-light-outline-variant bg-light-surface-container-low dark:bg-slate-900 px-2 py-0.5 text-xs"
                      >
                        {OPERATIONAL_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(bed)}
                            className="text-light-primary font-label hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemoveBed(bed)}
                            className="text-light-error font-label hover:underline"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canManage && (
        <form onSubmit={handleAddBeds} className="pt-2 border-t border-light-outline-variant grid grid-cols-2 sm:grid-cols-6 gap-2 items-end text-xs">
          <label className="flex flex-col gap-0.5">
            <span className="text-[11px] font-label">Add Beds (#)</span>
            <input
              type="number"
              min="1"
              max="50"
              value={addCount}
              onChange={(e) => setAddCount(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-mono"
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-[11px] font-label">Prefix (e.g. Bed A)</span>
            <input
              value={addPrefix}
              onChange={(e) => setAddPrefix(e.target.value)}
              placeholder="Bed A"
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-[11px] font-label">Bed Type</span>
            <input
              value={addBedType}
              onChange={(e) => setAddBedType(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-[11px] font-label">Cap / Bed</span>
            <input
              type="number"
              min="1"
              max="6"
              value={addCapacity}
              onChange={(e) => setAddCapacity(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-mono"
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-[11px] font-label">Bed Rate ({currency})</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={addRate}
              onChange={(e) => setAddRate(e.target.value)}
              placeholder="Type rate"
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-mono"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label hover:opacity-95 disabled:opacity-50"
          >
            + Add Beds
          </button>
        </form>
      )}
    </div>
  );
}
