"use client";

import { apiFetch } from "@/lib/api";

export const ROOM_STATUSES = [
  "Available",
  "Reserved",
  "Occupied",
  "Dirty",
  "Cleaning",
  "Inspected",
  "Maintenance",
  "Blocked",
] as const;

export type RoomStatus = (typeof ROOM_STATUSES)[number];

export interface RoomStatusToken {
  status: RoomStatus;
  label: string;
  primary: string;
  background: string;
  foreground: string;
  border: string;
  badgeClass: string;
  cardFrameClass: string;
  cardSelectedClass: string;
  headerTintClass: string;
  inspectorHeaderClass: string;
  kpiCardClass: string;
  kpiValueClass: string;
  shortHint: string;
}

export const ROOM_STATUS_TOKENS: Record<RoomStatus, RoomStatusToken> = {
  Available: {
    status: "Available",
    label: "Available",
    primary: "#16A34A",
    background: "#DCFCE7",
    foreground: "#166534",
    border: "#86EFAC",
    badgeClass:
      "bg-[#DCFCE7] text-[#166534] border border-[#86EFAC] dark:bg-green-950/75 dark:text-green-200 dark:border-green-700/80",
    cardFrameClass:
      "border-[#86EFAC] hover:border-[#16A34A] dark:border-green-800 dark:hover:border-green-600",
    cardSelectedClass:
      "border-[#16A34A] ring-2 ring-[#16A34A]/30 shadow-md dark:border-green-500",
    headerTintClass:
      "bg-[#DCFCE7]/70 border-b border-[#86EFAC]/80 dark:bg-green-950/50 dark:border-green-800/80",
    inspectorHeaderClass:
      "bg-[#DCFCE7]/85 border-b border-[#86EFAC] dark:bg-green-950/60 dark:border-green-800",
    kpiCardClass:
      "border-[#86EFAC] bg-[#DCFCE7]/45 dark:border-green-800 dark:bg-green-950/35",
    kpiValueClass: "text-[#166534] dark:text-green-200",
    shortHint: "Ready to assign & sell",
  },
  Reserved: {
    status: "Reserved",
    label: "Reserved",
    primary: "#2563EB",
    background: "#DBEAFE",
    foreground: "#1E40AF",
    border: "#93C5FD",
    badgeClass:
      "bg-[#DBEAFE] text-[#1E40AF] border border-[#93C5FD] dark:bg-blue-950/75 dark:text-blue-200 dark:border-blue-700/80",
    cardFrameClass:
      "border-[#93C5FD] hover:border-[#2563EB] dark:border-blue-800 dark:hover:border-blue-600",
    cardSelectedClass:
      "border-[#2563EB] ring-2 ring-[#2563EB]/30 shadow-md dark:border-blue-500",
    headerTintClass:
      "bg-[#DBEAFE]/70 border-b border-[#93C5FD]/80 dark:bg-blue-950/50 dark:border-blue-800/80",
    inspectorHeaderClass:
      "bg-[#DBEAFE]/85 border-b border-[#93C5FD] dark:bg-blue-950/60 dark:border-blue-800",
    kpiCardClass:
      "border-[#93C5FD] bg-[#DBEAFE]/45 dark:border-blue-800 dark:bg-blue-950/35",
    kpiValueClass: "text-[#1E40AF] dark:text-blue-200",
    shortHint: "Held for incoming arrival",
  },
  Occupied: {
    status: "Occupied",
    label: "Occupied",
    primary: "#7C3AED",
    background: "#EDE9FE",
    foreground: "#5B21B6",
    border: "#C4B5FD",
    badgeClass:
      "bg-[#EDE9FE] text-[#5B21B6] border border-[#C4B5FD] dark:bg-violet-950/75 dark:text-violet-200 dark:border-violet-700/80",
    cardFrameClass:
      "border-[#C4B5FD] hover:border-[#7C3AED] dark:border-violet-800 dark:hover:border-violet-600",
    cardSelectedClass:
      "border-[#7C3AED] ring-2 ring-[#7C3AED]/30 shadow-md dark:border-violet-500",
    headerTintClass:
      "bg-[#EDE9FE]/70 border-b border-[#C4B5FD]/80 dark:bg-violet-950/50 dark:border-violet-800/80",
    inspectorHeaderClass:
      "bg-[#EDE9FE]/85 border-b border-[#C4B5FD] dark:bg-violet-950/60 dark:border-violet-800",
    kpiCardClass:
      "border-[#C4B5FD] bg-[#EDE9FE]/45 dark:border-violet-800 dark:bg-violet-950/35",
    kpiValueClass: "text-[#5B21B6] dark:text-violet-200",
    shortHint: "Guest currently in-house",
  },
  Dirty: {
    status: "Dirty",
    label: "Dirty",
    primary: "#D97706",
    background: "#FEF3C7",
    foreground: "#92400E",
    border: "#FCD34D",
    badgeClass:
      "bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] dark:bg-amber-950/75 dark:text-amber-200 dark:border-amber-700/80",
    cardFrameClass:
      "border-[#FCD34D] hover:border-[#D97706] dark:border-amber-800 dark:hover:border-amber-600",
    cardSelectedClass:
      "border-[#D97706] ring-2 ring-[#D97706]/30 shadow-md dark:border-amber-500",
    headerTintClass:
      "bg-[#FEF3C7]/75 border-b border-[#FCD34D]/80 dark:bg-amber-950/50 dark:border-amber-800/80",
    inspectorHeaderClass:
      "bg-[#FEF3C7]/85 border-b border-[#FCD34D] dark:bg-amber-950/60 dark:border-amber-800",
    kpiCardClass:
      "border-[#FCD34D] bg-[#FEF3C7]/45 dark:border-amber-800 dark:bg-amber-950/35",
    kpiValueClass: "text-[#92400E] dark:text-amber-200",
    shortHint: "Needs housekeeping turnover",
  },
  Cleaning: {
    status: "Cleaning",
    label: "Cleaning",
    primary: "#EA580C",
    background: "#FFEDD5",
    foreground: "#9A3412",
    border: "#FDBA74",
    badgeClass:
      "bg-[#FFEDD5] text-[#9A3412] border border-[#FDBA74] dark:bg-orange-950/75 dark:text-orange-200 dark:border-orange-700/80",
    cardFrameClass:
      "border-[#FDBA74] hover:border-[#EA580C] dark:border-orange-800 dark:hover:border-orange-600",
    cardSelectedClass:
      "border-[#EA580C] ring-2 ring-[#EA580C]/30 shadow-md dark:border-orange-500",
    headerTintClass:
      "bg-[#FFEDD5]/75 border-b border-[#FDBA74]/80 dark:bg-orange-950/50 dark:border-orange-800/80",
    inspectorHeaderClass:
      "bg-[#FFEDD5]/85 border-b border-[#FDBA74] dark:bg-orange-950/60 dark:border-orange-800",
    kpiCardClass:
      "border-[#FDBA74] bg-[#FFEDD5]/45 dark:border-orange-800 dark:bg-orange-950/35",
    kpiValueClass: "text-[#9A3412] dark:text-orange-200",
    shortHint: "Housekeeping in progress",
  },
  Inspected: {
    status: "Inspected",
    label: "Inspected",
    primary: "#0D9488",
    background: "#CCFBF1",
    foreground: "#115E59",
    border: "#5EEAD4",
    badgeClass:
      "bg-[#CCFBF1] text-[#115E59] border border-[#5EEAD4] dark:bg-teal-950/75 dark:text-teal-200 dark:border-teal-700/80",
    cardFrameClass:
      "border-[#5EEAD4] hover:border-[#0D9488] dark:border-teal-800 dark:hover:border-teal-600",
    cardSelectedClass:
      "border-[#0D9488] ring-2 ring-[#0D9488]/30 shadow-md dark:border-teal-500",
    headerTintClass:
      "bg-[#CCFBF1]/70 border-b border-[#5EEAD4]/80 dark:bg-teal-950/50 dark:border-teal-800/80",
    inspectorHeaderClass:
      "bg-[#CCFBF1]/85 border-b border-[#5EEAD4] dark:bg-teal-950/60 dark:border-teal-800",
    kpiCardClass:
      "border-[#5EEAD4] bg-[#CCFBF1]/45 dark:border-teal-800 dark:bg-teal-950/35",
    kpiValueClass: "text-[#115E59] dark:text-teal-200",
    shortHint: "Cleared by housekeeping",
  },
  Maintenance: {
    status: "Maintenance",
    label: "Maintenance",
    primary: "#DC2626",
    background: "#FEE2E2",
    foreground: "#991B1B",
    border: "#FCA5A5",
    badgeClass:
      "bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5] dark:bg-red-950/75 dark:text-red-200 dark:border-red-700/80",
    cardFrameClass:
      "border-[#FCA5A5] hover:border-[#DC2626] dark:border-red-800 dark:hover:border-red-600",
    cardSelectedClass:
      "border-[#DC2626] ring-2 ring-[#DC2626]/30 shadow-md dark:border-red-500",
    headerTintClass:
      "bg-[#FEE2E2]/75 border-b border-[#FCA5A5]/80 dark:bg-red-950/50 dark:border-red-800/80",
    inspectorHeaderClass:
      "bg-[#FEE2E2]/85 border-b border-[#FCA5A5] dark:bg-red-950/60 dark:border-red-800",
    kpiCardClass:
      "border-[#FCA5A5] bg-[#FEE2E2]/45 dark:border-red-800 dark:bg-red-950/35",
    kpiValueClass: "text-[#991B1B] dark:text-red-200",
    shortHint: "Under repair (restricted)",
  },
  Blocked: {
    status: "Blocked",
    label: "Blocked",
    primary: "#475569",
    background: "#E2E8F0",
    foreground: "#334155",
    border: "#CBD5E1",
    badgeClass:
      "bg-[#E2E8F0] text-[#334155] border border-[#CBD5E1] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600",
    cardFrameClass:
      "border-[#CBD5E1] hover:border-[#475569] dark:border-slate-700 dark:hover:border-slate-500",
    cardSelectedClass:
      "border-[#475569] ring-2 ring-[#475569]/30 shadow-md dark:border-slate-400",
    headerTintClass:
      "bg-[#E2E8F0]/80 border-b border-[#CBD5E1] dark:bg-slate-800/80 dark:border-slate-700",
    inspectorHeaderClass:
      "bg-[#E2E8F0]/90 border-b border-[#CBD5E1] dark:bg-slate-800 dark:border-slate-700",
    kpiCardClass:
      "border-[#CBD5E1] bg-[#E2E8F0]/55 dark:border-slate-700 dark:bg-slate-800/60",
    kpiValueClass: "text-[#334155] dark:text-slate-200",
    shortHint: "Out of inventory (blocked)",
  },
};

