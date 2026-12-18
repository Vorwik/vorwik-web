"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useServiceData } from "@/components/BackendProvider";

export interface PickerRoom {
  id?: string;
  number: string;
  type: string;
  category?: string;
  unitName?: string;
  parentHallId?: string | null;
  parentHallName?: string | null;
  operationalStatus?: string;
  bedCount?: number;
  baseRate?: number;
  floor?: number;
  occupancy?: string;
  housekeeping?: string;
}

function categoryBadge(cat?: string): { label: string; cls: string } | null {
  switch (cat) {
    case "dormitory_hall":
      return { label: "Dorm Hall", cls: "bg-indigo-100 text-indigo-800" };
    case "dormitory_bed":
      return { label: "Bed", cls: "bg-sky-100 text-sky-800" };
    case "villa":
      return { label: "Villa", cls: "bg-amber-100 text-amber-800" };
    default:
      return null;
  }
}

export function formatRoomLabel(roomNumber: string): string {
  const trimmed = (roomNumber || "").trim();
  if (!trimmed) return "";
  return /^\d/.test(trimmed) ? `Rm ${trimmed}` : trimmed;
}

interface RoomPickerProps {
  value: string;
  onChange: (roomNumber: string, room?: PickerRoom) => void;
  /** Optional pre-fetched rooms list to avoid a duplicate /rooms fetch. */
  rooms?: PickerRoom[];
  /** Optional filter predicate (e.g. exclude current room or OOO rooms). */
  filterRoom?: (room: PickerRoom) => boolean;
  /** Room numbers unavailable for the chosen date range (disabled & cannot be picked). */
  unavailableRoomNumbers?: Set<string>;
  /** Show an "Available only" toggle inside the dropdown. */
  showAvailableToggle?: boolean;
  /** Default state of the "Available only" toggle. */
  defaultOnlyAvailable?: boolean;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  compact?: boolean;
  className?: string;
}

