"use client";

import React from "react";
import { ROOM_STATUSES, ROOM_STATUS_TOKENS, type RoomStatus } from "@/lib/roomStatus";

interface RoomStatusLegendProps {
  counts?: Partial<Record<RoomStatus, number>>;
  activeFilter?: string;
  onSelectFilter?: (status: RoomStatus | "All") => void;
  compact?: boolean;
  className?: string;
}

export function RoomStatusLegend({
  counts,
  activeFilter,
  onSelectFilter,
  compact = false,
  className = "",
}: RoomStatusLegendProps) {
  const interactive = typeof onSelectFilter === "function";

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
      role={interactive ? "group" : undefined}
      aria-label="Room status legend"
    >
      {interactive && (
        <button
          type="button"
          onClick={() => onSelectFilter("All")}
          className={`inline-flex items-center gap-1.5 rounded-full border font-label transition-colors ${
            compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
          } ${
            activeFilter === "All" || !activeFilter
              ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700"
          }`}
        >
          All Statuses
        </button>
      )}
      {ROOM_STATUSES.map((st) => {
        const tok = ROOM_STATUS_TOKENS[st];
        const isActive = interactive && activeFilter === st;
        const count = counts?.[st];

        const base = `inline-flex items-center gap-1.5 rounded-full font-label font-medium transition-all ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        } ${tok.badgeClass}`;

        if (interactive) {
          return (
            <button
              key={st}
              type="button"
              onClick={() => onSelectFilter(isActive ? "All" : st)}
              title={`${tok.label}: ${tok.shortHint}`}
              className={`${base} ${
                isActive ? "ring-2 ring-offset-1 ring-slate-900/40 dark:ring-white/40" : "opacity-90 hover:opacity-100"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: tok.primary }}
                aria-hidden="true"
              />
              <span>{tok.label}</span>
              {typeof count === "number" && (
                <span className="font-mono font-bold tabular-nums opacity-85">({count})</span>
              )}
            </button>
          );
        }

        return (
          <span key={st} className={base} title={`${tok.label}: ${tok.shortHint}`}>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: tok.primary }}
              aria-hidden="true"
            />
            <span>{tok.label}</span>
            {typeof count === "number" && (
              <span className="font-mono font-bold tabular-nums opacity-85">({count})</span>
            )}
          </span>
        );
      })}
    </div>
  );
}