export function normalizeRoomStatus(raw?: string | null): RoomStatus {
  const s = (raw || "Available").trim().toLowerCase();
  if (s === "reserved" || s === "booked") return "Reserved";
  if (s === "occupied" || s === "in-house" || s === "in_house") return "Occupied";
  if (s === "dirty" || s === "checkout") return "Dirty";
  if (s === "cleaning" || s === "awaiting inspection" || s === "housekeeping") return "Cleaning";
  if (s === "inspected" || s === "clean") return "Inspected";
  if (s === "maintenance" || s === "under maintenance") return "Maintenance";
  if (s === "blocked" || s === "out of order" || s === "out_of_order" || s === "ooo") return "Blocked";
  return "Available";
}

export function getRoomStatusToken(raw?: string | null): RoomStatusToken {
  return ROOM_STATUS_TOKENS[normalizeRoomStatus(raw)];
}

export function isRestrictingRoomStatus(raw?: string | null): boolean {
  const norm = normalizeRoomStatus(raw);
  return norm === "Maintenance" || norm === "Blocked";
}

const SYNC_CHANNEL_NAME = "vorvik-room-status";
const SYNC_EVENT_NAME = "vorvik:room-status-changed";

export function broadcastRoomStatusChanged(detail?: {
  roomNumber?: string;
  status?: RoomStatus;
  propertyId?: string | null;
}): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT_NAME, { detail: detail ?? {} }));
  } catch {
    // ignore DOM dispatch errors
  }
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ type: "room_status_changed", ...(detail ?? {}), ts: Date.now() });
      ch.close();
    } catch {
      // ignore BroadcastChannel unavailability
    }
  }
}

