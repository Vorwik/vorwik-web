"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { GuestPicker } from "@/components/GuestPicker";
import { Modal } from "@/components/Modal";
import { RoomBlockModal } from "@/components/RoomBlockModal";
import { RoomPicker } from "@/components/RoomPicker";
import { RoomStatusBadge } from "@/components/RoomStatusBadge";
import { RoomStatusLegend } from "@/components/RoomStatusLegend";
import { type RoomBlockItem } from "@/lib/accommodationTypes";
import { apiFetch } from "@/lib/api";
import { getPeakHolidayForDate } from "@/lib/holidayCalendar";
import {
  broadcastRoomStatusChanged,
  isRestrictingRoomStatus,
  normalizeRoomStatus,
  subscribeRoomStatusSync,
} from "@/lib/roomStatus";

interface TapeRoom {
  uuid: string;
  id: string;
  number: string;
  unitName?: string;
  type: string;
  category?: string;
  parentUnitId?: string | null;
  roomTypeId: string | null;
  floor: number;
  occupancy: string;
  housekeeping: string;
  operationalStatus?: string;
  baseRate: number;
}

interface TapeReservation {
  id: string;
  guestName: string;
  email: string;
  phone: string;
  roomNumber: string;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  nightlyRate: number;
  taxAmount: number;
  paidAmount: number;
  totalAmount: number;
  channel: string;
  paymentStatus: string;
  bookingStatus: string;
  specialRequests: string;
  hasGuestId: boolean;
}

interface TapeBlock {
  id: string;
  roomNumber: string;
  blockType: string;
  startDate: string;
  endDate: string;
  reason: string;
  maintenanceTicketId: string | null;
}

interface TapeChartPayload {
  property: {
    uuid: string;
    slug: string;
    name: string;
    currencyCode: string;
    businessDate: string;
  };
  startDate: string;
  endDate: string;
  days: number;
  dates: string[];
  rooms: TapeRoom[];
  reservations: TapeReservation[];
  blocks: TapeBlock[];
}

interface AvailabilityQuote {
  currencyCode: string;
  nights: number;
  packages?: { code: string; name: string; pricingMode: string; adultPrice: number; childPrice: number; flatPrice: number }[];
  availableRooms: { number: string; type: string; roomTypeId: string | null; housekeeping: string }[];
  roomTypes: {
    id: string;
    name: string;
    availableCount: number;
    quote: {
      roomOnlySubtotal?: number;
      occupancySurchargeTotal?: number;
      packageTotal?: number;
      packageApplied?: string | null;
      roomSubtotal: number;
      discountAmount: number;
      serviceChargeAmount: number;
      taxAmount: number;
      totalAmount: number;
      taxMode: string;
      promoApplied: string | null;
    };
  }[];
}