export function RoomPicker({
  value,
  onChange,
  rooms: externalRooms,
  filterRoom,
  unavailableRoomNumbers,
  showAvailableToggle = false,
  defaultOnlyAvailable = false,
  placeholder = "Search room #, type, or floor...",
  required = false,
  disabled = false,
  clearable = true,
  compact = false,
  className = "",
}: RoomPickerProps) {
  const { data: fetchedRooms } = useServiceData<PickerRoom[]>("/rooms", []);
  const allRooms = externalRooms ?? fetchedRooms;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(defaultOnlyAvailable);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 240 && rect.top > spaceBelow;
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 4,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 260) - 8)),
      width: Math.max(rect.width, 260),
      openUp,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setOpen(false);
      }
    }
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [open, updatePosition]);

  const selectedRoom = useMemo(
    () => allRooms.find((r) => r.number.toLowerCase() === value.trim().toLowerCase()),
    [allRooms, value]
  );

  const isRoomUnavailable = useCallback(
    (r: PickerRoom) => {
      if (unavailableRoomNumbers && unavailableRoomNumbers.has(r.number)) return true;
      if (
        r.occupancy === "Out of Order" ||
        r.operationalStatus === "Out of Order" ||
        r.operationalStatus === "Maintenance"
      ) {
        return true;
      }
      return false;
    },
    [unavailableRoomNumbers]
  );

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRooms.filter((r) => {
      if (filterRoom && !filterRoom(r)) return false;
      if (onlyAvailable && (isRoomUnavailable(r) || (r.occupancy && r.occupancy !== "Available"))) {
        return false;
      }
      if (!q) return true;
      return (
        r.number.toLowerCase().includes(q) ||
        (r.unitName || "").toLowerCase().includes(q) ||
        (r.parentHallName || "").toLowerCase().includes(q) ||
        (r.type || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.floor != null && `floor ${r.floor}`.includes(q)) ||
        (r.floor != null && `f${r.floor}`.includes(q)) ||
        (r.operationalStatus || r.occupancy || "").toLowerCase().includes(q) ||
        (r.housekeeping || "").toLowerCase().includes(q)
      );
    });
  }, [allRooms, filterRoom, onlyAvailable, isRoomUnavailable, query]);

  const inputPadding = compact ? "pl-8 pr-7 py-1.5 text-xs" : "pl-9 pr-8 py-2 text-sm";

  function handleSelect(room: PickerRoom) {
    onChange(room.number, room);
    setQuery("");
    setOpen(false);
  }

  const dropdownContent =
    open && !disabled && coords && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={dropdownRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.openUp ? "translateY(-100%)" : undefined,
              zIndex: 100,
            }}
            className="rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
          >
            {showAvailableToggle && (
              <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 border-b border-slate-100">
                <span className="text-[11px] font-semibold text-slate-500">
                  {filteredRooms.length} room{filteredRooms.length === 1 ? "" : "s"}
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="rounded border-slate-300 text-[#0D3B2E] focus:ring-[#0D3B2E]"
                  />
                  Available only
                </label>
              </div>
            )}

            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
              {filteredRooms.length === 0 ? (
                <div className="px-3 py-3 text-xs text-slate-500 text-center">
                  {allRooms.length === 0
                    ? "No rooms configured yet — type any room #."
                    : query.trim()
                      ? `No matching room — press Tab or keep "${query.trim()}"`
                      : "No rooms match this filter."}
                </div>
              ) : (
                filteredRooms.map((room) => {
                  const isSelected = room.number.toLowerCase() === value.trim().toLowerCase();
                  const unavail = isRoomUnavailable(room);
                  const opLabel = room.operationalStatus || room.occupancy || "Available";
                  const isAvailable = !unavail && opLabel === "Available";
                  const cat = categoryBadge(room.category);
                  return (
                    <button
                      key={room.id || room.number}
                      type="button"
                      disabled={unavail}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        if (!unavail) handleSelect(room);
                      }}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                        unavail
                          ? "bg-slate-50 text-slate-400 opacity-60 cursor-not-allowed"
                          : isSelected
                            ? "bg-[#ECFDF5] text-[#065F46]"
                            : "hover:bg-slate-50 text-slate-800"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs font-bold">
                            {formatRoomLabel(room.number)}
                          </span>
                          {cat && (
                            <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${cat.cls}`}>
                              {cat.label}
                            </span>
                          )}
                          {room.floor != null && (
                            <span className="text-[10px] text-slate-400">F{room.floor}</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {room.unitName && room.unitName !== room.number ? `${room.unitName} · ` : ""}
                          {room.parentHallName ? `Inside ${room.parentHallName} · ` : ""}
                          {room.type}
                          {room.bedCount ? ` · ${room.bedCount} beds` : ""}
                          {room.housekeeping ? ` · ${room.housekeeping}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {unavail ? (
                          <span className="rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-[10px] font-semibold">
                            {opLabel === "Out of Order" || opLabel === "Maintenance"
                              ? opLabel
                              : "Booked / Restricted"}
                          </span>
                        ) : (
                          opLabel && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isAvailable
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {opLabel}
                            </span>
                          )
                        )}
                        {room.baseRate != null && room.baseRate > 0 && (
                          <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                            {room.baseRate}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <span
          className={`material-symbols-outlined ${
            compact ? "text-[16px] left-2.5" : "text-[18px] left-2.5"
          } text-light-outline absolute pointer-events-none`}
          aria-hidden="true"
        >
          meeting_room
        </span>
        <input
          type="text"
          required={required}
          disabled={disabled}
          value={open ? query : value}
          onFocus={() => {
            if (!disabled) {
              setQuery(value);
              setOpen(true);
            }
          }}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            onChange(next, allRooms.find((r) => r.number.toLowerCase() === next.trim().toLowerCase()));
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
            } else if (e.key === "Enter" && open) {
              const firstSelectable = filteredRooms.find((r) => !isRoomUnavailable(r));
              if (firstSelectable) {
                e.preventDefault();
                handleSelect(firstSelectable);
              }
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full rounded-lg bg-light-surface-container-low border border-light-outline-variant ${inputPadding} text-light-on-surface placeholder:text-light-outline focus:border-accent focus:ring-1 focus:ring-accent disabled:opacity-60`}
        />
        {clearable && value && !disabled ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Clear room"
            onClick={() => {
              onChange("", undefined);
              setQuery("");
            }}
            className="absolute right-2 text-light-outline hover:text-light-on-surface text-xs font-bold px-1"
          >
            ×
          </button>
        ) : (
          <span
            className="material-symbols-outlined text-[16px] text-light-outline absolute right-2 pointer-events-none"
            aria-hidden="true"
          >
            {open ? "expand_less" : "expand_more"}
          </span>
        )}
      </div>

      {/* Selected Room Subtitle Pill when closed */}
      {!open && selectedRoom && !compact && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-light-on-surface-variant">
          {categoryBadge(selectedRoom.category) && (
            <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${categoryBadge(selectedRoom.category)!.cls}`}>
              {categoryBadge(selectedRoom.category)!.label}
            </span>
          )}
          <span className="truncate">{selectedRoom.unitName || selectedRoom.type}</span>
          {selectedRoom.parentHallName && <span>· {selectedRoom.parentHallName}</span>}
          {selectedRoom.floor != null && <span>· Floor {selectedRoom.floor}</span>}
          {(selectedRoom.operationalStatus || selectedRoom.occupancy) && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                (selectedRoom.operationalStatus || selectedRoom.occupancy) === "Available"
                  ? "bg-emerald-100 text-emerald-800"
                  : (selectedRoom.operationalStatus || selectedRoom.occupancy) === "Out of Order" ||
                      selectedRoom.operationalStatus === "Maintenance"
                    ? "bg-red-100 text-red-700"
                    : "bg-amber-100 text-amber-800"
              }`}
            >
              {selectedRoom.operationalStatus || selectedRoom.occupancy}
            </span>
          )}
        </div>
      )}

      {dropdownContent}
    </div>
  );
}
