"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch, getAccessToken, getApiBaseUrl } from "@/lib/api";

export interface FnbOutlet {
  id: string;
  code: string;
  name: string;
  description: string;
  outletType: string;
  location: string;
  currency: string;
  taxRatePct: number;
  serviceChargePct: number;
  orderEnabled: boolean;
  qrOrderingEnabled: boolean;
  roomServiceEnabled: boolean;
  stockDeductionMode: string;
  tableCount: number;
  itemCount: number;
  stationCount: number;
}

export interface FnbStation {
  id: string;
  outletId: string | null;
  outletName: string;
  code: string;
  name: string;
  stationType: string;
  ticketPrefix: string;
  displayDevice: string;
  isDefaultForOutlet: boolean;
  isFallback: boolean;
  activeTickets: number;
}

export interface FnbCategory {
  id: string;
  outletId: string | null;
  defaultStationId: string | null;
  defaultStationName: string;
  name: string;
  description: string;
  displayOrder: number;
}

export interface FnbModifierOption {
  id: string;
  name: string;
  priceDelta: number;
  isDefault: boolean;
}

export interface FnbModifierGroup {
  id: string;
  name: string;
  selectionMode: "single" | "multiple";
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  modifiers: FnbModifierOption[];
}

export interface FnbMenuItem {
  id: string;
  outletId: string | null;
  categoryId: string | null;
  categoryName: string;
  stationId: string | null;
  stationName: string;
  ticketPrefix: string;
  sku: string;
  name: string;
  description: string;
  imageUrl: string;
  basePrice: number;
  sellingPrice: number;
  prepTimeMinutes: number;
  taxCategory: string;
  serviceChargeApplicable: boolean;
  availabilityStatus: "available" | "unavailable" | "temp_unavailable" | "scheduled" | "sold_out";
  dietaryTags: string[];
  allergens: string[];
  itemType: string;
  variants: Array<{ id: string; name: string; sku: string; price: number; isDefault: boolean }>;
  modifierGroups: FnbModifierGroup[];
}

export interface FnbTicketItem {
  id: string;
  orderItemId: string;
  name: string;
  variantName: string;
  quantity: number;
  modifiers: Array<{ id?: string; name: string; priceDelta?: number }>;
  prepNotes: string;
  status: string;
  readyAt: string | null;
}

export interface FnbTicket {
  id: string;
  ticketNumber: string;
  ticketKind: "KOT" | "BOT" | string;
  ticketStatus: string;
  stationId: string;
  stationName: string;
  stationType: string;
  orderId: string;
  orderNumber: string;
  outletId: string | null;
  outletName: string;
  tableLabel: string;
  roomNumber: string;
  source: string;
  orderType: string;
  guestName: string;
  orderNotes: string;
  internalNotes: string;
  priority: string;
  isAddendum: boolean;
  isDelayed: boolean;
  elapsedSeconds: number;
  createdAt: string | null;
  readyAt: string | null;
  items: FnbTicketItem[];
}

export interface FnbOrderItem {
  id: string;
  menuItemId: string | null;
  stationId: string | null;
  itemName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  modifiersUnitPrice: number;
  modifiers: Array<{ id?: string; name: string; priceDelta?: number }>;
  lineTotal: number;
  itemStatus: string;
  prepNotes: string;
  isComplimentary: boolean;
  voidReason: string;
}

export interface FnbOrder {
  id: string;
  orderNumber: string;
  outletId: string | null;
  outletName: string;
  source: string;
  orderType: string;
  orderStatus: string;
  paymentStatus: string;
  tableId: string | null;
  tableLabel: string;
  roomNumber: string;
  reservationCode: string;
  guestName: string;
  guestCount: number;
  folioCode: string;
  currency: string;
  subtotal: number;
  modifierTotal: number;
  discountTotal: number;
  taxTotal: number;
  serviceChargeTotal: number;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  balanceDue: number;
  appliedDiscountLabel: string;
  billRequested: boolean;
  notes: string;
  priority: string;
  stockDeducted: boolean;
  createdBy: string;
  createdAt: string | null;
  items: FnbOrderItem[];
  tickets: Array<{
    id: string;
    ticketNumber: string;
    ticketKind: string;
    ticketStatus: string;
    stationName: string;
    isAddendum?: boolean;
    items: FnbTicketItem[];
  }>;
}

