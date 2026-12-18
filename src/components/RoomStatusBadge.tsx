"use client";

import React from "react";
import { getRoomStatusToken } from "@/lib/roomStatus";

interface RoomStatusBadgeProps {
  status?: string | null;
  size?: "xs" | "sm" | "md";
  prefixLabel?: string;
  className?: string;
}

export function RoomStatusBadge({
  status,
  size = "sm",
  prefixLabel,
  className = "",
}: RoomStatusBadgeProps) {
  const token = getRoomStatusToken(status);
  const pad =
    size === "xs"
      ? "px-2 py-0.5 text-[10px]"
      : size === "md"
        ? "px-3 py-1 text-xs"
        : "px-2.5 py-0.5 text-[11px]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-label font-semibold leading-tight shrink-0 ${pad} ${token.badgeClass} ${className}`}
      title={token.shortHint}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: token.primary }}
        aria-hidden="true"
      />
      <span>{prefixLabel ? `${prefixLabel}${token.label}` : token.label}</span>
    </span>
  );
}