export function subscribeRoomStatusSync(
  onSync: () => void,
  options?: { propertyId?: string | null; enabled?: boolean; pollIntervalMs?: number }
): () => void {
  if (typeof window === "undefined") return () => {};
  const enabled = options?.enabled ?? true;
  const pollMs = options?.pollIntervalMs ?? 8000;
  let lastVersion: string | null = null;
  let disposed = false;

  const handleLocalEvent = () => {
    if (!disposed) onSync();
  };

  window.addEventListener(SYNC_EVENT_NAME, handleLocalEvent);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = () => {
        if (!disposed) onSync();
      };
    } catch {
      channel = null;
    }
  }

  const checkLiveVersion = async () => {
    if (disposed || !enabled || document.visibilityState !== "visible") return;
    try {
      const res = await apiFetch<{ version?: string }>("/rooms/live-version", {
        propertyId: options?.propertyId ?? undefined,
      });
      const ver = res?.version ?? "";
      if (lastVersion !== null && ver && ver !== lastVersion) {
        onSync();
      }
      lastVersion = ver;
    } catch {
      // Fail gracefully when offline/unauthenticated
    }
  };

  const handleVisibility = () => {
    if (document.visibilityState === "visible") {
      void checkLiveVersion();
    }
  };

  document.addEventListener("visibilitychange", handleVisibility);
  window.addEventListener("focus", handleVisibility);

  let timer: ReturnType<typeof setInterval> | null = null;
  if (enabled) {
    void checkLiveVersion();
    timer = setInterval(() => {
      void checkLiveVersion();
    }, pollMs);
  }

  return () => {
    disposed = true;
    window.removeEventListener(SYNC_EVENT_NAME, handleLocalEvent);
    document.removeEventListener("visibilitychange", handleVisibility);
    window.removeEventListener("focus", handleVisibility);
    if (channel) {
      try {
        channel.close();
      } catch {
        // ignore
      }
    }
    if (timer) clearInterval(timer);
  };
}