export interface FnbRealtimeEvent {
  seq: number;
  eventId: string;
  eventType: string;
  outletId: string | null;
  stationId: string | null;
  payload: Record<string, unknown>;
  createdAt: string | null;
}

export function playFnbAlertChime(kind: "kot" | "bot" | "ready" = "kot") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === "bot" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(kind === "ready" ? 880 : kind === "bot" ? 660 : 523.25, ctx.currentTime);
    osc.frequency.setValueAtTime(kind === "ready" ? 1046.5 : 783.99, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // autoplay blocked until user interacts
  }
}

/**
 * Reliable reconnect-capable realtime subscriber using SSE + persistent sequence catch-up.
 */
export function useFnbRealtime({
  enabled,
  propertyId,
  onEvents,
}: {
  enabled: boolean;
  propertyId?: string | null;
  onEvents: (events: FnbRealtimeEvent[]) => void;
}) {
  const [connected, setConnected] = useState(false);
  const seqRef = useRef<number>(0);
  const seenRef = useRef<Set<string>>(new Set());
  const cbRef = useRef(onEvents);
  cbRef.current = onEvents;

  useEffect(() => {
    if (!enabled || !propertyId) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let abortCtrl: AbortController | null = null;

    const emitUnique = (evList: FnbRealtimeEvent[], maxSeq?: number) => {
      if (typeof maxSeq === "number" && maxSeq > seqRef.current) {
        seqRef.current = maxSeq;
      }
      const fresh = evList.filter((e) => {
        if (e.seq > seqRef.current) seqRef.current = e.seq;
        if (seenRef.current.has(e.eventId)) return false;
        seenRef.current.add(e.eventId);
        if (seenRef.current.size > 400) {
          const first = seenRef.current.values().next().value;
          if (first) seenRef.current.delete(first);
        }
        return true;
      });
      if (fresh.length > 0) cbRef.current(fresh);
    };

    const runLoop = async () => {
      while (!disposed) {
        try {
          // 1. Always recover missed persisted events since seqRef
          const catchup = await apiFetch<{ latestSeq: number; events: FnbRealtimeEvent[] }>(
            `/fnb/events?since_seq=${seqRef.current}`,
            { propertyId }
          );
          if (disposed) break;
          setConnected(true);
          emitUnique(catchup.events || [], catchup.latestSeq);

          // 2. Open authorized SSE stream for sub-second updates
          const token = getAccessToken();
          if (token) {
            abortCtrl = new AbortController();
            const res = await fetch(
              `${getApiBaseUrl()}/fnb/events/stream?since_seq=${seqRef.current}&property_id=${encodeURIComponent(propertyId)}`,
              {
                credentials: "include",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "X-Property-ID": propertyId,
                },
                signal: abortCtrl.signal,
              }
            );
            if (res.ok && res.body) {
              const reader = res.body.getReader();
              const dec = new TextDecoder();
              let buf = "";
              while (!disposed) {
                const { done, value } = await reader.read();
                if (done) break;
                buf += dec.decode(value, { stream: true });
                const chunks = buf.split("\n\n");
                buf = chunks.pop() || "";
                const parsed: FnbRealtimeEvent[] = [];
                for (const c of chunks) {
                  const dataLine = c.split("\n").find((l) => l.startsWith("data: "));
                  if (!dataLine) continue;
                  try {
                    parsed.push(JSON.parse(dataLine.slice(6)) as FnbRealtimeEvent);
                  } catch {
                    // ignore partial keepalive
                  }
                }
                if (parsed.length > 0) emitUnique(parsed);
              }
            }
          }
        } catch {
          if (!disposed) setConnected(false);
        }
        if (!disposed) {
          await new Promise<void>((r) => {
            timer = setTimeout(r, 2500);
          });
        }
      }
    };

    void runLoop();
    return () => {
      disposed = true;
      abortCtrl?.abort();
      if (timer) clearTimeout(timer);
    };
  }, [enabled, propertyId]);

  return { connected };
}

/** Collect unique error messages from Promise.allSettled without discarding fulfilled feeds. */
export function collectSettledErrors(
  results: readonly PromiseSettledResult<unknown>[],
  fallback = "Failed to load"
): string | null {
  const errs = results
    .filter((r): r is PromiseRejectedResult => r.status === "rejected")
    .map((r) => (r.reason instanceof Error ? r.reason.message : fallback));
  return errs.length > 0 ? Array.from(new Set(errs)).join(" · ") : null;
}
