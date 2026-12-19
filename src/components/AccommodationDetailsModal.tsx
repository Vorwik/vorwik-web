"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { MultiPhotoManager } from "@/components/MultiPhotoManager";
import { FacilitySelector } from "@/components/FacilitySelector";
import { DormitoryManagementPanel } from "@/components/DormitoryManagementPanel";
import { RoomStatusBadge } from "@/components/RoomStatusBadge";
import { apiFetch } from "@/lib/api";
import { broadcastRoomStatusChanged, ROOM_STATUSES, type RoomStatus } from "@/lib/roomStatus";
import {
  CATEGORY_LABELS,
  type AccommodationCategory,
  type FacilityItem,
  type OperationalStatus,
  OPERATIONAL_STATUS_OPTIONS,
  type PhotoItem,
  type RoomBlockItem,
  resolveMediaUrl,
} from "@/lib/accommodationTypes";

interface DetailsPayload {
  uuid: string;
  id: string;
  number: string;
  unitName: string;
  category: AccommodationCategory;
  roomTypeId: string | null;
  type: string;
  description: string;
  floor: number;
  locationLabel: string;
  maxAdults: number;
  maxChildren: number;
  totalCapacity: number;
  bedroomCount: number;
  bedConfig: string;
  baseRate: number;
  operationalStatus: OperationalStatus;
  parentHall: { id: string; number: string; unitName: string } | null;
  beds: Array<{
    uuid: string;
    id: string;
    number: string;
    unitName: string;
    bedType: string;
    capacity: number;
    operationalStatus: OperationalStatus;
    baseRate: number;
  }>;
  facilities: FacilityItem[];
  unitFacilityOverrides: {
    includeFacilityIds: string[];
    excludeFacilityIds: string[];
  };
  photos: PhotoItem[];
  ownPhotos: PhotoItem[];
  inheritedTypePhotos: PhotoItem[];
  reservations: Array<{
    code: string;
    guestName: string;
    roomNumber: string;
    checkInDate: string | null;
    checkOutDate: string | null;
    datesFull: string;
    bookingStatus: string;
    paymentStatus: string;
    totalAmount: number;
  }>;
  dormitoryHallSummary?: Partial<Record<RoomStatus, number>> | null;
  statusHistory: Array<{
    id?: string | null;
    previousState: string;
    newState: string;
    actorEmail?: string;
    actorName?: string;
    actorRole?: string;
    reason?: string;
    source?: string;
    changedAt: string | null;
  }>;
  roomBlocks?: RoomBlockItem[];
  maintenanceHistory?: Array<{
    id: string;
    roomNumber: string;
    title: string;
    category?: string;
    priority: string;
    status: string;
    assignedTo?: string | null;
    resolvedBy?: string;
    resolutionNotes?: string;
    createdAt: string | null;
    resolvedAt: string | null;
  }>;
}

interface AccommodationDetailsModalProps {
  unitKey: string | null;
  allFacilities: FacilityItem[];
  currency: string;
  canManage: boolean;
  onClose: () => void;
  onChanged: () => Promise<void> | void;
  onFacilityCreated: () => Promise<void> | void;
}

