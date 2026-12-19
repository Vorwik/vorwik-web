"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useServiceData } from "@/components/BackendProvider";
import { type Guest } from "@/data/mockData";

interface GuestPickerProps {
  value: string;
  onChange: (guestName: string, guest?: Guest) => void;
  /** Optional pre-fetched guests list to avoid duplicate /guests requests. */
  guests?: Guest[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  compact?: boolean;
  className?: string;
}

export function GuestPicker({
  value,
  onChange,
  guests: externalGuests,
  placeholder = "Search guest profile or type new name...",
  required = false,
  disabled = false,
  clearable = true,
  compact = false,
  className = "",
}: GuestPickerProps) {
  const { data: fetchedGuests } = useServiceData<Guest[]>("/guests", []);
  const allGuests = externalGuests ?? fetchedGuests;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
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
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 280) - 8)),
      width: Math.max(rect.width, 280),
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

  const matchedGuest = useMemo(
    () => allGuests.find((g) => g.name.toLowerCase() === value.trim().toLowerCase()),
    [allGuests, value]
  );

  const filteredGuests = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allGuests.slice(0, 25);
    return allGuests
      .filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          (g.email || "").toLowerCase().includes(q) ||
          (g.phone || "").toLowerCase().includes(q) ||
          (g.idNumber || "").toLowerCase().includes(q) ||
          (g.tier || "").toLowerCase().includes(q) ||
          (g.location || "").toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [allGuests, query]);

  const inputPadding = compact ? "pl-8 pr-7 py-1.5 text-xs" : "pl-9 pr-8 py-2 text-sm";

  function handleSelect(guest: Guest) {
    onChange(guest.name, guest);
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
            <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">
                {filteredGuests.length} guest profile{filteredGuests.length === 1 ? "" : "s"}
              </span>
              <span className="text-[10px] text-slate-400">Pick profile or type new</span>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {filteredGuests.length === 0 ? (
                <div className="px-3 py-3 text-xs text-slate-500 text-center">
                  {query.trim()
                    ? `New guest "${query.trim()}" — keep typing or press Tab`
                    : "No guest profiles yet — type a guest name."}
                </div>
              ) : (
                filteredGuests.map((guest) => {
                  const isSelected = guest.name.toLowerCase() === value.trim().toLowerCase();
                  return (
                    <button
                      key={guest.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(guest);
                      }}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? "bg-[#ECFDF5] text-[#065F46]"
                          : "hover:bg-slate-50 text-slate-800"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-[#0D3B2E] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                          {guest.initials || guest.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold truncate">{guest.name}</span>
                            {guest.doNotRent && (
                              <span className="rounded-full bg-red-100 text-red-700 border border-red-200 px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                                DNR / Blacklisted
                              </span>
                            )}
                            {guest.tier === "VIP" && (
                              <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                                VIP
                              </span>
                            )}
                            {guest.tier === "Corporate" && (
                              <span className="rounded-full bg-blue-100 text-blue-800 px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                                Corp
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {guest.email || "No email"}
                            {guest.phone ? ` · ${guest.phone}` : ""}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {guest.stays}×
                      </span>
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
          person_search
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
            const exact = allGuests.find((g) => g.name.toLowerCase() === next.trim().toLowerCase());
            onChange(next, exact);
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
            } else if (e.key === "Enter" && open && filteredGuests.length > 0) {
              e.preventDefault();
              handleSelect(filteredGuests[0]);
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
            aria-label="Clear guest"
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

      {/* Matched Profile Indicator when closed */}
      {!open && matchedGuest && !compact && (
        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#065F46]">
          <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-1.5 py-0.5 text-[10px] font-semibold">
            Profile Linked
          </span>
          <span className="truncate text-light-on-surface-variant">
            {matchedGuest.tier} · {matchedGuest.stays} stay{matchedGuest.stays === 1 ? "" : "s"}
            {matchedGuest.phone ? ` · ${matchedGuest.phone}` : ""}
          </span>
        </div>
      )}

      {dropdownContent}
    </div>
  );
}
