"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { type Reservation } from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { BillingMasterWorkspace } from "@/components/BillingMasterWorkspace";
import { CompanionGuestsPanel } from "@/components/CompanionGuestsPanel";
import { GroupDayUsePanel } from "@/components/GroupDayUsePanel";
import { GuestPicker } from "@/components/GuestPicker";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { RoomPicker } from "@/components/RoomPicker";
import { RoomChangeModal, StayExtensionModal, StayQrPassModal } from "@/components/StayLifecycleModals";
import { apiFetch } from "@/lib/api";
import { escapeCsvCell } from "@/lib/html";
import { broadcastRoomStatusChanged } from "@/lib/roomStatus";
import { buildBookingConfirmationMessage, openWhatsAppLink } from "@/lib/whatsapp";

function paymentBadge(status: Reservation["paymentStatus"]) {
  switch (status) {
    case "Paid":
      return "bg-success-container text-on-success-container";
    case "Master Billed":
      return "bg-emerald-50 text-emerald-800 border border-emerald-200";
    case "Partial":
    case "Deposit":
    case "Pending":
      return "bg-warning-container text-on-warning-container";
    case "Refunded":
      return "bg-light-error-container text-light-on-error-container";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function bookingBadge(status: Reservation["bookingStatus"]) {
  switch (status) {
    case "Pending":
      return "bg-amber-100 text-amber-900 border border-amber-300";
    case "Awaiting payment":
      return "bg-orange-100 text-orange-900 border border-orange-300";
    case "Confirmed":
      return "bg-blue-100 text-blue-900 border border-blue-300";
    case "Checked In":
      return "bg-violet-100 text-violet-900 border border-violet-300";
    case "Checked Out":
      return "bg-slate-200 text-slate-700 border border-slate-300";
    case "No-Show":
      return "bg-stone-200 text-stone-800 border border-stone-300";
    case "Cancelled":
      return "bg-red-100 text-red-800 border border-red-300";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export default function ReservationsPage() {
  const { globalSearch, selectedProperty } = useAppContext();
  const { activeProperty } = useBackend();
  const currency = selectedProperty.currencyCode || "USD";
  const {
    data: reservations,
    setData: setReservations,
    isLive,
    reload,
  } = useServiceData<Reservation[]>("/reservations", []);
  const { data: liveRoomTypes } = useServiceData<Array<{ id: string; name: string; category?: string }>>("/room-types", []);
  const { data: mealPlans } = useServiceData<Array<{ code: string; name: string; adultSupplement: number }>>("/meal-plans", []);
  const { data: packagesList } = useServiceData<Array<{ code: string; name: string; pricingMode: string; adultPrice: number }>>("/packages", []);
  const { data: corporateAccounts } = useServiceData<Array<{ contractCode: string; companyName: string; discountPct: number }>>("/corporate-accounts", []);

  const [activeTab, setActiveTab] = useState<"primary" | "group">("primary");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [selectedId, setSelectedId] = useState<string>("");
  const [localSearch, setLocalSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [channelFilter, setChannelFilter] = useState("All Channels");
  const [paymentFilter, setPaymentFilter] = useState("All Payments");
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [modifyModalOpen, setModifyModalOpen] = useState(false);
  const [resFolioOpen, setResFolioOpen] = useState(false);
  const [roomChangeOpen, setRoomChangeOpen] = useState(false);
  const [qrPassOpen, setQrPassOpen] = useState(false);
  const [revertModalOpen, setRevertModalOpen] = useState(false);
  const [revertReason, setRevertReason] = useState("Accidental check-in");
  const [revertBusy, setRevertBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [createBusy, setCreateBusy] = useState(false);

  const [guestName, setGuestName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [roomType, setRoomType] = useState("Standard Queen");
  const [checkInDate, setCheckInDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [nights, setNights] = useState(2);
  const [channel, setChannel] = useState<Reservation["channel"]>("Direct");
  const [adultsCount, setAdultsCount] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);
  const [mealPlanCode, setMealPlanCode] = useState("RO");
  const [packageCode, setPackageCode] = useState("");
  const [corporateCode, setCorporateCode] = useState("");
  const [newBookingStatus, setNewBookingStatus] = useState<"Confirmed" | "Pending" | "Awaiting payment">("Confirmed");
  const [createReason, setCreateReason] = useState("");
  const [newUnavailableRooms, setNewUnavailableRooms] = useState<Set<string>>(new Set());

  // B2 Modals: Edit, Cancel, No-Show (all enforcing mandatory audit reason)
  const [editModalOpen, setEditModalOpen] = useState(false);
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
  const [editBusy, setEditBusy] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelWaiveFee, setCancelWaiveFee] = useState(false);
  const [cancelQuote, setCancelQuote] = useState<{
    policyName: string;
    matchedRuleLabel: string;
    daysBeforeArrival: number;
    totalAmount: number;
    paidAmount: number;
    penaltyFee: number;
    refundAmount: number;
    additionalChargeDue: number;
    explanation: string;
  } | null>(null);
  const [cancelQuoteLoading, setCancelQuoteLoading] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);

  const [noShowModalOpen, setNoShowModalOpen] = useState(false);
  const [noShowReason, setNoShowReason] = useState("");
  const [noShowFee, setNoShowFee] = useState("0");
  const [noShowBusy, setNoShowBusy] = useState(false);

  // Fetch date-range unavailable rooms whenever New Reservation modal is open
  useEffect(() => {
    if (!newModalOpen) return;
    let cancelled = false;
    const ciDate = checkInDate || new Date().toISOString().slice(0, 10);
    const coDate = new Date(new Date(ciDate).getTime() + Math.max(1, nights) * 86400_000)
      .toISOString()
      .slice(0, 10);
    const pq = selectedProperty.uuid ? `&property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    apiFetch<{ unavailableRoomNumbers?: string[] }>(
      `/availability/quote?check_in=${encodeURIComponent(ciDate)}&check_out=${encodeURIComponent(coDate)}${pq}`
    )
      .then((res) => {
        if (!cancelled) setNewUnavailableRooms(new Set(res.unavailableRoomNumbers || []));
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      cancelled = true;
    };
  }, [newModalOpen, checkInDate, nights, selectedProperty.uuid]);

  // Auto-open and pre-fill New Reservation modal when navigated from Guest Directory ("New Reservation for Guest")
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const shouldOpen = params.get("new") === "1" || Boolean(params.get("guestName"));
    if (!shouldOpen) return;

    const qName = params.get("guestName") || "";
    const qEmail = params.get("email") || "";
    const qPhone = params.get("phone") || "";
    const qChannel = params.get("channel") as Reservation["channel"] | null;

    if (qName) setGuestName(qName);
    if (qEmail) setEmail(qEmail);
    if (qPhone) setPhone(qPhone);
    if (
      qChannel &&
      ["Direct", "Walk-In", "Phone", "Website", "Direct Web", "Booking.com", "Airbnb", "Corporate", "Expedia"].includes(
        qChannel
      )
    ) {
      setChannel(qChannel);
    }
    setNewModalOpen(true);
    window.history.replaceState({}, "", "/reservations");
  }, []);

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return reservations.filter((r) => {
      if (q) {
        const hit =
          r.id.toLowerCase().includes(q) ||
          r.guestName.toLowerCase().includes(q) ||
          r.roomNumber.toLowerCase().includes(q) ||
          r.roomType.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (statusFilter !== "All Statuses" && r.bookingStatus !== statusFilter) return false;
      if (channelFilter !== "All Channels") {
        if (channelFilter === "Website") {
          if (r.channel !== "Website" && r.channel !== "Direct Web") return false;
        } else if (r.channel !== channelFilter) {
          return false;
        }
      }
      if (paymentFilter !== "All Payments") {
        const mapped = paymentFilter === "Deposit Paid" ? "Deposit" : paymentFilter;
        if (r.paymentStatus !== mapped) return false;
      }
      return true;
    });
  }, [reservations, localSearch, globalSearch, statusFilter, channelFilter, paymentFilter]);

  const selected =
    reservations.find((r) => r.id === selectedId) ?? filtered[0] ?? reservations[0] ?? null;

  useEffect(() => {
    if (!cancelModalOpen || !selected || !isLive) {
      setCancelQuote(null);
      return;
    }
    let cancelled = false;
    setCancelQuoteLoading(true);
    apiFetch<{
      policyName: string;
      matchedRuleLabel: string;
      daysBeforeArrival: number;
      totalAmount: number;
      paidAmount: number;
      penaltyFee: number;
      refundAmount: number;
      additionalChargeDue: number;
      explanation: string;
    }>(
      `/reservations/${encodeURIComponent(selected.id)}/cancellation-quote?waive_fee=${cancelWaiveFee ? "true" : "false"}`
    )
      .then((q) => {
        if (!cancelled) setCancelQuote(q);
      })
      .catch(() => {
        if (!cancelled) setCancelQuote(null);
      })
      .finally(() => {
        if (!cancelled) setCancelQuoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cancelModalOpen, selected, cancelWaiveFee, isLive]);

  useEffect(() => {
    setPage(1);
  }, [localSearch, globalSearch, statusFilter, channelFilter, paymentFilter]);

  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const handleExportCsv = () => {
    const header = ["ID", "Guest", "Room", "Type", "Dates", "Channel", "Payment", "Booking"];
    const rows = filtered.map((r) => [
      r.id,
      r.guestName,
      r.roomNumber,
      r.roomType,
      r.datesShort,
      r.channel,
      r.paymentStatus,
      r.bookingStatus,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vorvik-reservations.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || createReason.trim().length < 2) {
      setActionError("Guest name and a booking reason (min 2 characters) are required.");
      return;
    }
    setActionError("");
    setCreateBusy(true);
    try {
      if (isLive) {
        const created = await apiFetch<Reservation>("/reservations", {
          method: "POST",
          idempotent: true,
          body: JSON.stringify({
            guestName: guestName.trim(),
            email: email.trim() || "guest@example.com",
            phone: phone.trim(),
            roomNumber,
            roomType: roomType || liveRoomTypes[0]?.name || "Standard Queen",
            checkInDate,
            nights,
            adults: Math.max(1, adultsCount),
            children: Math.max(0, childrenCount),
            guestsLabel: `${Math.max(1, adultsCount)} Adult${adultsCount > 1 ? "s" : ""}${childrenCount > 0 ? `, ${childrenCount} Child${childrenCount > 1 ? "ren" : ""}` : ""}`,
            channel,
            mealPlanCode: mealPlanCode || "RO",
            packageCode: packageCode || null,
            corporateCode: corporateCode || null,
            bookingStatus: newBookingStatus,
            reason: createReason.trim(),
          }),
        });
        await reload();
        broadcastRoomStatusChanged({ roomNumber, propertyId: activeProperty?.uuid });
        setSelectedId(created.id);
        setActionNotice(`Reservation ${created.id} created for ${guestName.trim()} (${createReason.trim()}).`);
        setTimeout(() => setActionNotice(""), 4000);
      } else {
        const nextNum = 8850 + reservations.length;
        const newRes: Reservation = {
          id: `VRV-${nextNum}`,
          guestName: guestName.trim(),
          guestsLabel: "2 Adults",
          email: email.trim() || "guest@example.com",
          phone: phone.trim(),
          roomNumber,
          roomType: roomType || "Standard Queen",
          datesShort: checkInDate,
          datesFull: `${checkInDate} (${nights} nights)`,
          nights,
          nightlyRate: 260,
          taxAmount: nights * 20,
          paidAmount: 0,
          channel,
          paymentStatus: "Pending",
          bookingStatus: newBookingStatus,
          overviewStatus: newBookingStatus,
        };
        setReservations([newRes, ...reservations]);
        setSelectedId(newRes.id);
      }
      setGuestName("");
      setEmail("");
      setPhone("");
      setRoomNumber("");
      setMealPlanCode("RO");
      setCorporateCode("");
      setCreateReason("");
      setNewModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not create reservation.");
    } finally {
      setCreateBusy(false);
    }
  };

  const openEditModal = () => {
    if (!selected) return;
    setEditGuestName(selected.guestName);
    setEditEmail(selected.email || "");
    setEditPhone(selected.phone || "");
    setEditChannel(selected.channel || "Direct");
    setEditRoom(selected.roomNumber);
    setEditCheckIn(selected.checkInDate || new Date().toISOString().slice(0, 10));
    setEditCheckOut(
      selected.checkOutDate ||
        new Date(Date.now() + Math.max(1, selected.nights) * 86400_000).toISOString().slice(0, 10)
    );
    setEditSpecial(selected.specialRequests || "");
    setEditRateStrategy("keep_original");
    setEditReason("");
    setActionError("");
    setEditModalOpen(true);
  };

  const handleEditReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || editReason.trim().length < 2) return;
    setEditBusy(true);
    setActionError("");
    try {
      if (isLive) {
        await apiFetch(`/reservations/${encodeURIComponent(selected.id)}`, {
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
        });
        await reload();
        broadcastRoomStatusChanged({ roomNumber: editRoom, propertyId: activeProperty?.uuid });
      }
      setEditModalOpen(false);
      setActionNotice(`Updated reservation ${selected.id} · Reason: ${editReason.trim()}`);
      setTimeout(() => setActionNotice(""), 5000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not edit reservation.");
    } finally {
      setEditBusy(false);
    }
  };

  const handleCancelReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || cancelReason.trim().length < 2) return;
    setCancelBusy(true);
    setActionError("");
    try {
      if (isLive) {
        const res = await apiFetch<{
          cancellationFee?: number;
          refundAmount?: number;
          policyName?: string;
        }>(`/reservations/${encodeURIComponent(selected.id)}/cancel`, {
          method: "POST",
          body: JSON.stringify({
            reason: cancelReason.trim(),
            applyPolicy: true,
            waiveFee: cancelWaiveFee,
            autoPostBilling: true,
          }),
        });
        await reload();
        broadcastRoomStatusChanged({ propertyId: activeProperty?.uuid });
        const feeText = `Fee: ${currency} ${Number(res.cancellationFee ?? 0).toFixed(2)} · Refund: ${currency} ${Number(res.refundAmount ?? 0).toFixed(2)}`;
        setActionNotice(`Cancelled reservation ${selected.id} · ${feeText} · Reason: ${cancelReason.trim()}`);
      } else {
        setReservations((prev) =>
          prev.map((r) =>
            r.id === selected.id
              ? { ...r, bookingStatus: "Cancelled", overviewStatus: "Cancelled", cancellationReason: cancelReason.trim() }
              : r
          )
        );
        setActionNotice(`Cancelled reservation ${selected.id} · Reason: ${cancelReason.trim()}`);
      }
      setCancelModalOpen(false);
      setTimeout(() => setActionNotice(""), 6000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not cancel reservation.");
    } finally {
      setCancelBusy(false);
    }
  };

  const handleNoShowReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || noShowReason.trim().length < 2) return;
    setNoShowBusy(true);
    setActionError("");
    try {
      const fee = Math.max(0, Number(noShowFee) || 0);
      if (isLive) {
        await apiFetch(`/reservations/${encodeURIComponent(selected.id)}/no-show`, {
          method: "POST",
          body: JSON.stringify({ reason: noShowReason.trim(), noShowFee: fee }),
        });
        await reload();
        broadcastRoomStatusChanged({ propertyId: activeProperty?.uuid });
      } else {
        setReservations((prev) =>
          prev.map((r) =>
            r.id === selected.id
              ? { ...r, bookingStatus: "No-Show", overviewStatus: "No-Show", cancellationReason: noShowReason.trim() }
              : r
          )
        );
      }
      setNoShowModalOpen(false);
      setActionNotice(`Marked ${selected.id} as No-Show · Reason: ${noShowReason.trim()}`);
      setTimeout(() => setActionNotice(""), 5000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not mark reservation as No-Show.");
    } finally {
      setNoShowBusy(false);
    }
  };

  const handleRevertToConfirmed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || revertReason.trim().length < 4) return;
    setRevertBusy(true);
    try {
      if (isLive) {
        await apiFetch(`/reservations/${encodeURIComponent(selected.id)}/reinstate`, {
          method: "POST",
          body: JSON.stringify({ reason: revertReason.trim() }),
        });
        await reload();
        broadcastRoomStatusChanged({ roomNumber: selected.roomNumber, propertyId: activeProperty?.uuid });
      } else {
        setReservations((prev) =>
          prev.map((r) =>
            r.id === selected.id ? { ...r, bookingStatus: "Confirmed", overviewStatus: "Confirmed" } : r
          )
        );
      }
      setRevertModalOpen(false);
      setActionNotice(`Reverted ${selected.id} back to Confirmed (audited).`);
      setTimeout(() => setActionNotice(""), 4000);
    } finally {
      setRevertBusy(false);
    }
  };

  const roomCharges = selected ? selected.nights * selected.nightlyRate : 0;
  const balanceDue = selected
    ? Math.max(0, roomCharges + selected.taxAmount - selected.paidAmount)
    : 0;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Reservations</h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {reservations.length} active bookings across all channels
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant px-gutter-md py-2 font-label text-label-md hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>New Reservation</span>
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {actionNotice}
        </div>
      )}
      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
          {actionError}
        </div>
      )}

      {/* Reservation Type Tabs: Primary vs Group & Day-Use */}
      <div className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("primary")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-label text-label-md border transition-colors ${
            activeTab === "primary"
              ? "bg-light-primary text-light-on-primary border-light-primary"
              : "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low"
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            calendar_month
          </span>
          <span>Primary Reservations ({reservations.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("group")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-label text-label-md border transition-colors ${
            activeTab === "group"
              ? "bg-light-primary text-light-on-primary border-light-primary"
              : "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low"
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            groups
          </span>
          <span>Group &amp; Day-Use Bookings</span>
        </button>
      </div>

      {activeTab === "group" ? (
        <GroupDayUsePanel embedded onChanged={reload} />
      ) : (
        <>
      {/* Filter Bar */}
      <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm flex-1">
          <label className="relative flex items-center w-full sm:w-64">
            <span
              className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter by ID, guest, or room..."
              className="w-full rounded bg-light-surface-container-low border border-light-outline-variant pl-9 pr-3 py-1.5 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </label>
          <select
            aria-label="Booking status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-label-sm text-light-on-surface"
          >
            <option>All Statuses</option>
            <option>Pending</option>
            <option>Awaiting payment</option>
            <option>Confirmed</option>
            <option>Checked In</option>
            <option>Checked Out</option>
            <option>No-Show</option>
            <option>Cancelled</option>
          </select>
          <select
            aria-label="Channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-label-sm text-light-on-surface"
          >
            <option>All Channels</option>
            <option>Walk-In</option>
            <option>Phone</option>
            <option value="Website">Website (Direct Web)</option>
            <option>Direct</option>
            <option>Booking.com</option>
            <option>Airbnb</option>
            <option>Expedia</option>
            <option>Corporate</option>
          </select>
          <select
            aria-label="Payment status"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-label-sm text-light-on-surface"
          >
            <option>All Payments</option>
            <option>Paid</option>
            <option>Deposit Paid</option>
            <option>Pending</option>
          </select>
        </div>
        <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
          Showing {filtered.length} of {reservations.length}
        </span>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
        <div className="xl:col-span-8 w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  ID
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Guest
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Room
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Dates
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Channel
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Payment
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Booking
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {paginated.map((res) => {
                const isSelected = res.id === selected?.id;
                return (
                  <tr
                    key={res.id}
                    onClick={() => setSelectedId(res.id)}
                    className={`cursor-pointer transition-colors duration-state-change ${
                      isSelected ? "bg-light-primary-container/40" : "hover:bg-light-surface-container-low/60"
                    }`}
                  >
                    <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                      <div>{res.id}</div>
                      {res.groupCode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveTab("group");
                          }}
                          className="mt-0.5 inline-flex items-center rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800 hover:bg-emerald-200"
                        >
                          {res.groupCode}
                        </button>
                      )}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                      {res.guestName}
                      <br />
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {res.guestsLabel}
                      </span>
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface tabular-nums">
                      {res.roomNumber}
                      <br />
                      <span className="text-light-on-surface-variant">{res.roomType}</span>
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {res.datesShort}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant">
                      {res.channel}
                    </td>
                    <td className="px-gutter-md py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-label text-label-sm ${paymentBadge(
                          res.paymentStatus
                        )}`}
                      >
                        {res.paymentStatus}
                      </span>
                    </td>
                    <td className="px-gutter-md py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-label text-label-sm ${bookingBadge(
                          res.bookingStatus
                        )}`}
                      >
                        {res.bookingStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-gutter-md py-8 text-center font-body text-body-md text-light-on-surface-variant">
                    No reservations match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <Pagination
            totalItems={filtered.length}
            currentPage={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="reservations"
          />
        </div>

        {/* Contextual Reservation Detail Panel */}
        <aside className="xl:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          {!selected ? (
            <div className="py-10 text-center space-y-2">
              <p className="font-headline text-title-md text-light-on-surface">No reservations yet</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Click &ldquo;New Reservation&rdquo; to book your first guest stay.
              </p>
            </div>
          ) : (
            <>
              <header className="flex items-start justify-between border-b border-light-outline-variant pb-gutter-md">
                <div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {selected.id}
                  </span>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    {selected.guestName}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {selected.email} · {selected.phone}
                  </p>
                </div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-label-sm ${bookingBadge(
                    selected.bookingStatus
                  )}`}
                >
                  {selected.bookingStatus}
                </span>
              </header>

              <div className="grid grid-cols-2 gap-gutter-sm text-left">
                <div className="rounded bg-light-surface-container-low p-gutter-sm">
                  <span className="font-label text-label-sm text-light-on-surface-variant">Room</span>
                  <p className="font-title text-title-md text-light-on-surface tabular-nums">
                    {selected.roomNumber}
                  </p>
                </div>
                <div className="rounded bg-light-surface-container-low p-gutter-sm">
                  <span className="font-label text-label-sm text-light-on-surface-variant">Stay</span>
                  <p className="font-title text-title-md text-light-on-surface tabular-nums">
                    {selected.nights} {selected.nights === 1 ? "Night" : "Nights"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs border-t border-light-outline-variant pt-gutter-md">
                <div className="flex justify-between font-body text-body-sm">
                  <span className="text-light-on-surface-variant">
                    Room Charges ({selected.nights} × {currency} {selected.nightlyRate})
                  </span>
                  <span className="font-mono text-light-on-surface tabular-nums">
                    {currency} {roomCharges.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between font-body text-body-sm">
                  <span className="text-light-on-surface-variant">City Tax &amp; VAT</span>
                  <span className="font-mono text-light-on-surface tabular-nums">
                    {currency} {selected.taxAmount.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between font-label text-label-md pt-gutter-xs border-t border-light-outline-variant">
                  <span>Balance Due</span>
                  <span
                    className={`font-mono tabular-nums ${
                      balanceDue === 0 ? "text-success" : "text-warning"
                    }`}
                  >
                    {currency} {balanceDue.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-sm pt-gutter-sm">
                {(selected.bookingStatus === "Cancelled" || selected.bookingStatus === "No-Show") &&
                  (selected.cancellationReason || selected.cancellationFeeAmount || selected.refundAmount) && (
                    <div className="rounded border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950 space-y-1">
                      {selected.cancellationReason && (
                        <div>
                          <span className="font-semibold">{selected.bookingStatus} Reason:</span>{" "}
                          {selected.cancellationReason}
                        </div>
                      )}
                      {selected.bookingStatus === "Cancelled" &&
                        (selected.cancellationPolicyName ||
                          selected.cancellationFeeAmount !== undefined ||
                          selected.refundAmount !== undefined) && (
                          <div className="flex flex-wrap gap-3 font-mono text-[11px] border-t border-amber-200/80 pt-1">
                            {selected.cancellationPolicyName && <span>Policy: {selected.cancellationPolicyName}</span>}
                            <span>Fee: {currency} {Number(selected.cancellationFeeAmount ?? 0).toFixed(2)}</span>
                            <span>Refund: {currency} {Number(selected.refundAmount ?? 0).toFixed(2)}</span>
                          </div>
                        )}
                    </div>
                  )}
                <button
                  type="button"
                  onClick={openEditModal}
                  disabled={["Cancelled", "Checked Out", "No-Show"].includes(selected.bookingStatus)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface py-2 font-label text-label-md hover:bg-light-surface-container disabled:opacity-40"
                >
                  Edit Reservation Details (with Reason)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    let checkinUrl: string | undefined;
                    try {
                      const res = await apiFetch<{ checkinUrl: string }>(
                        `/reservations/${selected.id}/checkin-link`,
                        { method: "POST" }
                      );
                      checkinUrl = res.checkinUrl;
                    } catch {
                      // optional
                    }
                    const total = selected.nightlyRate * selected.nights + selected.taxAmount;
                    openWhatsAppLink(
                      selected.phone,
                      buildBookingConfirmationMessage({
                        propertyName: selectedProperty.name,
                        guestName: selected.guestName,
                        reservationCode: selected.id,
                        roomType: selected.roomType,
                        roomNumber: selected.roomNumber,
                        checkInDate: selected.datesFull.split("–")[0]?.trim() || selected.datesShort,
                        checkOutDate: selected.datesFull.split("–")[1]?.trim() || selected.datesShort,
                        currencyCode: selectedProperty.currencyCode || "USD",
                        totalAmount: total,
                        checkinUrl,
                        mapUrl: activeProperty?.mapUrl || "",
                      }),
                      selected.guestName
                    );
                  }}
                  className="w-full rounded bg-[#066839] text-white py-2 font-label text-label-md hover:opacity-90"
                >
                  WhatsApp Confirmation &amp; Check-In Link
                </button>
                <Link
                  href={`/billing?res=${encodeURIComponent(selected.id)}`}
                  className="w-full text-center rounded bg-light-primary text-light-on-primary py-2 font-label text-label-md hover:opacity-90"
                >
                  Open Guest Folio &amp; Record Payment
                </Link>
                <button
                  type="button"
                  onClick={() => setResFolioOpen(true)}
                  className="w-full rounded border border-light-primary text-light-primary py-2 font-label text-label-md hover:bg-light-primary-container/20"
                >
                  Inspect Master Folio, Split Bills &amp; Invoices
                </button>
                {selected.bookingStatus !== "Confirmed" && (
                  <button
                    type="button"
                    onClick={() => {
                      setRevertReason(
                        selected.bookingStatus === "Checked In"
                          ? "Accidental check-in"
                          : "Guest re-confirmed stay"
                      );
                      setRevertModalOpen(true);
                    }}
                    className="w-full rounded border border-amber-300 bg-amber-50 text-amber-900 py-2 font-label text-label-md hover:bg-amber-100"
                  >
                    {selected.bookingStatus === "Checked In"
                      ? "Undo Check-In (Revert to Confirmed)"
                      : "Reinstate to Confirmed"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRoomChangeOpen(true)}
                  disabled={["Cancelled", "Checked Out", "No-Show"].includes(selected.bookingStatus)}
                  className="w-full rounded border border-indigo-300 bg-indigo-50 text-indigo-900 py-2 font-label text-label-md hover:bg-indigo-100 disabled:opacity-40"
                >
                  Room Change / Upgrade
                </button>
                <button
                  type="button"
                  onClick={() => setModifyModalOpen(true)}
                  disabled={["Cancelled", "Checked Out", "No-Show"].includes(selected.bookingStatus)}
                  className="w-full rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface py-2 font-label text-label-md hover:bg-light-surface-container-low disabled:opacity-40"
                >
                  Extend / Shorten Stay Dates
                </button>
                <button
                  type="button"
                  onClick={() => setQrPassOpen(true)}
                  disabled={["Cancelled", "No-Show"].includes(selected.bookingStatus)}
                  className="w-full rounded border border-emerald-300 bg-emerald-50 text-emerald-900 py-2 font-label text-label-md hover:bg-emerald-100 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
                  Guest Stay Pass QR (Extensions &amp; Late C/O)
                </button>
                {(selected.bookingStatus === "Pending" ||
                  selected.bookingStatus === "Awaiting payment" ||
                  selected.bookingStatus === "Confirmed") && (
                  <div className="rounded border border-slate-200 bg-slate-50 p-2 space-y-1.5">
                    <span className="text-[11px] font-label text-slate-600">Booking Status Actions</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(selected.bookingStatus === "Pending" || selected.bookingStatus === "Awaiting payment") && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/reservations/${encodeURIComponent(selected.id)}/status`, {
                              method: "POST",
                              body: JSON.stringify({ targetStatus: "Confirmed", reason: "Confirmed by front desk" }),
                            });
                            await reload();
                            setActionNotice(`${selected.id} confirmed.`);
                          }}
                          className="flex-1 rounded bg-blue-600 hover:bg-blue-700 text-white py-1.5 px-2 text-xs font-semibold"
                        >
                          Confirm Booking
                        </button>
                      )}
                      {selected.bookingStatus === "Pending" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/reservations/${encodeURIComponent(selected.id)}/status`, {
                              method: "POST",
                              body: JSON.stringify({ targetStatus: "Awaiting payment", reason: "Payment link sent" }),
                            });
                            await reload();
                            setActionNotice(`${selected.id} moved to Awaiting payment.`);
                          }}
                          className="flex-1 rounded border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-900 py-1.5 px-2 text-xs font-semibold"
                        >
                          Await Payment
                        </button>
                      )}
                      {selected.bookingStatus === "Confirmed" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = window.prompt("Move reservation to Awaiting payment? Reason:", "Deposit pending") || "";
                            if (r.trim().length < 2) return;
                            await apiFetch(`/reservations/${encodeURIComponent(selected.id)}/status`, {
                              method: "POST",
                              body: JSON.stringify({ targetStatus: "Awaiting payment", reason: r.trim() }),
                            });
                            await reload();
                          }}
                          className="flex-1 rounded border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-900 py-1.5 px-2 text-xs font-semibold"
                        >
                          Hold Awaiting Payment
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {(selected.bookingStatus === "Pending" ||
                  selected.bookingStatus === "Awaiting payment" ||
                  selected.bookingStatus === "Confirmed") && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setNoShowReason("");
                        setNoShowFee("0");
                        setActionError("");
                        setNoShowModalOpen(true);
                      }}
                      className="rounded border border-amber-300 bg-amber-50 text-amber-900 py-2 font-label text-label-sm hover:bg-amber-100"
                    >
                      Mark No-Show
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCancelReason("");
                        setCancelWaiveFee(false);
                        setActionError("");
                        setCancelModalOpen(true);
                      }}
                      className="rounded border border-red-300 bg-red-50 text-red-900 py-2 font-label text-label-sm hover:bg-red-100"
                    >
                      Cancel Booking
                    </button>
                  </div>
                )}
              </div>
              <CompanionGuestsPanel reservationCode={selected.id} />
            </>
          )}
        </aside>
      </div>

      {/* New Reservation Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="New Reservation"
        subtitle="Idempotent booking via reservation-service + PostgreSQL"
      >
        <form onSubmit={handleCreateReservation} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Guest Name
              </span>
              <GuestPicker
                required
                value={guestName}
                onChange={(name, guest) => {
                  setGuestName(name);
                  if (guest) {
                    if (guest.email) setEmail(guest.email);
                    if (guest.phone) setPhone(guest.phone);
                    if (guest.tier === "Corporate") setChannel("Corporate");
                  }
                }}
                placeholder="Search guest profile or type name..."
              />
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="julian@domain.ch"
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Check-In Date</span>
              <input
                type="date"
                required
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Phone / WhatsApp</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+94 77 123 4567"
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Room</span>
              <RoomPicker
                required
                value={roomNumber}
                onChange={(num, rm) => {
                  setRoomNumber(num);
                  if (rm?.type) setRoomType(rm.type);
                }}
                unavailableRoomNumbers={newUnavailableRooms}
                showAvailableToggle
                placeholder="Search room # or type..."
              />
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Nights</span>
              <input
                type="number"
                min={1}
                max={30}
                value={nights}
                onChange={(e) => setNights(Number(e.target.value) || 1)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Channel
              </span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as Reservation["channel"])}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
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
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Room Type</span>
            <select
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
            >
              {Array.from(
                new Map<string, string | undefined>([
                  ...liveRoomTypes.map((rt): [string, string | undefined] => [rt.name, rt.category]),
                  ...(roomType ? [[roomType, undefined] as [string, string | undefined]] : []),
                  ...(liveRoomTypes.length === 0
                    ? [
                        ["Standard Queen", "standard_room"] as [string, string | undefined],
                        ["Deluxe King", "standard_room"] as [string, string | undefined],
                        ["Harbor Suite", "standard_room"] as [string, string | undefined],
                      ]
                    : []),
                ]).entries()
              ).map(([name, cat]) => (
                <option key={name} value={name}>
                  {cat === "villa"
                    ? `[Villa] ${name}`
                    : cat === "dormitory_hall"
                      ? `[Dorm Hall] ${name}`
                      : cat === "dormitory_bed"
                        ? `[Dorm Bed] ${name}`
                        : name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Adults</span>
              <input
                type="number"
                min={1}
                max={20}
                value={adultsCount}
                onChange={(e) => setAdultsCount(Math.max(1, Number(e.target.value) || 1))}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Children</span>
              <input
                type="number"
                min={0}
                max={20}
                value={childrenCount}
                onChange={(e) => setChildrenCount(Math.max(0, Number(e.target.value) || 0))}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Package (Room + Meals)</span>
              <select
                value={packageCode}
                onChange={(e) => setPackageCode(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option value="">None (Use Meal Plan below)</option>
                {packagesList.map((pk) => (
                  <option key={pk.code} value={pk.code}>
                    {pk.name} ({pk.code})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Meal Plan</span>
              <select
                value={mealPlanCode}
                onChange={(e) => setMealPlanCode(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                {(mealPlans.length > 0
                  ? mealPlans
                  : [
                      { code: "RO", name: "Room Only", adultSupplement: 0 },
                      { code: "BB", name: "Bed & Breakfast", adultSupplement: 18 },
                      { code: "HB", name: "Half Board", adultSupplement: 40 },
                      { code: "FB", name: "Full Board", adultSupplement: 65 },
                    ]
                ).map((mp) => (
                  <option key={mp.code} value={mp.code}>
                    {mp.code} — {mp.name} {mp.adultSupplement > 0 ? `(+${currency} ${mp.adultSupplement}/nt)` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Corporate Contract (Optional)</span>
              <select
                value={corporateCode}
                onChange={(e) => setCorporateCode(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option value="">None (Standard Guest Rate)</option>
                {corporateAccounts.map((ca) => (
                  <option key={ca.contractCode} value={ca.contractCode}>
                    {ca.companyName} ({ca.contractCode} · -{ca.discountPct}%)
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Initial Booking Status</span>
            <select
              value={newBookingStatus}
              onChange={(e) => setNewBookingStatus(e.target.value as "Confirmed" | "Pending" | "Awaiting payment")}
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
            >
              <option value="Confirmed">Confirmed (Guaranteed)</option>
              <option value="Awaiting payment">Awaiting payment (Hold until deposit paid)</option>
              <option value="Pending">Pending (Unconfirmed / Inquiry)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Booking Reason / Purpose <span className="text-light-error">*</span>
            </span>
            <input
              type="text"
              required
              minLength={2}
              value={createReason}
              onChange={(e) => setCreateReason(e.target.value)}
              placeholder="e.g. Direct phone reservation, Corporate request, Walk-in..."
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {["Phone inquiry", "Walk-in guest", "Website booking", "Corporate account", "VIP direct"].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setCreateReason(chip)}
                  className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2 py-0.5 text-[11px] hover:border-light-primary"
                >
                  {chip}
                </button>
              ))}
            </div>
          </label>
          {actionError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {actionError}
            </div>
          )}
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setNewModalOpen(false)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createBusy || createReason.trim().length < 2}
              className="rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90 disabled:opacity-50"
            >
              {createBusy ? "Creating..." : "Create Reservation"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Undo Check-In / Reinstate Modal */}
      {selected && (
        <Modal
          open={revertModalOpen}
          onClose={() => setRevertModalOpen(false)}
          title={
            selected.bookingStatus === "Checked In"
              ? `Undo Check-In — ${selected.id}`
              : `Reinstate Booking — ${selected.id}`
          }
          subtitle={`${selected.guestName} · ${selected.roomNumber} (${selected.bookingStatus} → Confirmed)`}
        >
          <form onSubmit={handleRevertToConfirmed} className="space-y-4">
            <p className="text-xs text-light-on-surface-variant">
              This reverts the booking back to <strong>Confirmed</strong>
              {selected.bookingStatus === "Checked In"
                ? " and releases the room's Occupied status back to Reserved"
                : ""}
              . An audit record is saved automatically.
            </p>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Mandatory Audit Reason
              </span>
              <input
                type="text"
                required
                minLength={4}
                value={revertReason}
                onChange={(e) => setRevertReason(e.target.value)}
                placeholder="e.g. Accidental check-in by front desk"
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevertModalOpen(false)}
                className="rounded-lg border border-light-outline-variant px-4 py-2 font-label text-label-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={revertBusy || revertReason.trim().length < 4}
                className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 font-label text-label-sm disabled:opacity-50"
              >
                {revertBusy ? "Reverting..." : "Confirm Revert to Confirmed"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Enterprise Stay Extension & Room Change Modals */}
      {selected && (
        <>
          <StayExtensionModal
            open={modifyModalOpen}
            target={{
              code: selected.id,
              guestName: selected.guestName,
              roomNumber: selected.roomNumber,
              roomType: selected.roomType,
              checkInDate: (selected as Reservation & { checkInDate?: string }).checkInDate,
              checkOutDate: (selected as Reservation & { checkOutDate?: string }).checkOutDate,
              nights: selected.nights,
              nightlyRate: selected.nightlyRate,
              bookingStatus: selected.bookingStatus,
            }}
            currency={currency}
            onClose={() => setModifyModalOpen(false)}
            onExtended={async (res) => {
              setModifyModalOpen(false);
              await reload();
              broadcastRoomStatusChanged({ roomNumber: selected.roomNumber, propertyId: activeProperty?.uuid });
              setActionNotice(
                `Updated ${selected.id} to ${res.nights} night(s) (Check-out ${res.checkOutDate})` +
                  (res.netTotalDelta !== 0
                    ? ` · Folio ${res.netTotalDelta > 0 ? "+" : ""}${currency} ${res.netTotalDelta.toFixed(2)}.`
                    : ".")
              );
              setTimeout(() => setActionNotice(""), 5000);
            }}
          />
          <RoomChangeModal
            open={roomChangeOpen}
            target={{
              code: selected.id,
              guestName: selected.guestName,
              roomNumber: selected.roomNumber,
              roomType: selected.roomType,
              checkInDate: (selected as Reservation & { checkInDate?: string }).checkInDate,
              checkOutDate: (selected as Reservation & { checkOutDate?: string }).checkOutDate,
              nights: selected.nights,
              nightlyRate: selected.nightlyRate,
              bookingStatus: selected.bookingStatus,
            }}
            currency={currency}
            onClose={() => setRoomChangeOpen(false)}
            onMoved={async (res) => {
              setRoomChangeOpen(false);
              await reload();
              broadcastRoomStatusChanged({ roomNumber: res.newRoom, propertyId: activeProperty?.uuid });
              setActionNotice(
                `Moved ${selected.id}: ${res.oldRoom} → ${res.newRoom}` +
                  (res.grossDelta !== 0
                    ? ` (${res.grossDelta > 0 ? "+" : ""}${currency} ${res.grossDelta.toFixed(2)} folio adj.).`
                    : " (Original rate kept).")
              );
              setTimeout(() => setActionNotice(""), 5000);
            }}
          />
          <StayQrPassModal
            open={qrPassOpen}
            target={{
              code: selected.id,
              guestName: selected.guestName,
              roomNumber: selected.roomNumber,
              roomType: selected.roomType,
              bookingStatus: selected.bookingStatus,
            }}
            propertyName={selectedProperty.name}
            onClose={() => setQrPassOpen(false)}
          />

          {/* B2: Edit Reservation Modal (with Mandatory Audit Reason) */}
          <Modal
            open={editModalOpen}
            onClose={() => setEditModalOpen(false)}
            title={`Edit Reservation — ${selected.id}`}
            subtitle={`${selected.guestName} · ${selected.roomNumber} (${selected.bookingStatus})`}
          >
            <form onSubmit={handleEditReservation} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Guest Name</span>
                  <input
                    required
                    minLength={2}
                    value={editGuestName}
                    onChange={(e) => setEditGuestName(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Channel / Source</span>
                  <select
                    value={editChannel}
                    onChange={(e) => setEditChannel(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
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
                  <span className="font-label text-label-sm">Email</span>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Phone</span>
                  <input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Check-In Date</span>
                  <input
                    type="date"
                    required
                    disabled={selected.bookingStatus === "Checked In"}
                    value={editCheckIn}
                    onChange={(e) => setEditCheckIn(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-body-sm disabled:opacity-60"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Check-Out Date</span>
                  <input
                    type="date"
                    required
                    value={editCheckOut}
                    onChange={(e) => setEditCheckOut(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-body-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Room / Unit</span>
                  <RoomPicker
                    required
                    value={editRoom}
                    onChange={(num) => setEditRoom(num)}
                    placeholder="Room or Bed..."
                  />
                </div>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Rate Handling</span>
                  <select
                    value={editRateStrategy}
                    onChange={(e) => setEditRateStrategy(e.target.value as "keep_original" | "use_target_rate")}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  >
                    <option value="keep_original">Keep original nightly rate</option>
                    <option value="use_target_rate">Reprice to target room rate</option>
                  </select>
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Special Requests</span>
                <input
                  value={editSpecial}
                  onChange={(e) => setEditSpecial(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">
                  Mandatory Edit Reason <span className="text-light-error">*</span>
                </span>
                <input
                  required
                  minLength={2}
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="e.g. Guest changed check-in date / phone number correction..."
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                />
              </label>
              {actionError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {actionError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editBusy || editReason.trim().length < 2}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm disabled:opacity-50"
                >
                  {editBusy ? "Saving..." : "Save Edited Booking"}
                </button>
              </div>
            </form>
          </Modal>

          {/* B2: Cancel Reservation Modal (with Mandatory Audit Reason) */}
          <Modal
            open={cancelModalOpen}
            onClose={() => setCancelModalOpen(false)}
            title={`Cancel Reservation — ${selected.id}`}
            subtitle={`${selected.guestName} · ${selected.roomNumber} (${selected.datesShort})`}
          >
            <form onSubmit={handleCancelReservation} className="space-y-4">
              <p className="text-xs text-light-on-surface-variant">
                Cancelling releases <strong>{selected.roomNumber}</strong> back to open availability on the Tape Chart, adjusts the folio under your active cancellation policy, and creates an audit entry.
              </p>

              {/* B8 Live Cancellation Policy Quote */}
              {isLive && (
                <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2 text-xs">
                  {cancelQuoteLoading ? (
                    <div className="text-light-on-surface-variant">Calculating cancellation policy fee &amp; refund...</div>
                  ) : cancelQuote ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-light-on-surface">
                          {cancelQuote.policyName}
                        </span>
                        <span className="rounded-full bg-indigo-100 text-indigo-800 px-2 py-0.5 text-[11px] font-mono">
                          {cancelQuote.daysBeforeArrival >= 0
                            ? `${cancelQuote.daysBeforeArrival}d before arrival`
                            : `${Math.abs(cancelQuote.daysBeforeArrival)}d after arrival`}
                        </span>
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant">
                        Matched rule: <strong>{cancelQuote.matchedRuleLabel}</strong>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-light-outline-variant font-mono">
                        <div>
                          <div className="text-[10px] text-light-on-surface-variant uppercase">Paid Deposit</div>
                          <div className="font-semibold">{currency} {cancelQuote.paidAmount.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-light-on-surface-variant uppercase">Cancellation Fee</div>
                          <div className="font-semibold text-red-700">{currency} {cancelQuote.penaltyFee.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-light-on-surface-variant uppercase">
                            {cancelQuote.refundAmount > 0 ? "Auto Refund" : "Balance Due"}
                          </div>
                          <div className={`font-semibold ${cancelQuote.refundAmount > 0 ? "text-emerald-700" : "text-amber-700"}`}>
                            {currency}{" "}
                            {cancelQuote.refundAmount > 0
                              ? cancelQuote.refundAmount.toFixed(2)
                              : cancelQuote.additionalChargeDue.toFixed(2)}
                          </div>
                        </div>
                      </div>
                      <label className="flex items-center gap-2 pt-1 border-t border-light-outline-variant cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={cancelWaiveFee}
                          onChange={(e) => setCancelWaiveFee(e.target.checked)}
                          className="rounded border-light-outline-variant"
                        />
                        <span className="font-medium text-light-on-surface">
                          Waive cancellation fee (Manager override · full refund)
                        </span>
                      </label>
                    </>
                  ) : (
                    <div className="text-light-on-surface-variant">No custom cancellation policy configured; $0.00 default fee.</div>
                  )}
                </div>
              )}
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">
                  Mandatory Cancellation Reason <span className="text-light-error">*</span>
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Guest flight cancelled, duplicate booking..."
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {["Guest plans changed", "Flight delayed / cancelled", "Duplicate booking", "Payment not received"].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setCancelReason(chip)}
                      className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2 py-0.5 text-[11px] hover:border-light-primary"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </label>
              {actionError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {actionError}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(false)}
                  className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-sm"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={cancelBusy || cancelReason.trim().length < 2}
                  className="rounded bg-light-error text-light-on-error px-4 py-2 font-label text-label-sm disabled:opacity-50"
                >
                  {cancelBusy ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </form>
          </Modal>

          {/* B2: Mark No-Show Modal (with Mandatory Audit Reason & Optional Fee) */}
          <Modal
            open={noShowModalOpen}
            onClose={() => setNoShowModalOpen(false)}
            title={`Mark No-Show — ${selected.id}`}
            subtitle={`${selected.guestName} · ${selected.roomNumber} (${selected.datesShort})`}
          >
            <form onSubmit={handleNoShowReservation} className="space-y-4">
              <p className="text-xs text-light-on-surface-variant">
                Marks this Confirmed reservation as <strong>No-Show</strong>, frees <strong>{selected.roomNumber}</strong> on the Tape Chart, and logs the reason.
              </p>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">
                  Mandatory No-Show Reason <span className="text-light-error">*</span>
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={noShowReason}
                  onChange={(e) => setNoShowReason(e.target.value)}
                  placeholder="e.g. Guest did not arrive past cutoff time, unreachable..."
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {["Did not arrive by cutoff", "Guest unreachable by phone", "Flight missed — no show"].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setNoShowReason(chip)}
                      className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2 py-0.5 text-[11px] hover:border-light-primary"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Optional No-Show Penalty Fee ({currency})</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={noShowFee}
                  onChange={(e) => setNoShowFee(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-body-sm"
                />
              </label>
              {actionError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {actionError}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNoShowModalOpen(false)}
                  className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-sm"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={noShowBusy || noShowReason.trim().length < 2}
                  className="rounded bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 font-label text-label-sm disabled:opacity-50"
                >
                  {noShowBusy ? "Recording..." : "Confirm No-Show"}
                </button>
              </div>
            </form>
          </Modal>
          <Modal
            open={resFolioOpen}
            onClose={() => setResFolioOpen(false)}
            title={`Master Folio & Invoices · ${selected.id}`}
            subtitle={`${selected.guestName} · Room ${selected.roomNumber || "TBD"}`}
            size="xl"
          >
            <BillingMasterWorkspace
              folioCode={selected.id}
              propertyId={selectedProperty.uuid}
              onUpdated={reload}
            />
          </Modal>
        </>
      )}
        </>
      )}
    </>
  );
}