function addDaysIso(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function diffDays(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00Z`).getTime();
  const db = new Date(`${b}T00:00:00Z`).getTime();
  return Math.round((db - da) / 86400000);
}

function formatColHeader(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  const dow = d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const day = d.toLocaleDateString("en-US", { day: "2-digit", timeZone: "UTC" });
  const mon = d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  const isWeekend = d.getUTCDay() === 5 || d.getUTCDay() === 6;
  return { dow, day, mon, isWeekend };
}

type SourceGroup = "all" | "walk_in" | "phone" | "website" | "direct" | "ota";

function getSourceMeta(channel?: string | null): {
  group: Exclude<SourceGroup, "all">;
  label: string;
  stripeClass: string;
  badgeClass: string;
  dotClass: string;
} {
  const raw = (channel || "Direct").trim();
  const norm = raw.toLowerCase();
  if (norm === "walk-in" || norm === "walk_in" || norm === "walkin") {
    return {
      group: "walk_in",
      label: "Walk-In",
      stripeClass: "border-l-[5px] border-l-[#F59E0B]",
      badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/40",
      dotClass: "bg-[#F59E0B]",
    };
  }
  if (norm === "phone" || norm === "telephone" || norm === "call") {
    return {
      group: "phone",
      label: "Phone",
      stripeClass: "border-l-[5px] border-l-[#06B6D4]",
      badgeClass: "bg-[#CFFAFE] text-[#155E75] border-[#06B6D4]/40",
      dotClass: "bg-[#06B6D4]",
    };
  }
  if (norm === "website" || norm === "direct web" || norm === "web") {
    return {
      group: "website",
      label: "Website",
      stripeClass: "border-l-[5px] border-l-[#10B981]",
      badgeClass: "bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40",
      dotClass: "bg-[#10B981]",
    };
  }
  if (
    norm.includes("booking") ||
    norm.includes("airbnb") ||
    norm.includes("expedia") ||
    norm.includes("vrbo") ||
    norm.includes("ota") ||
    norm.includes("channex")
  ) {
    return {
      group: "ota",
      label: raw,
      stripeClass: "border-l-[5px] border-l-[#EC4899]",
      badgeClass: "bg-[#FCE7F3] text-[#9D174D] border-[#EC4899]/40",
      dotClass: "bg-[#EC4899]",
    };
  }
  return {
    group: "direct",
    label: raw || "Direct",
    stripeClass: "border-l-[5px] border-l-[#64748B]",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
    dotClass: "bg-[#64748B]",
  };
}

function barColor(status: string) {
  if (status === "Pending") return "bg-[#D97706] text-white border-[#B45309]";
  if (status === "Awaiting payment") return "bg-[#EA580C] text-white border-[#C2410C]";
  if (status === "Checked In") return "bg-[#7C3AED] text-white border-[#5B21B6]";
  if (status === "Checked Out") return "bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600";
  return "bg-[#2563EB] text-white border-[#1E40AF]";
}

export default function TapeChartPage() {
  const { globalSearch, selectedProperty } = useAppContext();
  const { status: authStatus, activeProperty, hasPermission } = useBackend();
  const canOwnerBlock =
    hasPermission("rooms:manage") ||
    hasPermission("operations:manage") ||
    hasPermission("operations:front_desk");

  const [startDate, setStartDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [days, setDays] = useState<number>(14);
  const [catFilter, setCatFilter] = useState<"all" | "standard_room" | "dormitories" | "villa">("all");
  const [sourceFilter, setSourceFilter] = useState<SourceGroup>("all");
  const [chart, setChart] = useState<TapeChartPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Quick Booking Modal (clicking any empty cell)
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bkRoom, setBkRoom] = useState("");
  const [bkRoomTypeId, setBkRoomTypeId] = useState<string | null>(null);
  const [bkCheckIn, setBkCheckIn] = useState(startDate);
  const [bkCheckOut, setBkCheckOut] = useState(addDaysIso(startDate, 2));
  const [bkGuest, setBkGuest] = useState("");
  const [bkEmail, setBkEmail] = useState("");
  const [bkPhone, setBkPhone] = useState("");
  const [bkChannel, setBkChannel] = useState("Direct");
  const [bkBookingStatus, setBkBookingStatus] = useState<"Confirmed" | "Pending" | "Awaiting payment">("Confirmed");
  const [bkAdults, setBkAdults] = useState("2");
  const [bkChildren, setBkChildren] = useState("0");
  const [bkPackageCode, setBkPackageCode] = useState("");
  const [bkPromo, setBkPromo] = useState("");
  const [bkSpecial, setBkSpecial] = useState("");
  const [bkReason, setBkReason] = useState("");
  const [bkQuote, setBkQuote] = useState<AvailabilityQuote | null>(null);
  const [bkSubmitting, setBkSubmitting] = useState(false);

  // Stay Detail, Edit, Move, Cancel & No-Show Modal (clicking any booking bar)
  const [selectedStay, setSelectedStay] = useState<TapeReservation | null>(null);
  const [stayModalTab, setStayModalTab] = useState<"actions" | "edit">("actions");
  const [moveRoomTarget, setMoveRoomTarget] = useState("");
  const [moveReason, setMoveReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelWaiveFee, setCancelWaiveFee] = useState(false);
  const [cancelQuote, setCancelQuote] = useState<{
    policyName: string;
    matchedRuleLabel: string;
    daysBeforeArrival: number;
    penaltyFee: number;
    refundAmount: number;
    additionalChargeDue: number;
  } | null>(null);
  const [noShowReason, setNoShowReason] = useState("");
  const [noShowFee, setNoShowFee] = useState("0");
  const [editGuestName, setEditGuestName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editChannel, setEditChannel] = useState("Direct");
  const [editRoom, setEditRoom] = useState("");
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [editSpecial, setEditSpecial] = useState("");
  const [editRateStrategy, setEditRateStrategy] = useState<"keep_original" | "use_target_rate">("keep_original");
  const [editReason, setEditReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  // Drag & Drop State for moving stays cleanly between rooms & dates
  const [dragStay, setDragStay] = useState<TapeReservation | null>(null);
  const [dropPreview, setDropPreview] = useState<{ room: string; date: string } | null>(null);
  const [dndPending, setDndPending] = useState<{
    stay: TapeReservation;
    targetRoom: TapeRoom;
    droppedDate: string;
    shiftDates: boolean;
  } | null>(null);
  const [dndRateStrategy, setDndRateStrategy] = useState<"keep_original" | "use_target_rate">("keep_original");
  const [dndOverrideDirty, setDndOverrideDirty] = useState(false);
  const [dndReason, setDndReason] = useState("");
  const [dndBusy, setDndBusy] = useState(false);

  // Room Block Modal (place from empty cell OR click existing block bar)
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<RoomBlockItem | null>(null);
  const [blockInitRoom, setBlockInitRoom] = useState("");
  const [blockInitStart, setBlockInitStart] = useState("");
  const [blockInitEnd, setBlockInitEnd] = useState("");

  const propUuid = activeProperty?.uuid;

  const loadChart = useCallback(async () => {
    if (authStatus !== "live" || !propUuid) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<TapeChartPayload>(
        `/tape-chart?start=${startDate}&days=${days}`,
        { propertyId: propUuid }
      );
      setChart(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Tape Chart");
    } finally {
      setLoading(false);
    }
  }, [authStatus, propUuid, startDate, days]);

  useEffect(() => {
    loadChart();
  }, [loadChart]);

  useEffect(() => {
    if (authStatus !== "live" || !propUuid) return;
    return subscribeRoomStatusSync(() => {
      void loadChart();
    }, { propertyId: propUuid });
  }, [authStatus, propUuid, loadChart]);

  // Live dynamic rate quote whenever dates/promo change inside the Quick Book modal
  useEffect(() => {
    if (!bookModalOpen || !propUuid || !bkCheckIn || !bkCheckOut || bkCheckOut <= bkCheckIn) {
      return;
    }
    const q = new URLSearchParams({
      check_in: bkCheckIn,
      check_out: bkCheckOut,
      adults: String(Math.max(1, Number(bkAdults) || 2)),
      children: String(Math.max(0, Number(bkChildren) || 0)),
      ...(bkPackageCode.trim() ? { package_code: bkPackageCode.trim().toUpperCase() } : {}),
      ...(bkPromo.trim() ? { promo_code: bkPromo.trim().toUpperCase() } : {}),
    });
    apiFetch<AvailabilityQuote>(`/availability/quote?${q.toString()}`, { propertyId: propUuid })
      .then(setBkQuote)
      .catch(() => setBkQuote(null));
  }, [bookModalOpen, propUuid, bkCheckIn, bkCheckOut, bkAdults, bkChildren, bkPackageCode, bkPromo]);

  const currency = chart?.property.currencyCode || selectedProperty.currencyCode || "USD";

  const visibleRooms = useMemo(() => {
    if (!chart) return [];
    const q = globalSearch.trim().toLowerCase();
    return chart.rooms.filter((r) => {
      const cat = r.category || "standard_room";
      if (catFilter === "standard_room" && cat !== "standard_room") return false;
      if (catFilter === "dormitories" && cat !== "dormitory_hall" && cat !== "dormitory_bed") return false;
      if (catFilter === "villa" && cat !== "villa") return false;
      if (!q) return true;
      return (
        r.number.toLowerCase().includes(q) ||
        (r.unitName || "").toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q)
      );
    });
  }, [chart, globalSearch, catFilter]);

  const roomsByUuid = useMemo(() => {
    const map = new Map<string, TapeRoom>();
    (chart?.rooms || []).forEach((r) => map.set(r.uuid, r));
    return map;
  }, [chart]);

  const childBedNumbersByHallUuid = useMemo(() => {
    const map = new Map<string, Set<string>>();
    (chart?.rooms || []).forEach((r) => {
      if (r.category === "dormitory_bed" && r.parentUnitId) {
        const s = map.get(r.parentUnitId) || new Set<string>();
        s.add(r.number);
        map.set(r.parentUnitId, s);
      }
    });
    return map;
  }, [chart]);

  useEffect(() => {
    if (!selectedStay || selectedStay.bookingStatus === "Cancelled" || selectedStay.bookingStatus === "Checked Out") {
      setCancelQuote(null);
      return;
    }
    let cancelled = false;
    apiFetch<{
      policyName: string;
      matchedRuleLabel: string;
      daysBeforeArrival: number;
      penaltyFee: number;
      refundAmount: number;
      additionalChargeDue: number;
    }>(
      `/reservations/${encodeURIComponent(selectedStay.id)}/cancellation-quote?waive_fee=${cancelWaiveFee ? "true" : "false"}`
    )
      .then((q) => {
        if (!cancelled) setCancelQuote(q);
      })
      .catch(() => {
        if (!cancelled) setCancelQuote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStay, cancelWaiveFee]);

  const openQuickBook = (room: TapeRoom, clickedDate: string) => {
    setError(null);
    setBkRoom(room.number);
    setBkRoomTypeId(room.roomTypeId);
    setBkCheckIn(clickedDate);
    setBkCheckOut(addDaysIso(clickedDate, 2));
    setBkGuest("");
    setBkEmail("");
    setBkPhone("");
    setBkPromo("");
    setBkAdults("2");
    setBkChildren("0");
    setBkPackageCode("");
    setBkSpecial("");
    setBkReason("");
    setBkQuote(null);
    setBookModalOpen(true);
  };

  const openStayModal = (stay: TapeReservation) => {
    setSelectedStay(stay);
    setStayModalTab("actions");
    setMoveRoomTarget("");
    setMoveReason("");
    setCancelReason("");
    setNoShowReason("");
    setNoShowFee("0");
    setEditGuestName(stay.guestName);
    setEditEmail(stay.email || "");
    setEditPhone(stay.phone || "");
    setEditChannel(stay.channel || "Direct");
    setEditRoom(stay.roomNumber);
    setEditCheckIn(stay.checkInDate);
    setEditCheckOut(stay.checkOutDate);
    setEditSpecial(stay.specialRequests || "");
    setEditRateStrategy("keep_original");
    setEditReason("");
  };

  const handleCellDrop = (e: React.DragEvent, targetRoom: TapeRoom, droppedDate: string) => {
    e.preventDefault();
    setDropPreview(null);
    if (!dragStay) return;
    const stay = dragStay;
    setDragStay(null);

    if (stay.bookingStatus === "Checked Out" || stay.bookingStatus === "Cancelled" || stay.bookingStatus === "No-Show") {
      return;
    }
    const targetOp = targetRoom.operationalStatus || normalizeRoomStatus(targetRoom.housekeeping);
    if (isRestrictingRoomStatus(targetOp)) {
      setError(`Cannot move ${stay.id} to ${targetRoom.number}: unit is ${targetOp}.`);
      return;
    }
    const isSameRoom = targetRoom.number === stay.roomNumber;
    if (isSameRoom && droppedDate === stay.checkInDate) return;
    if (isSameRoom && stay.bookingStatus === "Checked In") {
      setError("Checked-in reservations cannot shift their check-in date via drag; drag to another room or extend check-out.");
      return;
    }

    const insideOriginalRange = droppedDate >= stay.checkInDate && droppedDate < stay.checkOutDate;
    const shouldShiftDates = stay.bookingStatus !== "Checked In" && (isSameRoom || !insideOriginalRange);
    setDndPending({
      stay,
      targetRoom,
      droppedDate,
      shiftDates: shouldShiftDates,
    });
    setDndRateStrategy("keep_original");
    setDndOverrideDirty(false);
    setDndReason("");
    setError(null);
  };

  const handleConfirmDndMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dndPending || dndReason.trim().length < 2) {
      setError("A reason (minimum 2 characters) is required to move a reservation.");
      return;
    }
    setDndBusy(true);
    setError(null);
    try {
      const { stay, targetRoom, droppedDate, shiftDates } = dndPending;
      const newCheckInDate = shiftDates ? droppedDate : stay.checkInDate;
      const newCheckOutDate = shiftDates ? addDaysIso(droppedDate, stay.nights) : stay.checkOutDate;
      const res = await apiFetch<{ oldRoom: string; newRoom: string; checkInDate?: string; checkOutDate?: string }>(
        `/reservations/${encodeURIComponent(stay.id)}/move-room`,
        {
          method: "POST",
          body: JSON.stringify({
            newRoomNumber: targetRoom.number,
            newCheckInDate,
            newCheckOutDate,
            rateStrategy: dndRateStrategy,
            overrideDirtyRoom: dndOverrideDirty,
            reason: dndReason.trim(),
          }),
        }
      );
      setDndPending(null);
      await loadChart();
      broadcastRoomStatusChanged({ roomNumber: res.newRoom, propertyId: propUuid });
      setNotice(
        `Moved ${stay.id}: ${res.oldRoom} → ${res.newRoom} (${res.checkInDate || newCheckInDate} → ${res.checkOutDate || newCheckOutDate}) · Reason: ${dndReason.trim()}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete drag-and-drop move");
    } finally {
      setDndBusy(false);
    }
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkGuest.trim() || !bkRoom || bkReason.trim().length < 2) {
      setError("Guest name, room, and a booking reason (min 2 chars) are required.");
      return;
    }
    setBkSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ id: string; totalAmount: number; dnrWarning?: string | null }>(
        "/reservations",
        {
          method: "POST",
          idempotent: true,
          body: JSON.stringify({
            guestName: bkGuest.trim(),
            email: bkEmail.trim() || "guest@hotel.local",
            phone: bkPhone.trim(),
            roomNumber: bkRoom,
            roomTypeId: bkRoomTypeId,
            checkInDate: bkCheckIn,
            checkOutDate: bkCheckOut,
            adults: Math.max(1, Number(bkAdults) || 2),
            children: Math.max(0, Number(bkChildren) || 0),
            guestsLabel: `${Math.max(1, Number(bkAdults) || 2)} Adult${Number(bkAdults) > 1 ? "s" : ""}${Number(bkChildren) > 0 ? `, ${bkChildren} Child${Number(bkChildren) > 1 ? "ren" : ""}` : ""}`,
            channel: bkChannel,
            bookingStatus: bkBookingStatus,
            packageCode: bkPackageCode || null,
            promoCode: bkPromo.trim() || null,
            specialRequests: bkSpecial.trim(),
            reason: bkReason.trim(),
          }),
        }
      );
      setBookModalOpen(false);
      await loadChart();
      broadcastRoomStatusChanged({ roomNumber: bkRoom, propertyId: propUuid });
      setNotice(
        `Confirmed ${res.id} for ${bkGuest.trim()} in ${bkRoom} (${currency} ${res.totalAmount.toFixed(2)}).` +
          (res.dnrWarning ? ` ⚠️ DNR Alert: ${res.dnrWarning}` : "")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setBkSubmitting(false);
    }
  };

  const handleMoveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStay || !moveRoomTarget || moveReason.trim().length < 2) {
      setError("Please select a target room and enter a move reason (min 2 chars).");
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ oldRoom: string; newRoom: string }>(
        `/reservations/${selectedStay.id}/move-room`,
        {
          method: "POST",
          body: JSON.stringify({ newRoomNumber: moveRoomTarget, reason: moveReason.trim() }),
        }
      );
      setSelectedStay(null);
      await loadChart();
      broadcastRoomStatusChanged({ roomNumber: res.newRoom, propertyId: propUuid });
      setNotice(`Moved ${selectedStay.id} from ${res.oldRoom} → ${res.newRoom} (${moveReason.trim()}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not move room");
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveEditStay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStay || editReason.trim().length < 2) {
      setError("Enter an edit reason (minimum 2 characters).");
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      const updated = await apiFetch<{ roomNumber: string; checkInDate: string; checkOutDate: string }>(
        `/reservations/${encodeURIComponent(selectedStay.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            guestName: editGuestName.trim(),
            email: editEmail.trim(),
            phone: editPhone.trim(),
            channel: editChannel,
            roomNumber: editRoom,
            checkInDate: editCheckIn,
            checkOutDate: editCheckOut,
            specialRequests: editSpecial.trim(),
            rateStrategy: editRateStrategy,
            reason: editReason.trim(),
          }),
        }
      );
      setSelectedStay(null);
      await loadChart();
      broadcastRoomStatusChanged({ roomNumber: updated.roomNumber, propertyId: propUuid });
      setNotice(
        `Updated ${selectedStay.id} (${updated.roomNumber} · ${updated.checkInDate} → ${updated.checkOutDate}) · Reason: ${editReason.trim()}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not edit reservation");
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelStay = async () => {
    if (!selectedStay || cancelReason.trim().length < 2) {
      setError("Enter a cancellation reason (min 2 chars).");
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ cancellationFee?: number; refundAmount?: number }>(
        `/reservations/${selectedStay.id}/cancel`,
        {
          method: "POST",
          body: JSON.stringify({
            reason: cancelReason.trim(),
            applyPolicy: true,
            waiveFee: cancelWaiveFee,
            autoPostBilling: true,
          }),
        }
      );
      setSelectedStay(null);
      setCancelReason("");
      setCancelWaiveFee(false);
      await loadChart();
      broadcastRoomStatusChanged({ propertyId: propUuid });
      setNotice(
        `Cancelled reservation ${selectedStay.id} · Fee: ${currency} ${Number(res.cancellationFee ?? 0).toFixed(2)} · Refund: ${currency} ${Number(res.refundAmount ?? 0).toFixed(2)} · Reason: ${cancelReason.trim()}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel stay");
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkNoShow = async () => {
    if (!selectedStay || noShowReason.trim().length < 2) {
      setError("Enter a No-Show reason (min 2 chars).");
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      const feeNum = Math.max(0, Number(noShowFee) || 0);
      await apiFetch(`/reservations/${encodeURIComponent(selectedStay.id)}/no-show`, {
        method: "POST",
        body: JSON.stringify({ reason: noShowReason.trim(), noShowFee: feeNum }),
      });
      setSelectedStay(null);
      setNoShowReason("");
      setNoShowFee("0");
      await loadChart();
      broadcastRoomStatusChanged({ propertyId: propUuid });
      setNotice(
        `Marked ${selectedStay.id} as No-Show (${noShowReason.trim()})${feeNum > 0 ? ` · Fee posted.` : "."}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark reservation as No-Show");
    } finally {
      setActionBusy(false);
    }
  };

  const matchedQuote = bkQuote?.roomTypes.find((rt) => rt.id === bkRoomTypeId)?.quote ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Visual Room Tape Chart
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Click any open date cell to book with live dynamic pricing, or click a stay bar to move rooms &amp; manage dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-0.5">
            {(
              [
                { value: 1, label: "Day" },
                { value: 7, label: "Week" },
                { value: 14, label: "2 Weeks" },
                { value: 30, label: "Month" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDays(opt.value)}
                className={`rounded px-2.5 py-1.5 font-label text-label-sm transition-colors ${
                  days === opt.value
                    ? "bg-light-primary text-light-on-primary"
                    : "text-light-on-surface-variant hover:text-light-on-surface"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setStartDate(addDaysIso(startDate, -days))}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-sm hover:bg-light-surface-container-low"
          >
            ← Prev {days === 1 ? "Day" : days === 30 ? "Month" : `${days}d`}
          </button>
          <button
            type="button"
            onClick={() => setStartDate(new Date().toISOString().slice(0, 10))}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-sm hover:bg-light-surface-container-low"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setStartDate(addDaysIso(startDate, days))}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-sm hover:bg-light-surface-container-low"
          >
            Next {days === 1 ? "Day" : days === 30 ? "Month" : `${days}d`} →
          </button>
          <input
            type="date"
            aria-label="Tape chart start date"
            value={startDate}
            onChange={(e) => {
              if (e.target.value) setStartDate(e.target.value);
            }}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-mono text-label-sm"
          />
        </div>
      </div>

      {/* Legend, Source Filter & Category Filter */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-body-sm text-light-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#D97706]" /> Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#EA580C]" /> Awaiting payment
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#2563EB]" /> Confirmed (Reserved)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#7C3AED]" /> Checked In (Occupied)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-300 border border-slate-400" /> Checked Out
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-100 border border-indigo-400 border-dashed" /> Dorm Hall / Bed Lock
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border border-[#DC2626] bg-[#FEE2E2]" /> Maintenance Block
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border border-[#475569] bg-[#E2E8F0]" /> Owner Use Block
            </span>
          </div>

          <div className="flex items-center gap-1.5">
          {(
            [
              { id: "all", label: "All" },
              { id: "standard_room", label: "Rooms" },
              { id: "dormitories", label: "Dormitories" },
              { id: "villa", label: "Villas" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCatFilter(f.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-label border ${
                catFilter === f.id
                  ? "bg-light-primary text-light-on-primary border-light-primary"
                  : "bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        </div>

        {/* Source Colour Legend & Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-light-outline-variant bg-light-surface-container-low/70 px-3 py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-label text-light-on-surface-variant mr-1">Booking Source:</span>
            {(
              [
                { id: "all", label: "All Sources", dot: "bg-slate-400" },
                { id: "walk_in", label: "Walk-In", dot: "bg-[#F59E0B]" },
                { id: "phone", label: "Phone", dot: "bg-[#06B6D4]" },
                { id: "website", label: "Website", dot: "bg-[#10B981]" },
                { id: "ota", label: "OTAs (Booking.com / Airbnb / Expedia)", dot: "bg-[#EC4899]" },
                { id: "direct", label: "Direct / Corporate", dot: "bg-[#64748B]" },
              ] as const
            ).map((src) => (
              <button
                key={src.id}
                type="button"
                onClick={() => setSourceFilter(src.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-label border transition-colors ${
                  sourceFilter === src.id
                    ? "bg-light-on-surface text-light-surface border-light-on-surface"
                    : "bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-outline"
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-sm ${src.dot}`} />
                {src.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-light-on-surface-variant">
            Left stripe &amp; badge = Source · Bar fill = Status
          </span>
        </div>

        <RoomStatusLegend compact />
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

      {loading && !chart ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-10 text-center text-light-on-surface-variant">
          Loading live Tape Chart from PostgreSQL...
        </div>
      ) : !chart || visibleRooms.length === 0 ? (
        <div className="rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-10 text-center space-y-3">
          <h2 className="font-headline text-title-md">No physical rooms on the Tape Chart yet</h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Add rooms in the Rooms module (or Onboarding Wizard) to start managing bookings visually.
          </p>
          <Link
            href="/rooms"
            className="inline-block rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
          >
            Go to Rooms &amp; Categories →
          </Link>
        </div>
      ) : (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto shadow-sm">
          <div style={{ minWidth: `${210 + chart.dates.length * (chart.dates.length === 1 ? 320 : chart.dates.length <= 7 ? 118 : 76)}px` }}>
            {/* Header Row */}
            <div
              className="grid border-b border-light-outline-variant bg-light-surface-container-low sticky top-0 z-10"
              style={{
                gridTemplateColumns: `210px repeat(${chart.dates.length}, minmax(${chart.dates.length === 1 ? 320 : chart.dates.length <= 7 ? 114 : 72}px, 1fr))`,
              }}
            >
              <div className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant border-r border-light-outline-variant">
                Room · Status ({visibleRooms.length})
              </div>
              {chart.dates.map((iso) => {
                const { dow, day, mon, isWeekend } = formatColHeader(iso);
                const isToday = iso === new Date().toISOString().slice(0, 10);
                const peak = getPeakHolidayForDate(iso, activeProperty?.country, activeProperty?.currencyCode);
                return (
                  <div
                    key={iso}
                    title={peak ? `${peak.name} (+${peak.suggestedUpliftPct}% suggested peak)` : iso}
                    className={`px-1 py-2 text-center border-r border-light-outline-variant last:border-r-0 ${
                      isToday
                        ? "bg-light-primary-container text-light-on-primary-container"
                        : peak
                        ? "bg-warning-container/45 text-on-warning-container"
                        : isWeekend
                        ? "bg-light-surface-container/60"
                        : ""
                    }`}
                  >
                    <div className="font-mono text-[10px] uppercase opacity-75">
                      {dow} · {mon}
                    </div>
                    <div className="font-mono text-mono-sm font-semibold">{day}</div>
                    {peak && (
                      <div className="mt-0.5 rounded bg-warning-container px-1 text-[9px] font-bold truncate">
                        {peak.tag}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Room Rows */}
            {visibleRooms.map((room) => {
              const roomStays = chart.reservations.filter(
                (s) =>
                  s.roomNumber === room.number &&
                  (sourceFilter === "all" || getSourceMeta(s.channel).group === sourceFilter)
              );
              const colMin = chart.dates.length === 1 ? 320 : chart.dates.length <= 7 ? 114 : 72;
              const roomBlocks = chart.blocks.filter((b) => b.roomNumber === room.number);
              const parentHall =
                room.category === "dormitory_bed" && room.parentUnitId
                  ? roomsByUuid.get(room.parentUnitId)
                  : undefined;
              const inheritedHallStays = parentHall
                ? chart.reservations.filter((s) => s.roomNumber === parentHall.number)
                : [];
              const inheritedHallBlocks = parentHall
                ? chart.blocks.filter((b) => b.roomNumber === parentHall.number)
                : [];
              const childBedSet =
                room.category === "dormitory_hall"
                  ? childBedNumbersByHallUuid.get(room.uuid)
                  : undefined;
              const childBedStays = childBedSet
                ? chart.reservations.filter((s) => childBedSet.has(s.roomNumber))
                : [];
              const catLabel =
                room.category === "dormitory_hall"
                  ? "Hall"
                  : room.category === "dormitory_bed"
                    ? "Bed"
                    : room.category === "villa"
                      ? "Villa"
                      : "";

              return (
                <div
                  key={room.uuid}
                  className="grid border-b border-light-outline-variant last:border-b-0 relative"
                  style={{ gridTemplateColumns: `210px repeat(${chart.dates.length}, minmax(${colMin}px, 1fr))` }}
                >
                  {/* Sticky Room Label */}
                  <div className="px-3 py-2 border-r border-light-outline-variant bg-light-surface-container-lowest dark:bg-slate-900 flex items-center justify-between gap-2">
                    <div className="min-w-0 w-full space-y-0.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-mono-sm font-semibold text-light-on-surface truncate">
                            {room.unitName && room.unitName !== room.number ? room.unitName : room.number}
                          </span>
                          {catLabel && (
                            <span
                              className={`rounded px-1 py-0.5 text-[9px] font-label shrink-0 ${
                                room.category === "dormitory_hall"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : room.category === "dormitory_bed"
                                    ? "bg-sky-100 text-sky-800"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {catLabel}
                            </span>
                          )}
                        </div>
                        <RoomStatusBadge
                          status={room.operationalStatus || normalizeRoomStatus(room.housekeeping)}
                          size="xs"
                        />
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant truncate">
                        {parentHall ? `${parentHall.unitName || parentHall.number} · ` : ""}
                        {room.type} · {currency} {room.baseRate}
                      </div>
                    </div>
                  </div>

                  {/* Clickable Date Cells (also Drop Targets for Drag & Drop Reschedule / Room Move) */}
                  {chart.dates.map((iso) => {
                    const isDropTarget =
                      dropPreview?.room === room.number && dropPreview?.date === iso;
                    return (
                      <button
                        key={iso}
                        type="button"
                        title={`Book ${room.unitName || room.number} starting ${iso}`}
                        onClick={() => openQuickBook(room, iso)}
                        onDragOver={(e) => {
                          if (!dragStay) return;
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (dropPreview?.room !== room.number || dropPreview?.date !== iso) {
                            setDropPreview({ room: room.number, date: iso });
                          }
                        }}
                        onDragLeave={() => {
                          if (dropPreview?.room === room.number && dropPreview?.date === iso) {
                            setDropPreview(null);
                          }
                        }}
                        onDrop={(e) => handleCellDrop(e, room, iso)}
                        className={`h-14 border-r border-light-outline-variant/70 last:border-r-0 transition-colors ${
                          isDropTarget
                            ? "bg-light-primary/25 ring-2 ring-inset ring-light-primary"
                            : "hover:bg-light-primary-container/35"
                        }`}
                      />
                    );
                  })}

                  {/* Overlay Layer for Reservations, Dormitory Locks & OOO Blocks */}
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 grid items-center"
                    style={{
                      left: "210px",
                      gridTemplateColumns: `repeat(${chart.dates.length}, minmax(${colMin}px, 1fr))`,
                    }}
                  >
                    {inheritedHallBlocks.map((blk) => {
                      const rawStart = diffDays(chart.startDate, blk.startDate);
                      const rawEnd = diffDays(chart.startDate, blk.endDate);
                      const colStart = Math.max(0, rawStart) + 1;
                      const colEnd = Math.min(chart.dates.length, rawEnd) + 1;
                      if (colEnd <= colStart) return null;
                      return (
                        <div
                          key={`hb-${blk.id}`}
                          style={{ gridColumn: `${colStart} / ${colEnd}` }}
                          title={`Hall Maintenance Block (${parentHall?.number}): ${blk.reason}`}
                          className="mx-0.5 h-10 rounded border border-dashed border-red-400 bg-red-50/90 text-red-800 px-2 flex items-center text-[10px] font-label truncate"
                        >
                          Hall Maint. · {blk.reason}
                        </div>
                      );
                    })}

                    {inheritedHallStays.map((stay) => {
                      const rawStart = diffDays(chart.startDate, stay.checkInDate);
                      const rawEnd = diffDays(chart.startDate, stay.checkOutDate);
                      const colStart = Math.max(0, rawStart) + 1;
                      const colEnd = Math.min(chart.dates.length, rawEnd) + 1;
                      if (colEnd <= colStart) return null;
                      return (
                        <div
                          key={`hs-${stay.id}`}
                          style={{ gridColumn: `${colStart} / ${colEnd}` }}
                          title={`Blocked by Whole-Hall Reservation ${stay.id} (${stay.guestName})`}
                          className="mx-0.5 h-10 rounded border border-dashed border-indigo-400 bg-indigo-50/90 text-indigo-800 px-2 flex items-center text-[10px] font-label truncate"
                        >
                          Hall Reserved · {stay.guestName}
                        </div>
                      );
                    })}

                    {childBedStays.map((stay) => {
                      const rawStart = diffDays(chart.startDate, stay.checkInDate);
                      const rawEnd = diffDays(chart.startDate, stay.checkOutDate);
                      const colStart = Math.max(0, rawStart) + 1;
                      const colEnd = Math.min(chart.dates.length, rawEnd) + 1;
                      if (colEnd <= colStart) return null;
                      return (
                        <div
                          key={`cb-${stay.id}`}
                          style={{ gridColumn: `${colStart} / ${colEnd}` }}
                          title={`Whole-hall exclusive booking blocked: ${stay.roomNumber} reserved (${stay.id})`}
                          className="mx-0.5 h-6 self-end mb-1 rounded border border-dashed border-amber-500 bg-amber-50/90 text-amber-900 px-1.5 flex items-center text-[9px] font-label truncate"
                        >
                          Bed {stay.roomNumber} Occupied
                        </div>
                      );
                    })}

                    {roomBlocks.map((blk) => {
                      const rawStart = diffDays(chart.startDate, blk.startDate);
                      const rawEnd = diffDays(chart.startDate, blk.endDate);
                      const colStart = Math.max(0, rawStart) + 1;
                      const colEnd = Math.min(chart.dates.length, rawEnd) + 1;
                      if (colEnd <= colStart) return null;
                      const isOwner = blk.blockType === "OWNER";
                      const isIcal = blk.blockType === "ICAL";
                      const blkTitle = isOwner ? "Owner Use" : isIcal ? "OTA iCal" : "Maintenance";
                      return (
                        <button
                          key={blk.id}
                          type="button"
                          onClick={() => {
                            setEditingBlock({
                              id: blk.id,
                              roomNumber: blk.roomNumber,
                              unitName: room.unitName || blk.roomNumber,
                              roomType: room.type,
                              blockType: (blk.blockType as RoomBlockItem["blockType"]) || "MAINTENANCE",
                              blockLabel: blkTitle,
                              startDate: blk.startDate,
                              endDate: blk.endDate,
                              nights: diffDays(blk.startDate, blk.endDate),
                              reason: blk.reason,
                              maintenanceTicketId: blk.maintenanceTicketId,
                              isActive: true,
                              lifecycle: "Active Now",
                            });
                            setBlockModalOpen(true);
                          }}
                          style={{ gridColumn: `${colStart} / ${colEnd}` }}
                          title={`${blkTitle}: ${blk.reason} (Click to Edit / Release)`}
                          className={`pointer-events-auto mx-0.5 h-10 rounded border px-2 flex items-center gap-1 overflow-hidden text-[11px] font-label shadow-sm hover:opacity-90 ${
                            isOwner
                              ? "border-[#475569] bg-[#E2E8F0] text-[#334155]"
                              : isIcal
                                ? "border-indigo-400 bg-indigo-50 text-indigo-800"
                                : "border-[#DC2626] bg-[#FEE2E2] text-[#991B1B]"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[14px] shrink-0">
                            {isOwner ? "lock_person" : isIcal ? "sync" : "build"}
                          </span>
                          <span className="truncate">
                            {blkTitle} · {blk.reason}
                          </span>
                        </button>
                      );
                    })}

                    {roomStays.map((stay) => {
                      const rawStart = diffDays(chart.startDate, stay.checkInDate);
                      const rawEnd = diffDays(chart.startDate, stay.checkOutDate);
                      const colStart = Math.max(0, rawStart) + 1;
                      const colEnd = Math.min(chart.dates.length, rawEnd) + 1;
                      if (colEnd <= colStart) return null;
                      const src = getSourceMeta(stay.channel);
                      const canDrag = stay.bookingStatus === "Confirmed" || stay.bookingStatus === "Checked In";
                      const isDraggingThis = dragStay?.id === stay.id;
                      return (
                        <button
                          key={stay.id}
                          type="button"
                          draggable={canDrag}
                          onDragStart={(e) => {
                            if (!canDrag) return;
                            e.dataTransfer.setData("text/plain", stay.id);
                            e.dataTransfer.effectAllowed = "move";
                            setDragStay(stay);
                          }}
                          onDragEnd={() => {
                            setDragStay(null);
                            setDropPreview(null);
                          }}
                          onClick={() => openStayModal(stay)}
                          style={{ gridColumn: `${colStart} / ${colEnd}` }}
                          title={`${stay.guestName} (${stay.id}) · ${src.label} · ${stay.bookingStatus} · ${stay.checkInDate} → ${stay.checkOutDate}${canDrag ? " · Drag to move room/dates" : ""}`}
                          className={`pointer-events-auto mx-0.5 h-11 rounded border ${src.stripeClass} px-2 text-left flex flex-col justify-center overflow-hidden shadow-sm hover:opacity-95 ${
                            canDrag ? "cursor-grab active:cursor-grabbing" : ""
                          } ${isDraggingThis ? "opacity-50 ring-2 ring-light-primary" : ""} ${barColor(
                            stay.bookingStatus
                          )}`}
                        >
                          <div className="flex items-center justify-between gap-1 min-w-0">
                            <span className="font-label text-[12px] leading-tight truncate inline-flex items-center gap-0.5">
                              {canDrag && (
                                <span className="opacity-70 text-[10px] select-none" aria-hidden="true">
                                  ⋮⋮
                                </span>
                              )}
                              <span className="truncate">{stay.guestName}</span>
                            </span>
                            <span
                              className={`shrink-0 rounded border px-1 py-0 text-[9px] font-bold leading-tight ${src.badgeClass}`}
                            >
                              {src.label}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] opacity-90 truncate">
                            {stay.id} · {stay.bookingStatus}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal: Smart Quick Book with Live Dynamic Pricing */}
      <Modal
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title={`New Reservation · ${bkRoom}`}
        subtitle="Backed by btree_gist double-booking lock & live dynamic Decimal pricing"
      >
        <form onSubmit={handleCreateBooking} className="space-y-3">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Room</span>
            <RoomPicker
              required
              value={bkRoom}
              onChange={(num) => setBkRoom(num)}
              rooms={chart?.rooms ?? []}
              unavailableRoomNumbers={
                bkQuote
                  ? new Set(
                      (chart?.rooms ?? [])
                        .filter((r) => !(bkQuote.availableRooms || []).some((a: { number: string }) => a.number === r.number))
                        .map((r) => r.number)
                    )
                  : undefined
              }
              filterRoom={(r) => !isRestrictingRoomStatus(r.operationalStatus || r.occupancy)}
              showAvailableToggle
              placeholder="Search room # or type..."
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setBookModalOpen(false);
                  setEditingBlock(null);
                  setBlockInitRoom(bkRoom);
                  setBlockInitStart(bkCheckIn);
                  setBlockInitEnd(bkCheckOut);
                  setBlockModalOpen(true);
                }}
                className="text-xs font-label text-slate-700 hover:text-light-primary underline"
              >
                Or block {bkRoom || "this room"} for Maintenance / Owner Use instead →
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Check-In</span>
              <input
                type="date"
                required
                value={bkCheckIn}
                onChange={(e) => setBkCheckIn(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Check-Out</span>
              <input
                type="date"
                required
                value={bkCheckOut}
                onChange={(e) => setBkCheckOut(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Guest Full Name</span>
              <GuestPicker
                required
                value={bkGuest}
                onChange={(name, guest) => {
                  setBkGuest(name);
                  if (guest) {
                    if (guest.email) setBkEmail(guest.email);
                    if (guest.phone) setBkPhone(guest.phone);
                    if (guest.tier === "Corporate") setBkChannel("Corporate");
                  }
                }}
                placeholder="Search guest profile or type name..."
              />
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Email</span>
              <input
                type="email"
                placeholder="guest@email.com"
                value={bkEmail}
                onChange={(e) => setBkEmail(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Phone</span>
              <input
                placeholder="+94 77 000 0000"
                value={bkPhone}
                onChange={(e) => setBkPhone(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Channel</span>
              <select
                value={bkChannel}
                onChange={(e) => setBkChannel(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="Direct">Direct</option>
                <option value="Walk-In">Walk-In</option>
                <option value="Phone">Phone</option>
                <option value="Website">Website</option>
                <option value="Booking.com">Booking.com</option>
                <option value="Airbnb">Airbnb</option>
                <option value="Corporate">Corporate</option>
                <option value="Expedia">Expedia</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Promo Code</span>
              <input
                placeholder="Optional"
                value={bkPromo}
                onChange={(e) => setBkPromo(e.target.value.toUpperCase())}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Initial Booking Status</span>
            <select
              value={bkBookingStatus}
              onChange={(e) => setBkBookingStatus(e.target.value as "Confirmed" | "Pending" | "Awaiting payment")}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              <option value="Confirmed">Confirmed</option>
              <option value="Awaiting payment">Awaiting payment</option>
              <option value="Pending">Pending</option>
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Adults</span>
              <input
                type="number"
                min="1"
                max="20"
                value={bkAdults}
                onChange={(e) => setBkAdults(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Children</span>
              <input
                type="number"
                min="0"
                max="20"
                value={bkChildren}
                onChange={(e) => setBkChildren(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Package (Optional)</span>
              <select
                value={bkPackageCode}
                onChange={(e) => setBkPackageCode(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="">Room Only (Base Rate)</option>
                {(bkQuote?.packages || []).map((pkg) => (
                  <option key={pkg.code} value={pkg.code}>
                    {pkg.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">
              Booking Reason / Purpose <span className="text-light-error">*</span>
            </span>
            <input
              required
              minLength={2}
              value={bkReason}
              onChange={(e) => setBkReason(e.target.value)}
              placeholder="e.g. Guest phone inquiry, Walk-in, Repeat VIP..."
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {["Phone inquiry", "Walk-in guest", "Website reservation", "Repeat VIP guest", "Corporate group"].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setBkReason(chip)}
                  className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2 py-0.5 text-[11px] hover:border-light-primary"
                >
                  {chip}
                </button>
              ))}
            </div>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Special Requests</span>
            <input
              placeholder="Late arrival, airport pickup, extra crib..."
              value={bkSpecial}
              onChange={(e) => setBkSpecial(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          {matchedQuote && (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 text-body-sm space-y-1">
              <div className="flex justify-between">
                <span>Room Subtotal ({bkQuote?.nights} nights)</span>
                <span className="font-mono">
                  {currency} {matchedQuote.roomSubtotal.toFixed(2)}
                </span>
              </div>
              {(matchedQuote.occupancySurchargeTotal ?? 0) > 0 && (
                <div className="flex justify-between text-light-on-surface-variant">
                  <span>Includes Extra Person Occupancy</span>
                  <span className="font-mono">
                    +{currency} {matchedQuote.occupancySurchargeTotal!.toFixed(2)}
                  </span>
                </div>
              )}
              {(matchedQuote.packageTotal ?? 0) > 0 && (
                <div className="flex justify-between text-light-on-surface-variant">
                  <span>Includes Package ({matchedQuote.packageApplied})</span>
                  <span className="font-mono">
                    +{currency} {matchedQuote.packageTotal!.toFixed(2)}
                  </span>
                </div>
              )}
              {matchedQuote.discountAmount > 0 && (
                <div className="flex justify-between text-success">
                  <span>Promo ({matchedQuote.promoApplied})</span>
                  <span className="font-mono">
                    -{currency} {matchedQuote.discountAmount.toFixed(2)}
                  </span>
                </div>
              )}
              {matchedQuote.serviceChargeAmount > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge</span>
                  <span className="font-mono">
                    {currency} {matchedQuote.serviceChargeAmount.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Tax ({matchedQuote.taxMode})</span>
                <span className="font-mono">
                  {currency} {matchedQuote.taxAmount.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between font-label text-label-md pt-1 border-t border-light-outline-variant">
                <span>Total Quote</span>
                <span className="font-mono">
                  {currency} {matchedQuote.totalAmount.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBookModalOpen(false)}
              className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={bkSubmitting || bkReason.trim().length < 2}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-60"
            >
              {bkSubmitting ? "Booking..." : "Confirm Reservation"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Stay Actions & Atomic Room Move */}
      {selectedStay && (
        <Modal
          open={!!selectedStay}
          onClose={() => setSelectedStay(null)}
          title={`${selectedStay.guestName} · ${selectedStay.id}`}
          subtitle={`${selectedStay.roomNumber} (${selectedStay.roomType}) · ${selectedStay.checkInDate} → ${selectedStay.checkOutDate}`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded bg-light-surface-container-low p-3 text-body-sm">
              <div>
                <div className="text-light-on-surface-variant text-[11px]">Status</div>
                <div className="font-label">{selectedStay.bookingStatus}</div>
              </div>
              <div>
                <div className="text-light-on-surface-variant text-[11px]">Source</div>
                <div className="mt-0.5">
                  {(() => {
                    const src = getSourceMeta(selectedStay.channel);
                    return (
                      <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-label ${src.badgeClass}`}>
                        <span className={`w-2 h-2 rounded-full ${src.dotClass}`} />
                        {src.label}
                      </span>
                    );
                  })()}
                </div>
              </div>
              <div>
                <div className="text-light-on-surface-variant text-[11px]">Total</div>
                <div className="font-mono">
                  {currency} {selectedStay.totalAmount.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-light-on-surface-variant text-[11px]">Guest ID</div>
                <div className="font-label">
                  {selectedStay.hasGuestId ? "Captured" : "Pending Check-In"}
                </div>
              </div>
            </div>

            {selectedStay.bookingStatus !== "Checked Out" && (
              <div className="flex items-center gap-2 border-b border-light-outline-variant pb-2">
                <button
                  type="button"
                  onClick={() => setStayModalTab("actions")}
                  className={`rounded-md px-3 py-1.5 text-xs font-label border ${
                    stayModalTab === "actions"
                      ? "bg-light-primary text-light-on-primary border-light-primary"
                      : "border-light-outline-variant text-light-on-surface-variant"
                  }`}
                >
                  Move / Cancel / No-Show
                </button>
                <button
                  type="button"
                  onClick={() => setStayModalTab("edit")}
                  className={`rounded-md px-3 py-1.5 text-xs font-label border ${
                    stayModalTab === "edit"
                      ? "bg-light-primary text-light-on-primary border-light-primary"
                      : "border-light-outline-variant text-light-on-surface-variant"
                  }`}
                >
                  Edit Reservation Details
                </button>
              </div>
            )}

            {stayModalTab === "edit" && selectedStay.bookingStatus !== "Checked Out" ? (
              <form onSubmit={handleSaveEditStay} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-label">Guest Name</span>
                    <input
                      required
                      minLength={2}
                      value={editGuestName}
                      onChange={(e) => setEditGuestName(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-1.5 text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-label">Channel / Source</span>
                    <select
                      value={editChannel}
                      onChange={(e) => setEditChannel(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-1.5 text-body-sm"
                    >
                      <option value="Direct">Direct</option>
                      <option value="Walk-In">Walk-In</option>
                      <option value="Phone">Phone</option>
                      <option value="Website">Website</option>
                      <option value="Direct Web">Direct Web</option>
                      <option value="Booking.com">Booking.com</option>
                      <option value="Airbnb">Airbnb</option>
                      <option value="Corporate">Corporate</option>
                      <option value="Expedia">Expedia</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-label">Email</span>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-1.5 text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-label">Phone</span>
                    <input
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-1.5 text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-label">Check-In Date</span>
                    <input
                      type="date"
                      required
                      disabled={selectedStay.bookingStatus === "Checked In"}
                      value={editCheckIn}
                      onChange={(e) => setEditCheckIn(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-1.5 font-mono text-body-sm disabled:opacity-60"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-label">Check-Out Date</span>
                    <input
                      type="date"
                      required
                      value={editCheckOut}
                      onChange={(e) => setEditCheckOut(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-1.5 font-mono text-body-sm"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-label">Assigned Room / Unit</span>
                    <RoomPicker
                      required
                      value={editRoom}
                      onChange={(num) => setEditRoom(num)}
                      rooms={chart?.rooms ?? []}
                      filterRoom={(r) => !isRestrictingRoomStatus(r.operationalStatus || r.occupancy)}
                      placeholder="Room or Bed..."
                    />
                  </div>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-label">Rate Handling</span>
                    <select
                      value={editRateStrategy}
                      onChange={(e) => setEditRateStrategy(e.target.value as "keep_original" | "use_target_rate")}
                      className="rounded border border-light-outline-variant px-3 py-1.5 text-body-sm"
                    >
                      <option value="keep_original">Keep original nightly rate</option>
                      <option value="use_target_rate">Reprice to target room rate</option>
                    </select>
                  </label>
                </div>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-label">Special Requests</span>
                  <input
                    value={editSpecial}
                    onChange={(e) => setEditSpecial(e.target.value)}
                    placeholder="Airport pickup, extra bed..."
                    className="rounded border border-light-outline-variant px-3 py-1.5 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-label">
                    Mandatory Reason for Edit <span className="text-light-error">*</span>
                  </span>
                  <input
                    required
                    minLength={2}
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="e.g. Guest extended stay / corrected contact info..."
                    className="rounded border border-light-outline-variant px-3 py-1.5 text-body-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={actionBusy || editReason.trim().length < 2}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm disabled:opacity-50"
                >
                  {actionBusy ? "Saving Changes..." : "Save Edited Reservation"}
                </button>
              </form>
            ) : (
              <>
                {selectedStay.bookingStatus !== "Checked Out" && (
                  <form onSubmit={handleMoveRoom} className="space-y-2 border-t border-light-outline-variant pt-3">
                    <div className="font-label text-label-md">Atomic Room Move (or drag bar on chart)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <RoomPicker
                        required
                        value={moveRoomTarget}
                        onChange={(num) => setMoveRoomTarget(num)}
                        rooms={chart?.rooms ?? []}
                        filterRoom={(r) =>
                          r.number !== selectedStay.roomNumber &&
                          !isRestrictingRoomStatus(r.operationalStatus || r.occupancy)
                        }
                        showAvailableToggle
                        placeholder="Search new room..."
                      />
                      <input
                        required
                        minLength={2}
                        value={moveReason}
                        onChange={(e) => setMoveReason(e.target.value)}
                        placeholder="Mandatory reason for move *"
                        className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={actionBusy || !moveRoomTarget || moveReason.trim().length < 2}
                      className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm disabled:opacity-50"
                    >
                      Move Guest to {moveRoomTarget || "New Room"}
                    </button>
                  </form>
                )}

                {selectedStay.bookingStatus === "Confirmed" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-light-outline-variant pt-3">
                    <div className="space-y-2">
                      <div className="font-label text-label-md text-light-error">Cancel Reservation</div>
                      {cancelQuote && (
                        <div className="rounded border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1.5 text-[11px] space-y-1">
                          <div className="flex justify-between font-medium">
                            <span>{cancelQuote.policyName}</span>
                            <span className="font-mono">{cancelQuote.daysBeforeArrival}d out</span>
                          </div>
                          <div className="text-light-on-surface-variant">{cancelQuote.matchedRuleLabel}</div>
                          <div className="flex justify-between font-mono pt-0.5">
                            <span className="text-red-700">Fee: {currency} {cancelQuote.penaltyFee.toFixed(2)}</span>
                            <span className="text-emerald-700">Refund: {currency} {cancelQuote.refundAmount.toFixed(2)}</span>
                          </div>
                          <label className="flex items-center gap-1.5 pt-0.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cancelWaiveFee}
                              onChange={(e) => setCancelWaiveFee(e.target.checked)}
                            />
                            <span>Waive cancellation fee</span>
                          </label>
                        </div>
                      )}
                      <input
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Mandatory cancellation reason *..."
                        className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                      />
                      <button
                        type="button"
                        disabled={actionBusy || cancelReason.trim().length < 2}
                        onClick={handleCancelStay}
                        className="w-full rounded bg-light-error text-light-on-error px-3.5 py-2 font-label text-label-sm disabled:opacity-50"
                      >
                        Cancel Stay
                      </button>
                    </div>
                    <div className="space-y-2">
                      <div className="font-label text-label-md text-amber-800">Mark No-Show</div>
                      <div className="flex gap-2">
                        <input
                          value={noShowReason}
                          onChange={(e) => setNoShowReason(e.target.value)}
                          placeholder="Mandatory no-show reason *..."
                          className="flex-1 rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={noShowFee}
                          onChange={(e) => setNoShowFee(e.target.value)}
                          title={`Optional No-Show Fee (${currency})`}
                          placeholder="Fee"
                          className="w-20 rounded border border-light-outline-variant px-2 py-2 font-mono text-body-sm"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={actionBusy || noShowReason.trim().length < 2}
                        onClick={handleMarkNoShow}
                        className="w-full rounded bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 font-label text-label-sm disabled:opacity-50"
                      >
                        Mark No-Show
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex justify-between pt-2 border-t border-light-outline-variant">
              <Link
                href="/front-desk"
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Go to Front Desk Check-In →
              </Link>
              <button
                type="button"
                onClick={() => setSelectedStay(null)}
                className="rounded border border-light-outline-variant px-4 py-1.5 font-label text-label-sm"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      <RoomBlockModal
        open={blockModalOpen}
        onClose={() => {
          setBlockModalOpen(false);
          setEditingBlock(null);
        }}
        onSaved={loadChart}
        propertyId={propUuid}
        rooms={chart?.rooms ?? []}
        initialRoomNumber={blockInitRoom}
        initialStartDate={blockInitStart}
        initialEndDate={blockInitEnd}
        editingBlock={editingBlock}
        canOwnerBlock={canOwnerBlock}
      />

      {/* Modal: Drag & Drop Move Confirmation with Mandatory Audit Reason */}
      {dndPending && (
        <Modal
          open={!!dndPending}
          onClose={() => setDndPending(null)}
          title={`Confirm Move · ${dndPending.stay.guestName} (${dndPending.stay.id})`}
          subtitle={`From ${dndPending.stay.roomNumber} (${dndPending.stay.checkInDate} → ${dndPending.stay.checkOutDate})`}
        >
          <form onSubmit={handleConfirmDndMove} className="space-y-3">
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 text-body-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant">Target Unit</span>
                <span className="font-mono font-semibold">
                  {dndPending.targetRoom.unitName || dndPending.targetRoom.number} ({dndPending.targetRoom.type})
                </span>
              </div>
              {dndPending.stay.bookingStatus !== "Checked In" && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDndPending({ ...dndPending, shiftDates: false })}
                    className={`rounded px-2.5 py-1 text-xs font-label border ${
                      !dndPending.shiftDates
                        ? "bg-light-primary text-light-on-primary border-light-primary"
                        : "border-light-outline-variant bg-white"
                    }`}
                  >
                    Keep Original Dates ({dndPending.stay.checkInDate} → {dndPending.stay.checkOutDate})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDndPending({ ...dndPending, shiftDates: true })}
                    className={`rounded px-2.5 py-1 text-xs font-label border ${
                      dndPending.shiftDates
                        ? "bg-light-primary text-light-on-primary border-light-primary"
                        : "border-light-outline-variant bg-white"
                    }`}
                  >
                    Shift to {dndPending.droppedDate} → {addDaysIso(dndPending.droppedDate, dndPending.stay.nights)}
                  </button>
                </div>
              )}
              <div className="flex justify-between pt-1 border-t border-light-outline-variant">
                <span className="text-light-on-surface-variant">New Stay Window</span>
                <span className="font-mono font-semibold">
                  {dndPending.shiftDates ? dndPending.droppedDate : dndPending.stay.checkInDate} →{" "}
                  {dndPending.shiftDates
                    ? addDaysIso(dndPending.droppedDate, dndPending.stay.nights)
                    : dndPending.stay.checkOutDate}
                </span>
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Rate Handling</span>
              <select
                value={dndRateStrategy}
                onChange={(e) => setDndRateStrategy(e.target.value as "keep_original" | "use_target_rate")}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="keep_original">Keep original nightly rate ({currency} {dndPending.stay.nightlyRate})</option>
                <option value="use_target_rate">Apply target room rate ({currency} {dndPending.targetRoom.baseRate})</option>
              </select>
            </label>

            {dndPending.stay.bookingStatus === "Checked In" &&
              dndPending.targetRoom.number !== dndPending.stay.roomNumber &&
              !["Inspected", "Clean"].includes(dndPending.targetRoom.housekeeping) && (
                <label className="flex items-center gap-2 rounded bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-900">
                  <input
                    type="checkbox"
                    checked={dndOverrideDirty}
                    onChange={(e) => setDndOverrideDirty(e.target.checked)}
                  />
                  Target room is currently <strong>{dndPending.targetRoom.housekeeping}</strong> — override housekeeping gate
                </label>
              )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">
                Mandatory Move Reason <span className="text-light-error">*</span>
              </span>
              <input
                required
                minLength={2}
                value={dndReason}
                onChange={(e) => setDndReason(e.target.value)}
                placeholder="e.g. Guest upgrade request, maintenance relocation, date change..."
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                {["Guest room preference", "Complimentary upgrade", "Date reschedule per guest", "Maintenance relocation"].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setDndReason(chip)}
                    className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2 py-0.5 text-[11px] hover:border-light-primary"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDndPending(null)}
                className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={dndBusy || dndReason.trim().length < 2}
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm disabled:opacity-50"
              >
                {dndBusy ? "Moving..." : "Confirm Audited Move"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