export function AccommodationDetailsModal({
  unitKey,
  allFacilities,
  currency,
  canManage,
  onClose,
  onChanged,
  onFacilityCreated,
}: AccommodationDetailsModalProps) {
  const [details, setDetails] = useState<DetailsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [statusReason, setStatusReason] = useState("");
  const [pendingStatus, setPendingStatus] = useState<OperationalStatus>("Available");
  const [includeFacs, setIncludeFacs] = useState<string[]>([]);
  const [excludeFacs, setExcludeFacs] = useState<string[]>([]);
  const [savingFacs, setSavingFacs] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!unitKey) return;
    setLoading(true);
    setErr(null);
    try {
      const data = await apiFetch<DetailsPayload>(
        `/accommodations/${encodeURIComponent(unitKey)}/details`
      );
      setDetails(data);
      setPendingStatus(data.operationalStatus);
      setIncludeFacs(data.unitFacilityOverrides?.includeFacilityIds || []);
      setExcludeFacs(data.unitFacilityOverrides?.excludeFacilityIds || []);
      setActivePhotoIdx(0);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed loading details");
    } finally {
      setLoading(false);
    }
  }, [unitKey]);

  useEffect(() => {
    if (unitKey) void loadDetails();
  }, [unitKey, loadDetails]);

  const handleSaveFacilityOverrides = async () => {
    if (!details) return;
    setSavingFacs(true);
    setErr(null);
    try {
      await apiFetch(`/rooms/${encodeURIComponent(details.id)}/facilities`, {
        method: "PUT",
        body: JSON.stringify({
          includeFacilityIds: includeFacs,
          excludeFacilityIds: excludeFacs,
        }),
      });
      await Promise.all([loadDetails(), onChanged()]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed saving facilities");
    } finally {
      setSavingFacs(false);
    }
  };

  const handleStatusChange = async (nextStatus: OperationalStatus) => {
    if (!details) return;
    setErr(null);
    try {
      await apiFetch(`/rooms/${encodeURIComponent(details.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ operationalStatus: nextStatus, reason: statusReason.trim() }),
      });
      setStatusReason("");
      broadcastRoomStatusChanged({ roomNumber: details.number, status: nextStatus });
      await Promise.all([loadDetails(), onChanged()]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed updating operational status");
    }
  };

  const inheritedIds = (details?.facilities || [])
    .filter((f) => f.source === "inherited")
    .map((f) => f.id)
    .concat(excludeFacs);

  return (
    <Modal
      open={Boolean(unitKey)}
      onClose={onClose}
      title={
        details
          ? `${details.unitName} (${details.number}) — ${CATEGORY_LABELS[details.category]}`
          : "Accommodation Details"
      }
    >
      {loading && !details ? (
        <div className="py-10 text-center text-sm text-light-on-surface-variant">
          Loading accommodation details...
        </div>
      ) : err && !details ? (
        <div className="rounded border border-light-error/40 bg-light-error-container/50 p-4 text-sm text-light-on-error-container">
          {err}
        </div>
      ) : details ? (
        <div className="space-y-5 max-h-[80vh] overflow-y-auto pr-1">
          {err && (
            <div className="rounded border border-light-error/40 bg-light-error-container/50 px-3 py-2 text-xs text-light-on-error-container">
              {err}
            </div>
          )}

          {/* Header Summary + Status Control */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              {details.photos.length > 0 ? (
                <div className="space-y-2">
                  <div className="h-48 rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
                    <img
                      src={resolveMediaUrl(details.photos[activePhotoIdx]?.url || details.photos[0].url)}
                      alt={details.photos[activePhotoIdx]?.caption || details.unitName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {details.photos.length > 1 && (
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {details.photos.map((p, idx) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setActivePhotoIdx(idx)}
                          className={`h-12 w-16 shrink-0 rounded overflow-hidden border ${
                            idx === activePhotoIdx
                              ? "border-light-primary ring-1 ring-light-primary"
                              : "border-light-outline-variant opacity-75"
                          }`}
                        >
                          <img src={resolveMediaUrl(p.url)} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-48 rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-low flex items-center justify-center text-xs text-light-on-surface-variant">
                  No photos uploaded yet
                </div>
              )}
            </div>

            <div className="md:col-span-7 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-light-primary-container text-light-on-primary-container px-2.5 py-0.5 font-label text-xs font-semibold">
                    {CATEGORY_LABELS[details.category]}
                  </span>
                  <span className="font-mono text-xs text-light-on-surface-variant">
                    {details.type}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <RoomStatusBadge status={details.operationalStatus} size="sm" />
                  <select
                    value={pendingStatus}
                    onChange={(e) => setPendingStatus(e.target.value as OperationalStatus)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-low dark:bg-slate-900 px-2.5 py-1 text-xs font-label"
                  >
                    {OPERATIONAL_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Reason / remarks (optional)"
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest dark:bg-slate-900 px-2 py-1 text-xs w-40"
                  />
                  <button
                    type="button"
                    onClick={() => handleStatusChange(pendingStatus)}
                    className="rounded bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 text-xs font-label"
                  >
                    Update Status
                  </button>
                </div>
              </div>

              <p className="text-light-on-surface-variant">
                {details.description || "No description recorded."}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-lg bg-light-surface-container-low p-3 text-xs">
                <div>
                  <span className="text-light-on-surface-variant block">Capacity</span>
                  <strong>
                    {details.maxAdults} Adults · {details.maxChildren} Children ({details.totalCapacity} Total)
                  </strong>
                </div>
                <div>
                  <span className="text-light-on-surface-variant block">Bed Configuration</span>
                  <strong>
                    {details.bedroomCount > 1 ? `${details.bedroomCount} Bedrooms · ` : ""}
                    {details.bedConfig}
                  </strong>
                </div>
                <div>
                  <span className="text-light-on-surface-variant block">Rate / Location</span>
                  <strong>
                    {currency} {details.baseRate.toFixed(2)}/nt · Fl {details.floor}
                    {details.locationLabel ? ` (${details.locationLabel})` : ""}
                  </strong>
                </div>
              </div>

              {details.parentHall && (
                <div className="rounded border border-light-outline-variant px-3 py-2 text-xs">
                  Parent Hall: <strong>{details.parentHall.unitName}</strong> ({details.parentHall.number})
                </div>
              )}

              <div>
                <div className="text-xs font-label text-light-on-surface-variant mb-1">
                  Active Facilities ({details.facilities.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {details.facilities.length === 0 ? (
                    <span className="text-xs text-light-on-surface-variant">None assigned</span>
                  ) : (
                    details.facilities.map((f) => (
                      <span
                        key={f.id}
                        className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2.5 py-0.5 text-[11px]"
                      >
                        {f.name}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Dormitory Beds section & Mixed-Bed Hall Breakdown */}
          {details.category === "dormitory_hall" && (
            <div className="space-y-2">
              {details.dormitoryHallSummary && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest dark:bg-slate-900 px-3 py-2">
                  <span className="text-[11px] font-label text-light-on-surface-variant mr-1">
                    Bed Status Summary:
                  </span>
                  {ROOM_STATUSES.map((st) => {
                    const cnt = details.dormitoryHallSummary?.[st] ?? 0;
                    if (cnt === 0) return null;
                    return <RoomStatusBadge key={st} status={st} size="xs" prefixLabel={`${cnt} `} />;
                  })}
                </div>
              )}
              <DormitoryManagementPanel
                hallKey={details.id}
                hallName={details.unitName}
                currency={currency}
                canManage={canManage}
                onChanged={async () => {
                  await Promise.all([loadDetails(), onChanged()]);
                }}
              />
            </div>
          )}

          {/* Unit-Specific Facility Overrides */}
          {canManage && (
            <div className="rounded-lg border border-light-outline-variant p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-title-sm">Unit Facilities &amp; Overrides</h3>
                <button
                  type="button"
                  disabled={savingFacs}
                  onClick={handleSaveFacilityOverrides}
                  className="rounded bg-light-primary text-light-on-primary px-3 py-1 text-xs font-label"
                >
                  {savingFacs ? "Saving..." : "Save Unit Facilities"}
                </button>
              </div>
              <FacilitySelector
                allFacilities={allFacilities}
                mode="unit"
                selectedIds={includeFacs}
                inheritedIds={Array.from(new Set(inheritedIds))}
                excludedIds={excludeFacs}
                canManage={canManage}
                onChangeUnitOverrides={(inc, exc) => {
                  setIncludeFacs(inc);
                  setExcludeFacs(exc);
                }}
                onFacilityCreated={onFacilityCreated}
              />
            </div>
          )}

          {/* Multi-Photo Upload & Reorder */}
          <div className="rounded-lg border border-light-outline-variant p-4 space-y-2">
            <h3 className="font-headline text-title-sm">Unit Photo Gallery</h3>
            <MultiPhotoManager
              photos={details.ownPhotos}
              roomId={details.uuid}
              canManage={canManage}
              onChanged={async () => {
                await Promise.all([loadDetails(), onChanged()]);
              }}
            />
          </div>

          {/* Scheduled Date Blocks (Maintenance & Owner Use) */}
          {(details.roomBlocks?.length ?? 0) > 0 && (
            <div className="rounded-lg border border-light-outline-variant p-3 space-y-2 bg-slate-50/70 dark:bg-slate-900/50">
              <h3 className="font-label text-xs uppercase text-light-on-surface-variant">
                Scheduled Date Blocks ({details.roomBlocks!.length})
              </h3>
              <div className="space-y-1.5 text-xs">
                {details.roomBlocks!.map((blk) => (
                  <div
                    key={blk.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-light-outline-variant bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 font-label text-[10px] ${
                            blk.blockType === "OWNER"
                              ? "bg-[#E2E8F0] text-[#334155] border border-[#CBD5E1]"
                              : "bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]"
                          }`}
                        >
                          {blk.blockLabel}
                        </span>
                        <span className="font-mono font-semibold">{blk.startDate} → {blk.endDate}</span>
                        <span className="text-[11px] text-light-on-surface-variant">({blk.nights}n · {blk.lifecycle})</span>
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant">{blk.reason}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Related Reservations & Status Audit History */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-light-outline-variant p-3 space-y-2">
              <h3 className="font-label text-xs uppercase text-light-on-surface-variant">
                Related Reservations ({details.reservations.length})
              </h3>
              {details.reservations.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant">No reservations recorded yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                  {details.reservations.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between border-b border-light-outline-variant/60 pb-1"
                    >
                      <div>
                        <span className="font-mono font-semibold">{r.code}</span> · {r.guestName}
                        <span className="block text-[11px] text-light-on-surface-variant">
                          {r.roomNumber} · {r.datesFull}
                        </span>
                      </div>
                      <span className="rounded bg-light-surface-container-low px-2 py-0.5 font-label">
                        {r.bookingStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-light-outline-variant p-3 space-y-2">
              <h3 className="font-label text-xs uppercase text-light-on-surface-variant">
                Operational Status Audit Trail
              </h3>
              {details.statusHistory.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant">No status changes logged.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
                  {details.statusHistory.map((h, i) => (
                    <div key={h.id || i} className="border-b border-light-outline-variant/60 pb-1.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 flex-wrap">
                          <RoomStatusBadge status={h.previousState} size="xs" />
                          <span>→</span>
                          <RoomStatusBadge status={h.newState} size="xs" />
                        </span>
                        <span className="text-[10px] text-light-on-surface-variant font-mono shrink-0">
                          {h.changedAt ? h.changedAt.slice(0, 16).replace("T", " ") : ""}
                        </span>
                      </div>
                      <div className="text-[10px] text-light-on-surface-variant">
                        {h.actorName || h.actorEmail || "System"}
                        {h.actorRole ? ` (${h.actorRole})` : ""}
                        {h.reason ? ` · "${h.reason}"` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Room Maintenance & Fault History (R6) */}
          <div className="rounded-lg border border-light-outline-variant p-3 space-y-2">
            <h3 className="font-label text-xs uppercase text-light-on-surface-variant">
              Maintenance &amp; Repair History ({details.maintenanceHistory?.length ?? 0})
            </h3>
            {!details.maintenanceHistory || details.maintenanceHistory.length === 0 ? (
              <p className="text-xs text-light-on-surface-variant">No maintenance faults logged for this unit.</p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs">
                {details.maintenanceHistory.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant/60 pb-1.5"
                  >
                    <div>
                      <span className="font-mono font-semibold">{m.id}</span> · {m.title}
                      <span className="block text-[11px] text-light-on-surface-variant">
                        {m.category || "General"} · {m.priority} · Assigned: {m.assignedTo || "Unassigned"}
                        {m.resolutionNotes ? ` · "${m.resolutionNotes}"` : ""}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-label text-[10px] ${
                        m.status === "Resolved"
                          ? "bg-[#DCFCE7] text-[#166534]"
                          : m.status === "In Progress"
                            ? "bg-[#DBEAFE] text-[#1E40AF]"
                            : "bg-[#FEF3C7] text-[#92400E]"
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
