"use client";

import React, { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { ConciergePanel } from "@/components/ConciergePanel";
import { FrontDeskDeskTools } from "@/components/FrontDeskDeskTools";
import { GuestPicker } from "@/components/GuestPicker";
import { Modal } from "@/components/Modal";
import { RoomPicker } from "@/components/RoomPicker";
import { RoomStatusBadge } from "@/components/RoomStatusBadge";
import { RoomStatusLegend } from "@/components/RoomStatusLegend";
import { PassportOcrButton } from "@/components/PassportOcrButton";
import { CompanionGuestsPanel } from "@/components/CompanionGuestsPanel";
import { UnifiedInboxPanel } from "@/components/UnifiedInboxPanel";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";
import { escapeHtml } from "@/lib/html";
import {
  broadcastRoomStatusChanged,
  isRestrictingRoomStatus,
  normalizeRoomStatus,
} from "@/lib/roomStatus";
import {
  CheckOutSettlementModal,
  EarlyLateTimeModal,
  GuestQrRequestsPanel,
  RoomChangeModal,
  StayExtensionModal,
  StayQrPassModal,
  type StayQrRequestRow,
  type StaySummaryPayload,
  type StayTargetRef,
} from "@/components/StayLifecycleModals";
import {
  buildCheckoutReviewMessage,
  buildPreCheckinMessage,
  openWhatsAppLink,
} from "@/lib/whatsapp";

type QueueTab = "arrivals" | "departures" | "in-house";

interface LiveFrontDeskItem {
  id: string;
  guestName: string;
  meta: string;
  room: string | null;
  roomType: string;
  readiness: string;
  etaOrTime: string;
  balance: number;
  queue: QueueTab;
  bookingStatus?: string;
  email?: string;
  phone?: string;
  checkInDate?: string | null;
  checkOutDate?: string | null;
  nights?: number;
  nightlyRate?: number;
  totalAmount?: number;
  paidAmount?: number;
  roomMoveCount?: number;
  earlyCheckinApproved?: boolean;
  earlyCheckinTime?: string;
  earlyCheckinFee?: number;
  lateCheckoutApproved?: boolean;
  lateCheckoutTime?: string;
  lateCheckoutFee?: number;
  guestIdType?: string;
  guestIdNumber?: string;
  guestNationality?: string;
  guestAddress?: string;
  checkinToken?: string;
  preCheckinCompleted?: boolean;
  guestEta?: string;
  vehiclePlate?: string;
  vipFlag?: boolean;
  doNotRent?: boolean;
  dnrReason?: string;
}

interface RoomOption {
  id: string;
  number: string;
  type: string;
  housekeeping: string;
  occupancy: string;
  operationalStatus?: string;
}

export default function FrontDeskPage() {
  const { globalSearch, selectedProperty } = useAppContext();
  const { hasPermission, activeProperty } = useBackend();
  const canOverrideDirty = hasPermission("frontdesk:override_dirty");
  const canReleaseRoom =
    hasPermission("rooms:manage") ||
    hasPermission("operations:front_desk") ||
    hasPermission("operations:manage");
  const currency = selectedProperty.currencyCode || "USD";

  const { data: items, loading, reload } = useServiceData<LiveFrontDeskItem[]>("/front-desk", []);
  const { data: rooms, reload: reloadRooms } = useServiceData<RoomOption[]>("/rooms", []);
  const { data: qrRequests, reload: reloadQrRequests } = useServiceData<StayQrRequestRow[]>(
    "/front-desk/qr-requests",
    []
  );

  const [activeTab, setActiveTab] = useState<QueueTab>("arrivals");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Legal Check-In Modal (+ Inline Room & Early Check-In Fee)
  const [checkInTarget, setCheckInTarget] = useState<LiveFrontDeskItem | null>(null);
  const [checkInSummary, setCheckInSummary] = useState<StaySummaryPayload | null>(null);
  const [checkInRoom, setCheckInRoom] = useState("");
  const [earlyAction, setEarlyAction] = useState<"none" | "charge" | "waive">("none");
  const [earlyAmount, setEarlyAmount] = useState("0");
  const [earlyReason, setEarlyReason] = useState("");
  const [idType, setIdType] = useState("passport");
  const [idNumber, setIdNumber] = useState("");
  const [nationality, setNationality] = useState("");
  const [address, setAddress] = useState("");
  const [overrideDirty, setOverrideDirty] = useState(false);
  const [overrideDnr, setOverrideDnr] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");

  // R3 Enterprise Lifecycle Modals
  const [checkOutTarget, setCheckOutTarget] = useState<StayTargetRef | null>(null);
  const [roomChangeTarget, setRoomChangeTarget] = useState<StayTargetRef | null>(null);
  const [extendTarget, setExtendTarget] = useState<StayTargetRef | null>(null);
  const [qrPassTarget, setQrPassTarget] = useState<StayTargetRef | null>(null);
  const [timeModalState, setTimeModalState] = useState<{
    target: StayTargetRef;
    mode: "early_checkin" | "late_checkout";
  } | null>(null);

  // Walk-In Modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInGuest, setWalkInGuest] = useState("");
  const [walkInRoom, setWalkInRoom] = useState("");
  const [walkInNights, setWalkInNights] = useState("1");

  const arrivalsCount = items.filter((i) => i.queue === "arrivals").length;
  const departuresCount = items.filter((i) => i.queue === "departures").length;
  const inHouseCount = items.filter((i) => i.queue === "in-house").length;
  const unassignedCount = items.filter((i) => i.queue === "arrivals" && !i.room).length;

  const visibleItems = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (item.queue !== activeTab) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.guestName.toLowerCase().includes(q) ||
        (item.room ?? "unassigned").toLowerCase().includes(q)
      );
    });
  }, [items, activeTab, globalSearch]);

  const toStayTarget = (item: LiveFrontDeskItem): StayTargetRef => ({
    code: item.id,
    guestName: item.guestName,
    roomNumber: item.room || "",
    roomType: item.roomType,
    checkInDate: item.checkInDate,
    checkOutDate: item.checkOutDate,
    nights: item.nights,
    nightlyRate: item.nightlyRate,
    balance: item.balance,
    bookingStatus: item.bookingStatus || (item.queue === "arrivals" ? "Confirmed" : "Checked In"),
    earlyCheckinTime: item.earlyCheckinTime,
    lateCheckoutTime: item.lateCheckoutTime,
  });

  const openCheckInModal = (item: LiveFrontDeskItem) => {
    setError(null);
    setCheckInTarget(item);
    setCheckInSummary(null);
    setCheckInRoom(item.room || "");
    setEarlyAction("none");
    setEarlyAmount("0");
    setEarlyReason("");
    setIdType(item.guestIdType || "passport");
    setIdNumber(item.guestIdNumber || "");
    setNationality(item.guestNationality || "");
    setAddress(item.guestAddress || "");
    setOverrideDirty(false);
    setOverrideDnr(false);
    setOverrideReason("");
    apiFetch<StaySummaryPayload>(`/front-desk/${encodeURIComponent(item.id)}/stay-summary`)
      .then((res) => {
        setCheckInSummary(res);
        if (
          res.earlyCheckinQuote.isEarly &&
          res.earlyCheckinFee === 0 &&
          res.earlyCheckinQuote.suggestedGrossAmount > 0
        ) {
          setEarlyAction("charge");
          setEarlyAmount(res.earlyCheckinQuote.suggestedNetAmount.toFixed(2));
        }
      })
      .catch(() => {
        // non-blocking
      });
  };

  const handleConfirmCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ room?: string; earlyCheckinFee?: number }>(
        `/front-desk/${checkInTarget.id}/check-in`,
        {
          method: "POST",
          body: JSON.stringify({
            guestIdType: idType,
            guestIdNumber: idNumber.trim(),
            guestNationality: nationality.trim(),
            guestAddress: address.trim(),
            roomNumber: checkInRoom.trim(),
            overrideDirtyRoom: overrideDirty,
            overrideDnr: overrideDnr,
            overrideReason: overrideReason.trim(),
            earlyCheckinAction: earlyAction,
            earlyCheckinAmount: earlyAction === "charge" ? Math.max(0, Number(earlyAmount) || 0) : null,
            earlyCheckinReason: earlyReason.trim(),
          }),
        }
      );
      const guestName = checkInTarget.guestName;
      const room = res.room || checkInRoom || checkInTarget.room;
      setCheckInTarget(null);
      await Promise.all([reload(), reloadRooms()]);
      broadcastRoomStatusChanged({ roomNumber: room || undefined, status: "Occupied", propertyId: activeProperty?.uuid });
      setNotice(
        `Checked in ${guestName} into ${room} (ID/Registration saved` +
          (res.earlyCheckinFee && res.earlyCheckinFee > 0
            ? `, Early Check-In ${currency} ${res.earlyCheckinFee.toFixed(2)} posted`
            : "") +
          `).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in blocked");
    } finally {
      setBusy(false);
    }
  };

  const handlePrintRegCard = (item: LiveFrontDeskItem) => {
    const win = window.open("", "_blank", "width=760,height=860");
    if (!win) return;
    win.opener = null;
    const h = escapeHtml;
    win.document.write(`
      <html>
        <head>
          <title>Guest Registration Card — ${h(item.id)}</title>
          <style>
            body { font-family: Inter, Arial, sans-serif; color: #212224; padding: 36px; line-height: 1.5; }
            .hdr { border-bottom: 2px solid #066839; padding-bottom: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 24px; }
            .box { border: 1px solid #d8e3dd; border-radius: 6px; padding: 10px 12px; }
            .lbl { font-size: 11px; text-transform: uppercase; color: #4c5852; }
            .val { font-size: 14px; font-weight: 600; margin-top: 2px; }
            .sig { margin-top: 48px; display: flex; justify-content: space-between; gap: 40px; }
            .line { flex: 1; border-top: 1px solid #212224; padding-top: 6px; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div>
              <h2 style="margin:0;color:#066839">${h(selectedProperty.name)}</h2>
              <div style="font-size:12px;color:#4c5852">Guest Registration & Legal Check-In Card</div>
            </div>
            <div style="text-align:right;font-family:monospace">
              <strong>${h(item.id)}</strong><br/>Room: ${h(item.room || "TBD")}
            </div>
          </div>
          <div class="grid">
            <div class="box"><div class="lbl">Guest Name</div><div class="val">${h(item.guestName)}</div></div>
            <div class="box"><div class="lbl">Email / Phone</div><div class="val">${h(item.email || "-")} · ${h(item.phone || "-")}</div></div>
            <div class="box"><div class="lbl">Stay Dates</div><div class="val">${h(item.checkInDate || "-")} → ${h(item.checkOutDate || "-")}</div></div>
            <div class="box"><div class="lbl">Room Category</div><div class="val">${h(item.roomType)}</div></div>
            <div class="box"><div class="lbl">ID / Passport Type</div><div class="val">${h(idType || item.guestIdType || "-")}</div></div>
            <div class="box"><div class="lbl">ID / Passport Number</div><div class="val">${h(idNumber || item.guestIdNumber || "-")}</div></div>
            <div class="box"><div class="lbl">Nationality</div><div class="val">${h(nationality || item.guestNationality || "-")}</div></div>
            <div class="box"><div class="lbl">Home Address</div><div class="val">${h(address || item.guestAddress || "-")}</div></div>
          </div>
          <p style="font-size:12px;color:#4c5852">
            I confirm that the identification details above are accurate and agree to the property's terms, check-out policies, and settlement of room and incidental charges.
          </p>
          <div class="sig">
            <div class="line">Guest Signature &amp; Date</div>
            <div class="line">Front Desk Agent</div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleUndoCheckIn = async (item: LiveFrontDeskItem) => {
    const reason = window.prompt(
      `Undo check-in for ${item.guestName} (${item.id}) and revert to Confirmed?\nEnter audit reason:`,
      "Accidental check-in"
    );
    if (!reason || reason.trim().length < 4) return;
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/reservations/${encodeURIComponent(item.id)}/reinstate`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim() }),
      });
      await Promise.all([reload(), reloadRooms()]);
      broadcastRoomStatusChanged({ roomNumber: item.room || undefined, propertyId: activeProperty?.uuid });
      setNotice(`Reverted ${item.guestName} (${item.id}) back to Confirmed (Arrivals).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not undo check-in");
    }
  };

  const handleMarkNoShow = async (item: LiveFrontDeskItem) => {
    const feeRaw = window.prompt(
      `Mark ${item.guestName} (${item.id}) as No-Show and release Room ${item.room || "TBD"}?\nOptional No-Show Fee (${currency}, leave 0 for no charge):`,
      "0"
    );
    if (feeRaw === null) return;
    const feeAmount = Math.max(0, Number(feeRaw) || 0);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/front-desk/${encodeURIComponent(item.id)}/no-show`, {
        method: "POST",
        body: JSON.stringify({
          feeAmount,
          reason: "Guest did not arrive by cutoff",
        }),
      });
      await Promise.all([reload(), reloadRooms()]);
      broadcastRoomStatusChanged({ roomNumber: item.room || undefined, status: "Available", propertyId: activeProperty?.uuid });
      setNotice(
        `Marked ${item.guestName} (${item.id}) as No-Show. Room dates released` +
          (feeAmount > 0 ? ` & fee ${currency} ${feeAmount.toFixed(2)} posted.` : ".")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark No-Show");
    }
  };

  const handleSettleDeskPayment = async (item: LiveFrontDeskItem) => {
    setError(null);
    try {
      await apiFetch(`/front-desk/${item.id}/payment`, { method: "POST" });
      await reload();
      setNotice(`Settled balance for ${item.guestName} (${item.id}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment settlement failed");
    }
  };

  const handleAssignFirstAvailable = async (item: LiveFrontDeskItem) => {
    const cleanRoom = rooms.find((r) => {
      const st = normalizeRoomStatus(r.operationalStatus || r.occupancy);
      return !isRestrictingRoomStatus(st) && (st === "Available" || st === "Inspected");
    });
    const targetRoom = cleanRoom?.number;
    if (!targetRoom) {
      setError("No Available or Inspected rooms free to assign (Maintenance/Blocked rooms are restricted).");
      return;
    }
    try {
      await apiFetch(`/front-desk/${item.id}/assign-room`, {
        method: "POST",
        body: JSON.stringify({ room: targetRoom }),
      });
      await Promise.all([reload(), reloadRooms()]);
      broadcastRoomStatusChanged({ roomNumber: targetRoom, status: "Reserved", propertyId: activeProperty?.uuid });
      setNotice(`Assigned ${targetRoom} to ${item.guestName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign room");
    }
  };

  const handleReleaseInspectedRoom = async (roomNumber: string) => {
    setError(null);
    try {
      await apiFetch(`/rooms/${encodeURIComponent(roomNumber)}/release`, {
        method: "POST",
        body: JSON.stringify({ reason: "Released for sale by Front Desk" }),
      });
      await Promise.all([reload(), reloadRooms()]);
      broadcastRoomStatusChanged({ roomNumber, status: "Available", propertyId: activeProperty?.uuid });
      setNotice(`Released room ${roomNumber} from Inspected → Available.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not release room");
    }
  };

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRoom =
      walkInRoom ||
      rooms.find((r) => {
        const st = normalizeRoomStatus(r.operationalStatus || r.occupancy);
        return !isRestrictingRoomStatus(st) && (st === "Available" || st === "Inspected");
      })?.number;
    if (!walkInGuest.trim() || !targetRoom) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/front-desk/walk-in", {
        method: "POST",
        body: JSON.stringify({
          guestName: walkInGuest.trim(),
          room: targetRoom,
          nights: Number(walkInNights) || 1,
        }),
      });
      setWalkInGuest("");
      setWalkInOpen(false);
      setActiveTab("in-house");
      await Promise.all([reload(), reloadRooms()]);
      broadcastRoomStatusChanged({ roomNumber: targetRoom, status: "Occupied", propertyId: activeProperty?.uuid });
      setNotice(`Walk-in checked into ${targetRoom}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Walk-in failed");
    } finally {
      setBusy(false);
    }
  };

  const ensureTokenForItem = async (item: LiveFrontDeskItem): Promise<string> => {
    if (item.checkinToken) return item.checkinToken;
    const res = await apiFetch<{ checkinToken: string }>(`/reservations/${item.id}/checkin-link`, {
      method: "POST",
    });
    return res.checkinToken;
  };

  const handleWhatsAppPreCheckin = async (item: LiveFrontDeskItem) => {
    try {
      const tok = await ensureTokenForItem(item);
      const origin = typeof window !== "undefined" ? window.location.origin : "https://vorwik.com";
      openWhatsAppLink(
        item.phone,
        buildPreCheckinMessage({
          propertyName: selectedProperty.name,
          guestName: item.guestName,
          checkInDate: item.checkInDate || selectedProperty.businessDate || "soon",
          checkinUrl: `${origin}/checkin/${tok}`,
          mapUrl: activeProperty?.mapUrl || "",
        }),
        item.guestName
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate check-in link");
    }
  };

  const handleWhatsAppReview = async (item: LiveFrontDeskItem) => {
    try {
      const tok = await ensureTokenForItem(item);
      const origin = typeof window !== "undefined" ? window.location.origin : "https://vorwik.com";
      openWhatsAppLink(
        item.phone,
        buildCheckoutReviewMessage({
          propertyName: selectedProperty.name,
          guestName: item.guestName,
          stayUrl: `${origin}/stay/${tok}`,
          googleReviewUrl: activeProperty?.googleReviewUrl || "",
          returningPromoCode: activeProperty?.returningPromoCode || "",
          propertySlug: activeProperty?.slug || selectedProperty.slug,
        }),
        item.guestName
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open review link");
    }
  };

  const handleDownloadGuestRegister = async () => {
    try {
      const token = getAccessToken();
      const qs = activeProperty?.uuid ? `?property_id=${encodeURIComponent(activeProperty.uuid)}` : "";
      const res = await fetch(`${API_BASE_URL}/exports/guest-register.csv${qs}`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(activeProperty?.uuid ? { "X-Property-ID": activeProperty.uuid } : {}),
        },
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to export legal guest register");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${selectedProperty.slug || "hotel"}-legal-guest-register.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Downloaded daily Legal Guest Register CSV (Tourist Police / SLTDA ready).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  };

  const isTargetDirty =
    checkInTarget && checkInTarget.readiness !== "Inspected" && checkInTarget.readiness !== "Clean";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Front Desk Operations
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Legal ID/Passport check-in, dirty-room readiness gate, DNR alerts, and auto-housekeeping check-outs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={handleDownloadGuestRegister}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-sm hover:bg-light-surface-container-low"
          >
            Legal Guest Register (CSV)
          </button>
          <button
            type="button"
            onClick={() => {
              setWalkInRoom(rooms.find((r) => r.occupancy === "Available")?.number ?? rooms[0]?.number ?? "");
              setWalkInOpen(true);
            }}
            className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
          >
            + Walk-In Check-In
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Expected Arrivals</div>
          <div className="font-display text-display-lg mt-1">{arrivalsCount}</div>
        </div>
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">In-House Guests</div>
          <div className="font-display text-display-lg text-light-primary mt-1">{inHouseCount}</div>
        </div>
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Due Departures</div>
          <div className="font-display text-display-lg mt-1">{departuresCount}</div>
        </div>
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Unassigned Rooms</div>
          <div className="font-display text-display-lg text-warning mt-1">{unassignedCount}</div>
        </div>
      </div>

      {notice && (
        <div className="rounded-md border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {/* Queue Tabs */}
      <div className="space-y-3">
        {rooms.length > 0 && (
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest dark:bg-slate-900 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Live Room Status Overview ({rooms.length} units)
              </span>
              <RoomStatusLegend compact />
            </div>
            {canReleaseRoom &&
              rooms.some((r) => normalizeRoomStatus(r.operationalStatus || r.housekeeping) === "Inspected") && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-light-outline-variant">
                  <span className="font-label text-[11px] text-[#115E59] dark:text-teal-300 mr-1">
                    Inspected · Ready for Front Desk Release:
                  </span>
                  {rooms
                    .filter((r) => normalizeRoomStatus(r.operationalStatus || r.housekeeping) === "Inspected")
                    .slice(0, 12)
                    .map((r) => (
                      <button
                        key={r.id || r.number}
                        type="button"
                        onClick={() => handleReleaseInspectedRoom(r.number)}
                        title={`Release ${r.number} (${r.type}) from Inspected to Available`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#CCFBF1] text-[#115E59] border border-[#5EEAD4] hover:bg-[#99F6E4] dark:bg-teal-950/75 dark:text-teal-200 dark:border-teal-700 px-2.5 py-0.5 text-[11px] font-label"
                      >
                        <span className="font-mono font-semibold">{r.number}</span>
                        <span>Release → Available</span>
                      </button>
                    ))}
                </div>
              )}
          </div>
        )}

        <div className="flex items-center gap-2 border-b border-light-outline-variant pb-2">
        {(
          [
            ["arrivals", `Arrivals (${arrivalsCount})`],
            ["in-house", `In-House (${inHouseCount})`],
            ["departures", `Departures (${departuresCount})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-4 py-2 rounded font-label text-label-md ${
              activeTab === key
                ? "bg-light-primary-container text-light-on-primary-container"
                : "text-light-on-surface-variant hover:bg-light-surface-container-low"
            }`}
          >
            {label}
          </button>
        ))}
        </div>
      </div>

      {/* Queue List */}
      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest divide-y divide-light-outline-variant">
        {loading ? (
          <div className="p-8 text-center text-light-on-surface-variant">Loading live front desk queues...</div>
        ) : visibleItems.length === 0 ? (
          <div className="p-10 text-center text-body-sm text-light-on-surface-variant">
            No guests in the {activeTab} queue right now.
          </div>
        ) : (
          visibleItems.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-light-surface-container-low/50"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">{item.id}</span>
                  <span className="font-headline text-title-md text-light-on-surface">
                    {item.guestName}
                  </span>
                  {item.vipFlag && (
                    <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-2 py-0.5 font-label text-[11px]">
                      VIP
                    </span>
                  )}
                  {(item.bookingStatus === "Pending" || item.bookingStatus === "Awaiting payment") && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-label text-[11px] font-semibold ${
                        item.bookingStatus === "Awaiting payment"
                          ? "bg-orange-100 text-orange-900 border border-orange-300"
                          : "bg-amber-100 text-amber-900 border border-amber-300"
                      }`}
                    >
                      {item.bookingStatus}
                    </span>
                  )}
                  {item.preCheckinCompleted && (
                    <span className="rounded-full bg-success-container text-on-success-container px-2 py-0.5 font-label text-[11px]">
                      Pre-Checked In ✓
                    </span>
                  )}
                  {item.doNotRent && (
                    <span className="rounded-full bg-light-error-container text-light-on-error-container px-2 py-0.5 font-label text-[11px]">
                      DNR ALERT
                    </span>
                  )}
                  {item.earlyCheckinApproved && (
                    <span className="rounded-full bg-sky-100 text-sky-900 px-2 py-0.5 font-label text-[11px]">
                      Early C/I {item.earlyCheckinTime || "✓"}
                    </span>
                  )}
                  {item.lateCheckoutApproved && (
                    <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-label text-[11px]">
                      Late C/O {item.lateCheckoutTime || "✓"}
                    </span>
                  )}
                  {(item.roomMoveCount ?? 0) > 0 && (
                    <span className="rounded-full bg-indigo-100 text-indigo-900 px-2 py-0.5 font-label text-[11px]">
                      Moved &times;{item.roomMoveCount}
                    </span>
                  )}
                  <RoomStatusBadge status={item.readiness} size="xs" />
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant">
                  {item.meta} · Room: <strong>{item.room || "Unassigned"}</strong> ({item.roomType}) ·{" "}
                  Balance:{" "}
                  <strong className={item.balance > 0 ? "text-warning" : "text-success"}>
                    {currency} {item.balance.toFixed(2)}
                  </strong>
                  {item.guestIdNumber && ` · ID: ${item.guestIdNumber}`}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.queue === "arrivals" && !item.room && (
                  <button
                    type="button"
                    onClick={() => handleAssignFirstAvailable(item)}
                    className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm"
                  >
                    Assign Clean Room
                  </button>
                )}
                {item.queue === "arrivals" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleWhatsAppPreCheckin(item)}
                      className="rounded border border-light-primary text-light-primary px-3 py-1.5 font-label text-label-sm hover:bg-light-primary-container/30"
                    >
                      WhatsApp Check-In Link
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrPassTarget(toStayTarget(item))}
                      className="rounded border border-emerald-300 bg-emerald-50 text-emerald-900 px-3 py-1.5 font-label text-label-sm hover:bg-emerald-100 inline-flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[15px]">qr_code_2</span>
                      Stay QR
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimeModalState({ target: toStayTarget(item), mode: "early_checkin" })}
                      className="rounded border border-sky-300 bg-sky-50 text-sky-900 px-3 py-1.5 font-label text-label-sm hover:bg-sky-100"
                    >
                      Early C/I
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomChangeTarget(toStayTarget(item))}
                      className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm hover:bg-light-surface-container-low"
                    >
                      Room Change
                    </button>
                    <button
                      type="button"
                      onClick={() => setExtendTarget(toStayTarget(item))}
                      className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm hover:bg-light-surface-container-low"
                    >
                      Extend Stay
                    </button>
                    <button
                      type="button"
                      onClick={() => openCheckInModal(item)}
                      className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
                    >
                      Check In &amp; Capture ID
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkNoShow(item)}
                      className="rounded border border-red-300 bg-red-50 text-red-900 px-3 py-1.5 font-label text-label-sm hover:bg-red-100"
                    >
                      Mark No-Show
                    </button>
                  </>
                )}
                {(item.queue === "in-house" || item.queue === "departures") && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleWhatsAppReview(item)}
                      className="rounded border border-light-primary text-light-primary px-3 py-1.5 font-label text-label-sm hover:bg-light-primary-container/30"
                    >
                      WhatsApp Receipt &amp; Review
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrPassTarget(toStayTarget(item))}
                      className="rounded border border-emerald-300 bg-emerald-50 text-emerald-900 px-3 py-1.5 font-label text-label-sm hover:bg-emerald-100 inline-flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[15px]">qr_code_2</span>
                      Stay QR
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintRegCard(item)}
                      className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm"
                    >
                      Reg Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomChangeTarget(toStayTarget(item))}
                      className="rounded border border-indigo-300 bg-indigo-50 text-indigo-900 px-3 py-1.5 font-label text-label-sm hover:bg-indigo-100"
                    >
                      Room Change
                    </button>
                    <button
                      type="button"
                      onClick={() => setExtendTarget(toStayTarget(item))}
                      className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm hover:bg-light-surface-container-low"
                    >
                      Extend Stay
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimeModalState({ target: toStayTarget(item), mode: "late_checkout" })}
                      className="rounded border border-amber-300 bg-amber-50 text-amber-900 px-3 py-1.5 font-label text-label-sm hover:bg-amber-100"
                    >
                      Late C/O
                    </button>
                    {item.balance > 0 && (
                      <button
                        type="button"
                        onClick={() => handleSettleDeskPayment(item)}
                        className="rounded border border-light-primary text-light-primary px-3 py-1.5 font-label text-label-sm"
                      >
                        Settle {currency} {item.balance.toFixed(2)}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUndoCheckIn(item)}
                      className="rounded border border-amber-300 bg-amber-50 text-amber-900 px-3 py-1.5 font-label text-label-sm hover:bg-amber-100"
                    >
                      Undo Check-In
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckOutTarget(toStayTarget(item))}
                      className="rounded bg-light-secondary text-light-on-secondary px-4 py-1.5 font-label text-label-sm"
                    >
                      Check Out &amp; Folio
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Guest QR Self-Service Stay Requests (Extensions, Late C/O, Early C/I, Upgrades) */}
      <GuestQrRequestsPanel
        requests={qrRequests}
        rooms={rooms}
        onChanged={async (msg) => {
          await Promise.all([reload(), reloadRooms(), reloadQrRequests()]);
          broadcastRoomStatusChanged({ propertyId: activeProperty?.uuid });
          setNotice(msg);
        }}
        onTriggerExpressCheckout={(req) => {
          const matched = items.find((i) => i.id === req.reservationCode);
          if (matched) {
            setCheckOutTarget(toStayTarget(matched));
          } else {
            setCheckOutTarget({
              code: req.reservationCode,
              guestName: req.guestName,
              roomNumber: req.roomNumber,
              roomType: "Standard",
            });
          }
        }}
      />

      {/* Sprint D: Live In-Room QR Concierge & Upsell Queue */}
      <ConciergePanel />

      {/* Phase 11B: Shift Logbook, Guest Traces, Lost & Found, Loan Items */}
      <FrontDeskDeskTools />

      {/* Phase 12D: Unified Guest Communications Inbox */}
      <UnifiedInboxPanel />

      {/* Commercial Legal Check-In Modal */}
      {checkInTarget && (
        <Modal
          open={!!checkInTarget}
          onClose={() => setCheckInTarget(null)}
          title={`Guest Check-In · ${checkInTarget.guestName}`}
          subtitle={`${checkInTarget.id} · ${checkInTarget.room || "Unassigned"} (${checkInTarget.readiness})`}
        >
          <form onSubmit={handleConfirmCheckIn} className="space-y-4">
            {checkInTarget.doNotRent && (
              <div className="rounded-lg border border-light-error bg-light-error-container/70 p-3 text-body-sm text-light-on-error-container space-y-2">
                <div className="font-label text-label-md">⚠️ DO-NOT-RENT (DNR) RESTRICTED GUEST</div>
                <div>Reason: {checkInTarget.dnrReason || "Flagged by hotel management"}</div>
                {canOverrideDirty && (
                  <label className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      checked={overrideDnr}
                      onChange={(e) => setOverrideDnr(e.target.checked)}
                    />
                    <span className="font-label text-label-sm">Manager Override DNR (logged to Audit Trail)</span>
                  </label>
                )}
              </div>
            )}

            {isTargetDirty && (
              <div className="rounded-lg border border-warning bg-warning-container/70 p-3 text-body-sm text-on-warning-container space-y-2">
                <div className="font-label text-label-md">
                  Dirty-Room Gate Active ({checkInTarget.room} is {checkInTarget.readiness})
                </div>
                <div>
                  Housekeeping has not marked this room Inspected yet.
                  {canOverrideDirty
                    ? " As Management, you may authorize an audited override below."
                    : " Ask Housekeeping to mark it Inspected or request Manager override."}
                </div>
                {canOverrideDirty && (
                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={overrideDirty}
                        onChange={(e) => setOverrideDirty(e.target.checked)}
                      />
                      <span className="font-label text-label-sm">Authorize Dirty-Room Check-In Override</span>
                    </label>
                    {overrideDirty && (
                      <input
                        required
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Mandatory audit reason (e.g. Early VIP arrival verified by supervisor)"
                        className="w-full rounded border border-warning bg-light-surface-container-lowest px-3 py-1.5 text-body-sm text-light-on-surface"
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <span className="font-label text-label-sm">Assigned Room / Unit (Change or Assign Inline)</span>
              <RoomPicker
                value={checkInRoom}
                onChange={(num) => setCheckInRoom(num)}
                rooms={rooms}
                showAvailableToggle
                defaultOnlyAvailable={!checkInTarget.room}
                placeholder="Select physical unit..."
              />
            </div>

            {checkInSummary && (
              <div
                className={`rounded-lg border p-3 space-y-2 text-xs ${
                  checkInSummary.earlyCheckinQuote.isEarly && checkInSummary.earlyCheckinFee === 0
                    ? "border-sky-300 bg-sky-50/70"
                    : "border-light-outline-variant bg-light-surface-container-low"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-light-on-surface">
                    Early Check-In Policy (Std: {checkInSummary.policy.checkInTime})
                  </span>
                  {checkInSummary.earlyCheckinFee > 0 ? (
                    <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 font-semibold">
                      Pre-Charged ({currency} {checkInSummary.earlyCheckinFee.toFixed(2)})
                    </span>
                  ) : (
                    <span className="text-sky-900 font-medium">{checkInSummary.earlyCheckinQuote.reason}</span>
                  )}
                </div>
                {checkInSummary.earlyCheckinFee === 0 && (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ["none", "Standard Check-In"],
                          ["charge", "Post Early C/I Fee"],
                          ["waive", "Waive / VIP Comp"],
                        ] as const
                      ).map(([act, lbl]) => (
                        <button
                          key={act}
                          type="button"
                          onClick={() => {
                            setEarlyAction(act);
                            if (act === "charge" && Number(earlyAmount) <= 0) {
                              setEarlyAmount(
                                (
                                  checkInSummary.earlyCheckinQuote.suggestedNetAmount ||
                                  Math.round(checkInSummary.nightlyRate * 0.5)
                                ).toFixed(2)
                              );
                            }
                          }}
                          className={`py-1.5 px-2 rounded border font-semibold ${
                            earlyAction === act
                              ? "border-light-primary bg-light-primary text-light-on-primary"
                              : "border-light-outline bg-white"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    {earlyAction === "charge" && (
                      <label className="flex items-center gap-2 pt-1">
                        <span className="text-light-on-surface-variant whitespace-nowrap">
                          Fee ({currency}):
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={earlyAmount}
                          onChange={(e) => setEarlyAmount(e.target.value)}
                          className="w-32 rounded border border-light-outline px-2.5 py-1 bg-white font-mono"
                        />
                      </label>
                    )}
                    {earlyAction === "waive" && (
                      <input
                        type="text"
                        value={earlyReason}
                        onChange={(e) => setEarlyReason(e.target.value)}
                        placeholder="Reason for waiving Early Check-In fee (e.g. Loyalty VIP)..."
                        className="w-full rounded border border-light-outline px-2.5 py-1 bg-white"
                      />
                    )}
                  </>
                )}
              </div>
            )}

            <PassportOcrButton
              onExtracted={(res) => {
                if (res.idType === "National ID") setIdType("national_id");
                else if (res.idType === "Driving License") setIdType("drivers_license");
                else setIdType("passport");
                if (res.idNumber) setIdNumber(res.idNumber);
                if (res.nationality) setNationality(res.nationality);
                if (res.address) setAddress(res.address);
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">ID Document Type</span>
                <select
                  value={idType}
                  onChange={(e) => setIdType(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                >
                  <option value="passport">Passport</option>
                  <option value="national_id">National ID / NIC</option>
                  <option value="drivers_license">Driver&apos;s License</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">ID / Passport Number</span>
                <input
                  required
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="e.g. N8492014"
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Nationality</span>
                <input
                  required
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  placeholder="e.g. Sri Lankan / Swiss"
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Residential Address</span>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="City, Country"
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                />
              </label>
            </div>

            <CompanionGuestsPanel reservationCode={checkInTarget.id} />

            {error && (
              <div className="rounded bg-light-error-container text-light-on-error-container px-3 py-2 text-body-sm">
                {error}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => handlePrintRegCard(checkInTarget)}
                className="rounded border border-light-outline-variant px-3 py-2 font-label text-label-sm"
              >
                Print Registration Card
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCheckInTarget(null)}
                  className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-60"
                >
                  {busy ? "Checking In..." : "Complete Check-In"}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* R3 Enterprise Checkout, Room Change, Stay Extension & Early/Late Time Modals */}
      <CheckOutSettlementModal
        open={!!checkOutTarget}
        target={checkOutTarget}
        currency={currency}
        propertyName={selectedProperty.name}
        canOverrideUnsettled={canOverrideDirty}
        onClose={() => setCheckOutTarget(null)}
        onCompleted={async (res) => {
          await Promise.all([reload(), reloadRooms()]);
          broadcastRoomStatusChanged({
            roomNumber: res.room || undefined,
            status: "Dirty",
            propertyId: activeProperty?.uuid,
          });
          setNotice(
            `Checked out ${res.guestName} from ${res.room}` +
              (res.lateCheckoutFee > 0 ? ` (Late C/O ${currency} ${res.lateCheckoutFee.toFixed(2)})` : "") +
              (res.housekeepingTask ? ` · Created Turnover ${res.housekeepingTask}.` : ".")
          );
        }}
      />

      <RoomChangeModal
        open={!!roomChangeTarget}
        target={roomChangeTarget}
        currency={currency}
        rooms={rooms}
        onClose={() => setRoomChangeTarget(null)}
        onMoved={async (res) => {
          setRoomChangeTarget(null);
          await Promise.all([reload(), reloadRooms()]);
          broadcastRoomStatusChanged({ roomNumber: res.newRoom, propertyId: activeProperty?.uuid });
          setNotice(
            `Moved stay from ${res.oldRoom} → ${res.newRoom}` +
              (res.grossDelta !== 0
                ? ` (${res.grossDelta > 0 ? "+" : ""}${currency} ${res.grossDelta.toFixed(2)} folio adj.).`
                : " (Rate preserved).")
          );
        }}
      />

      <StayExtensionModal
        open={!!extendTarget}
        target={extendTarget}
        currency={currency}
        onClose={() => setExtendTarget(null)}
        onExtended={async (res) => {
          setExtendTarget(null);
          await Promise.all([reload(), reloadRooms()]);
          broadcastRoomStatusChanged({ propertyId: activeProperty?.uuid });
          setNotice(
            `Updated stay to ${res.nights} night(s) (Check-out ${res.checkOutDate})` +
              (res.netTotalDelta !== 0
                ? ` · Folio adjusted ${res.netTotalDelta > 0 ? "+" : ""}${currency} ${res.netTotalDelta.toFixed(2)}.`
                : ".")
          );
        }}
      />

      <EarlyLateTimeModal
        open={!!timeModalState}
        mode={timeModalState?.mode || "early_checkin"}
        target={timeModalState?.target || null}
        currency={currency}
        onClose={() => setTimeModalState(null)}
        onSaved={async (res) => {
          const modeLabel = timeModalState?.mode === "early_checkin" ? "Early Check-In" : "Late Check-Out";
          setTimeModalState(null);
          await Promise.all([reload(), reloadRooms()]);
          setNotice(
            `${modeLabel} approved for ${res.requestedTime}` +
              (res.feePosted > 0 ? ` (${currency} ${res.feePosted.toFixed(2)} posted to folio).` : ".")
          );
        }}
      />

      <StayQrPassModal
        open={!!qrPassTarget}
        target={qrPassTarget}
        propertyName={selectedProperty.name}
        onClose={() => setQrPassTarget(null)}
      />

      {/* Walk-In Modal */}
      <Modal open={walkInOpen} onClose={() => setWalkInOpen(false)} title="Express Walk-In Check-In">
        <form onSubmit={handleWalkInSubmit} className="space-y-3">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Guest Full Name</span>
            <GuestPicker
              required
              value={walkInGuest}
              onChange={(name) => setWalkInGuest(name)}
              placeholder="Search guest profile or type full name..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Room</span>
              <RoomPicker
                required
                value={walkInRoom}
                onChange={(num) => setWalkInRoom(num)}
                rooms={rooms}
                unavailableRoomNumbers={new Set(rooms.filter((r) => r.occupancy !== "Available").map((r) => r.number))}
                filterRoom={(r) => r.occupancy !== "Out of Order"}
                showAvailableToggle
                placeholder="Search available room..."
              />
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Nights</span>
              <input
                type="number"
                min="1"
                max="30"
                value={walkInNights}
                onChange={(e) => setWalkInNights(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWalkInOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md">
              Check In Walk-In
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
