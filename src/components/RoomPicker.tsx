"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useServiceData } from "@/components/BackendProvider";

export interface PickerRoom {
  id?: string;
  number: string;
  type: string;
  baseRate?: number;
  floor?: number;
  occupancy?: string;
  housekeeping?: string;
}

interface RoomPickerProps {
  value: string;
  onChange: (roomNumber: string, room?: PickerRoom) => void;
  /** Optional pre-fetched rooms list to avoid a duplicate /rooms fetch. */
  rooms?: PickerRoom[];
  /** Optional filter predicate (e.g. exclude current room or OOO rooms). */
  filterRoom?: (room: PickerRoom) => boolean;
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
  showAvailableToggle = false,
  defaultOnlyAvailable = false,
  placeholder = "Search room #, type, or floor...",
  required = false,
  disabled = false,
  clearable = true,
  compact = false,
  className = "",
}: RoomPickerProps) {
  // Always call hook unconditionally; skip network use if externalRooms is provided
  const { data: fetchedRooms } = useServiceData<PickerRoom[]>("/rooms", []);
  const allRooms = externalRooms ?? fetchedRooms;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(defaultOnlyAvailable);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const selectedRoom = useMemo(
    () => allRooms.find((r) => r.number.toLowerCase() === value.trim().toLowerCase()),
    [allRooms, value]
  );

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRooms.filter((r) => {
      if (filterRoom && !filterRoom(r)) return false;
      if (onlyAvailable && r.occupancy && r.occupancy !== "Available") return false;
      if (!q) return true;
      return (
        r.number.toLowerCase().includes(q) ||
        (r.type || "").toLowerCase().includes(q) ||
        (r.floor != null && `floor ${r.floor}`.includes(q)) ||
        (r.floor != null && `f${r.floor}`.includes(q)) ||
        (r.occupancy || "").toLowerCase().includes(q) ||
        (r.housekeeping || "").toLowerCase().includes(q)
      );
    });
  }, [allRooms, filterRoom, onlyAvailable, query]);

  const inputPadding = compact ? "pl-7 pr-7 py-1.5 text-xs" : "pl-8 pr-8 py-2 text-sm";

  function handleSelect(room: PickerRoom) {
    onChange(room.number, room);
    setQuery("");
    setOpen(false);
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <span
          className={`material-symbols-outlined ${
            compact ? "text-[15px] left-2" : "text-[16px] left-2.5"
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
            } else if (e.key === "Enter" && open && filteredRooms.length > 0) {
              e.preventDefault();
              handleSelect(filteredRooms[0]);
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
        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-light-on-surface-variant">
          <span className="truncate">{selectedRoom.type}</span>
          {selectedRoom.floor != null && <span>· Floor {selectedRoom.floor}</span>}
          {selectedRoom.occupancy && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                selectedRoom.occupancy === "Available"
                  ? "bg-emerald-100 text-emerald-800"
                  : selectedRoom.occupancy === "Out of Order"
                    ? "bg-red-100 text-red-700"
                    : "bg-amber-100 text-amber-800"
              }`}
            >
              {selectedRoom.occupancy}
            </span>
          )}
        </div>
      )}

      {/* Searchable Dropdown */}
      {open && !disabled && (
        <div className="absolute z-50 mt-1 w-full min-w-[240px] rounded-xl border border-light-outline-variant bg-white shadow-lg overflow-hidden">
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
                const isAvailable = room.occupancy === "Available";
                return (
                  <button
                    key={room.id || room.number}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(room);
                    }}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? "bg-[#ECFDF5] text-[#065F46]"
                        : "hover:bg-slate-50 text-slate-800"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold">Rm {room.number}</span>
                        {room.floor != null && (
                          <span className="text-[10px] text-slate-400">F{room.floor}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {room.type}
                        {room.housekeeping ? ` · ${room.housekeeping}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {room.occupancy && (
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
        </div>
      )}
    </div>
  );
}
