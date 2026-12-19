"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { GuestPicker } from "@/components/GuestPicker";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { formatRoomLabel, RoomPicker } from "@/components/RoomPicker";
import { type Guest } from "@/data/mockData";
import { apiFetch } from "@/lib/api";
import { isRestrictingRoomStatus } from "@/lib/roomStatus";
import { openWhatsAppLink } from "@/lib/whatsapp";

interface GroupSummary {
  groupCode: string;
  groupName?: string;
  eventType?: string;
  companyName?: string;
  leadGuestName?: string;
  leadPhone?: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  cutoffDate?: string | null;
  status?: string;
  billingMode?: string;
  masterFolioCode?: string;
  packageCode?: string;
  currency?: string;
  roomsCount: number;
  dormHallCount?: number;
  checkedInCount: number;
  checkedOutCount?: number;
  pendingCount: number;
  cancelledCount?: number;
  totalAmount: number;
  paidAmount?: number;
  balanceDue?: number;
  roomNumbers: string[];
  reservationCodes: string[];
}

interface GroupRoomDetail {
  id: string;
  code: string;
  guestName: string;
  email: string;
  phone: string;
  roomNumber: string;
  roomType: string;
  category?: string;
  adults?: number;
  children?: number;
  specialRequests?: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  nights: number;
  nightlyRate: number;
  packageCode?: string;
  packageAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  currency: string;
  paymentStatus: string;
  bookingStatus: string;
  folioCode?: string;
  roomOperationalStatus?: string;
}

interface GroupDetail {
  groupCode: string;
  groupName: string;
  eventType?: string;
  companyName?: string;
  leadGuestName?: string;
  leadEmail?: string;
  leadPhone?: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  cutoffDate?: string | null;
  nights: number;
  currency: string;
  status?: string;
  billingMode?: string;
  masterFolioCode?: string;
  packageCode?: string;
  promoCode?: string;
  groupDiscountPct?: number;
  notes?: string;
  statusReason?: string;
  roomsCount: number;
  dormHallCount?: number;
  dormBedCount?: number;
  villaCount?: number;
  checkedInCount: number;
  checkedOutCount?: number;
  pendingCount: number;
  cancelledCount?: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  rooms: GroupRoomDetail[];
}

interface LiveRoom {
  id: string;
  number: string;
  unitName?: string;
  type: string;
  category?: string;
  parentUnitId?: string | null;
  operationalStatus?: string;
  baseRate?: number;
  floor: number;
  occupancy: "Occupied" | "Reserved" | "Available" | "Maintenance" | "Blocked" | "Out of Order";
  housekeeping: string;
}

interface LivePackage {
  id: string;
  code: string;
  name: string;
  pricingMode: string;
  adultPrice: number;
  childPrice: number;
  flatPrice: number;
}

interface SelectedGroupRoom {
  roomNumber: string;
  roomType: string;
  category: string;
  guestName: string;
  nightlyRate: number;
  adults: number;
  children: number;
}

interface EditableRoomingRow {
  code: string;
  guestName: string;
  email: string;
  phone: string;
  adults: number;
  children: number;
  specialRequests: string;
}

const EVENT_TYPES = ["Event", "Wedding", "Corporate", "School / Camp", "Tour Group", "Sports Team", "Family", "Other"];

const BILLING_LABELS: Record<string, string> = {
  master_consolidated: "Master Folio Pays All",
  split_per_room: "Split Folio Per Room",
  hybrid_master_rooms: "Hybrid: Master Rooms / Guest Extras",
};

function categoryBadge(cat?: string) {
  if (cat === "dormitory_hall") return { text: "Whole Dorm Hall", cls: "bg-purple-100 text-purple-800 border-purple-200" };
  if (cat === "dormitory_bed") return { text: "Dorm Bed", cls: "bg-indigo-100 text-indigo-800 border-indigo-200" };
  if (cat === "villa") return { text: "Villa", cls: "bg-amber-100 text-amber-800 border-amber-200" };
  return { text: "Room", cls: "bg-slate-100 text-slate-700 border-slate-200" };
}

function statusPillClass(st?: string) {
  switch (st) {
    case "Checked In":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "Partially Checked In":
      return "bg-teal-100 text-teal-800 border-teal-200";
    case "Tentative":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "Checked Out":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "Cancelled":
    case "No-Show":
      return "bg-red-100 text-red-700 border-red-200";
    default:
      return "bg-blue-100 text-blue-800 border-blue-200";
  }
}

export function GroupDayUsePanel({
  onChanged,
  embedded = false,
}: {
  onChanged?: () => void;
  embedded?: boolean;
}) {
  const { selectedProperty } = useAppContext();
  const { data: liveRooms } = useServiceData<LiveRoom[]>("/rooms", []);
  const { data: liveGuests } = useServiceData<Guest[]>("/guests", []);
  const { data: livePackages } = useServiceData<LivePackage[]>("/packages", []);
  const currency = selectedProperty.currencyCode || "USD";

  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [groupPage, setGroupPage] = useState(1);
  const [groupPageSize, setGroupPageSize] = useState(8);
  const [groupSearch, setGroupSearch] = useState("");
  const [groupStatusFilter, setGroupStatusFilter] = useState("All");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Day-Use Modal state
  const [dayUseOpen, setDayUseOpen] = useState(false);
  const [duGuest, setDuGuest] = useState("");
  const [duRoom, setDuRoom] = useState("");
  const [duDate, setDuDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [duStart, setDuStart] = useState("10:00");
  const [duEnd, setDuEnd] = useState("17:00");
  const [duRate, setDuRate] = useState("65");

  // Master Group Booking Modal state
  const [groupOpen, setGroupOpen] = useState(false);
  const [grpName, setGrpName] = useState("");
  const [grpEventType, setGrpEventType] = useState("Event");
  const [grpCompany, setGrpCompany] = useState("");
  const [grpLeadName, setGrpLeadName] = useState("");
  const [grpLeadEmail, setGrpLeadEmail] = useState("group@guest.local");
  const [grpLeadPhone, setGrpLeadPhone] = useState("");
  const [grpIn, setGrpIn] = useState(() => new Date().toISOString().slice(0, 10));
  const [grpOut, setGrpOut] = useState(() => new Date(Date.now() + 86400_000 * 2).toISOString().slice(0, 10));
  const [grpCutoff, setGrpCutoff] = useState("");
  const [grpStatus, setGrpStatus] = useState<"Confirmed" | "Tentative">("Confirmed");
  const [grpBillingMode, setGrpBillingMode] = useState<"master_consolidated" | "split_per_room" | "hybrid_master_rooms">("master_consolidated");
  const [grpRateMode, setGrpRateMode] = useState<"custom" | "dynamic">("custom");
  const [grpPackageCode, setGrpPackageCode] = useState("");
  const [grpPromoCode, setGrpPromoCode] = useState("");
  const [grpDiscountPct, setGrpDiscountPct] = useState("0");
  const [grpNotes, setGrpNotes] = useState("");
  const [roomSearch, setRoomSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | "standard_room" | "dormitory_hall" | "dormitory_bed" | "villa">("all");
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [autoPickCount, setAutoPickCount] = useState("3");
  const [autoPickType, setAutoPickType] = useState("");
  const [selectedRooms, setSelectedRooms] = useState<SelectedGroupRoom[]>([]);
  const [customRoomNum, setCustomRoomNum] = useState("");
  const [grpUnavailable, setGrpUnavailable] = useState<Set<string>>(new Set());
  const [duUnavailable, setDuUnavailable] = useState<Set<string>>(new Set());

  // Reinstate Modal state
  const [reinstateOpen, setReinstateOpen] = useState(false);
  const [rsCode, setRsCode] = useState("");
  const [rsReason, setRsReason] = useState("");

  // Master Group Details Workspace state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [groupDetail, setGroupDetail] = useState<GroupDetail | null>(null);
  const [roomingEdits, setRoomingEdits] = useState<Record<string, EditableRoomingRow>>({});
  const [roomingDirty, setRoomingDirty] = useState(false);
  const [pasteNamesOpen, setPasteNamesOpen] = useState(false);
  const [pasteNamesText, setPasteNamesText] = useState("");
  const [payDrawerOpen, setPayDrawerOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Bank Transfer");
  const [payRef, setPayRef] = useState("");
  const [addUnitsOpen, setAddUnitsOpen] = useState(false);
  const [addRoomNum, setAddRoomNum] = useState("");
  const [addGuestName, setAddGuestName] = useState("");
  const [addNightlyRate, setAddNightlyRate] = useState("");

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 4000);
  };

  const loadGroups = useCallback(async () => {
    const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    try {
      const data = await apiFetch<GroupSummary[]>(`/reservations/groups${pq}`);
      setGroups(data);
    } catch {
      /* ignore */
    }
  }, [selectedProperty.uuid]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  async function openGroupDetails(groupCode: string) {
    setDetailOpen(true);
    setDetailLoading(true);
    setError("");
    setRoomingDirty(false);
    setPayDrawerOpen(false);
    setAddUnitsOpen(false);
    const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    try {
      const data = await apiFetch<GroupDetail>(`/reservations/groups/${encodeURIComponent(groupCode)}${pq}`);
      setGroupDetail(data);
      const editMap: Record<string, EditableRoomingRow> = {};
      data.rooms.forEach((rm) => {
        const cleanName = rm.guestName.replace(/\s*\([^)]*\)\s*$/, "").trim() || rm.guestName;
        editMap[rm.code] = {
          code: rm.code,
          guestName: cleanName,
          email: rm.email && rm.email !== "group@guest.local" ? rm.email : "",
          phone: rm.phone || "",
          adults: rm.adults ?? 2,
          children: rm.children ?? 0,
          specialRequests: rm.specialRequests || "",
        };
      });
      setRoomingEdits(editMap);
      setPayAmount(data.balanceDue > 0 ? String(data.balanceDue.toFixed(2)) : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load group details.");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  // Live date-range availability check for Group Booking modal (includes Dorm Hall <-> Bed hierarchy locks)
  useEffect(() => {
    if (!groupOpen || !grpIn || !grpOut || grpOut <= grpIn) return;
    let cancelled = false;
    const pq = selectedProperty.uuid ? `&property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    apiFetch<{ availableRooms?: Array<{ number: string }>; unavailableRoomNumbers?: string[] }>(
      `/availability/quote?check_in=${encodeURIComponent(grpIn)}&check_out=${encodeURIComponent(grpOut)}${pq}`
    )
      .then((res) => {
        if (cancelled) return;
        const availSet = new Set((res.availableRooms || []).map((r) => r.number));
        const unavail = new Set<string>(res.unavailableRoomNumbers || []);
        liveRooms.forEach((rm) => {
          if (availSet.size > 0 && !availSet.has(rm.number)) unavail.add(rm.number);
          if (isRestrictingRoomStatus(rm.operationalStatus || rm.occupancy)) unavail.add(rm.number);
        });
        setGrpUnavailable(unavail);
        setSelectedRooms((prev) => prev.filter((item) => !unavail.has(item.roomNumber)));
      })
      .catch(() => {
        if (cancelled) return;
        const todayStr = new Date().toISOString().slice(0, 10);
        const includesToday = grpIn <= todayStr && todayStr < grpOut;
        const unavail = new Set<string>();
        liveRooms.forEach((rm) => {
          if (
            isRestrictingRoomStatus(rm.operationalStatus || rm.occupancy) ||
            (includesToday && rm.occupancy === "Occupied")
          ) {
            unavail.add(rm.number);
          }
        });
        setGrpUnavailable(unavail);
      });
    return () => {
      cancelled = true;
    };
  }, [groupOpen, grpIn, grpOut, selectedProperty.uuid, liveRooms]);

  // Day-use availability check
  useEffect(() => {
    if (!dayUseOpen || !duDate) return;
    let cancelled = false;
    const nextDay = new Date(new Date(duDate).getTime() + 86400_000).toISOString().slice(0, 10);
    const pq = selectedProperty.uuid ? `&property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    apiFetch<{ availableRooms?: Array<{ number: string }>; unavailableRoomNumbers?: string[] }>(
      `/availability/quote?check_in=${encodeURIComponent(duDate)}&check_out=${encodeURIComponent(nextDay)}${pq}`
    )
      .then((res) => {
        if (cancelled) return;
        const availSet = new Set((res.availableRooms || []).map((r) => r.number));
        const unavail = new Set<string>(res.unavailableRoomNumbers || []);
        liveRooms.forEach((rm) => {
          if (availSet.size > 0 && !availSet.has(rm.number)) unavail.add(rm.number);
          if (isRestrictingRoomStatus(rm.operationalStatus || rm.occupancy)) unavail.add(rm.number);
        });
        setDuUnavailable(unavail);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      cancelled = true;
    };
  }, [dayUseOpen, duDate, selectedProperty.uuid, liveRooms]);

  const isRoomBlockedForGroupDates = useCallback(
    (room: LiveRoom) => {
      if (grpUnavailable.has(room.number)) return true;
      if (isRestrictingRoomStatus(room.operationalStatus || room.occupancy)) return true;
      const todayStr = new Date().toISOString().slice(0, 10);
      if (grpIn <= todayStr && todayStr < grpOut && room.occupancy === "Occupied") return true;
      // Prevent picking BOTH a Dorm Hall and its child beds simultaneously in the same group
      if (room.parentUnitId) {
        const parentHall = liveRooms.find((h) => h.id === room.parentUnitId);
        if (parentHall && selectedRooms.some((s) => s.roomNumber === parentHall.number)) return true;
      }
      if (room.category === "dormitory_hall") {
        const childBedsSelected = selectedRooms.some((s) => {
          const child = liveRooms.find((b) => b.number === s.roomNumber);
          return child?.parentUnitId === room.id;
        });
        if (childBedsSelected) return true;
      }
      return false;
    },
    [grpUnavailable, grpIn, grpOut, liveRooms, selectedRooms]
  );

  const uniqueFloors = useMemo(
    () => Array.from(new Set(liveRooms.map((r) => r.floor))).sort((a, b) => a - b),
    [liveRooms]
  );

  const uniqueRoomTypes = useMemo(
    () => Array.from(new Set(liveRooms.map((r) => r.type).filter(Boolean))),
    [liveRooms]
  );

  useEffect(() => {
    if (!autoPickType && uniqueRoomTypes.length > 0) {
      setAutoPickType(uniqueRoomTypes[0]);
    }
  }, [autoPickType, uniqueRoomTypes]);

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return liveRooms.filter((r) => {
      const rCat = r.category || "standard_room";
      if (catFilter !== "all" && rCat !== catFilter) return false;
      if (onlyAvailable && isRoomBlockedForGroupDates(r)) return false;
      if (!q) return true;
      return (
        r.number.toLowerCase().includes(q) ||
        (r.unitName || "").toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        `floor ${r.floor}`.includes(q) ||
        `f${r.floor}`.includes(q) ||
        rCat.toLowerCase().includes(q)
      );
    });
  }, [liveRooms, roomSearch, catFilter, onlyAvailable, isRoomBlockedForGroupDates]);

  const selectedRoomNumbers = useMemo(
    () => new Set(selectedRooms.map((r) => r.roomNumber)),
    [selectedRooms]
  );

  const grpNights = useMemo(() => {
    const d1 = new Date(grpIn);
    const d2 = new Date(grpOut);
    const diff = Math.round((d2.getTime() - d1.getTime()) / 86400_000);
    return Number.isFinite(diff) && diff > 0 ? diff : 1;
  }, [grpIn, grpOut]);

  const grpEstimatedSubtotal = useMemo(() => {
    const disc = Math.max(0, Math.min(90, Number(grpDiscountPct) || 0)) / 100;
    const roomSum = selectedRooms.reduce((sum, r) => sum + (Number(r.nightlyRate) || 0) * grpNights * (1 - disc), 0);
    const pkg = livePackages.find((p) => p.code === grpPackageCode);
    if (!pkg) return roomSum;
    const pkgSum = selectedRooms.reduce((sum, r) => {
      if (pkg.pricingMode === "flat_per_stay") return sum + pkg.flatPrice;
      if (pkg.pricingMode === "per_room_per_night") return sum + pkg.flatPrice * grpNights;
      return sum + (r.adults * pkg.adultPrice + r.children * pkg.childPrice) * grpNights;
    }, 0);
    return roomSum + pkgSum;
  }, [selectedRooms, grpNights, grpDiscountPct, grpPackageCode, livePackages]);

  function addRoomsBatch(roomsToAdd: LiveRoom[]) {
    setSelectedRooms((prev) => {
      const existing = new Set(prev.map((p) => p.roomNumber));
      const added: SelectedGroupRoom[] = [];
      for (const rm of roomsToAdd) {
        if (existing.has(rm.number) || isRoomBlockedForGroupDates(rm)) continue;
        existing.add(rm.number);
        added.push({
          roomNumber: rm.number,
          roomType: rm.type || "Deluxe",
          category: rm.category || "standard_room",
          guestName: grpLeadName.trim()
            ? `${grpLeadName.trim()} - ${formatRoomLabel(rm.number)}`
            : grpName.trim()
              ? `${grpName.trim()} - ${formatRoomLabel(rm.number)}`
              : `Guest - ${formatRoomLabel(rm.number)}`,
          nightlyRate: Number(rm.baseRate) > 0 ? Number(rm.baseRate) : 120,
          adults: rm.category === "dormitory_hall" ? 6 : rm.category === "dormitory_bed" ? 1 : 2,
          children: 0,
        });
      }
      return [...prev, ...added];
    });
  }

  function toggleRoomSelection(room: LiveRoom) {
    if (isRoomBlockedForGroupDates(room)) return;
    if (selectedRoomNumbers.has(room.number)) {
      setSelectedRooms((prev) => prev.filter((item) => item.roomNumber !== room.number));
    } else {
      addRoomsBatch([room]);
    }
  }

  function selectWholeFloor(floorNum: number) {
    const floorRooms = liveRooms.filter((r) => r.floor === floorNum && r.category !== "dormitory_bed" && !isRoomBlockedForGroupDates(r));
    if (floorRooms.length === 0) {
      setError(`No available rooms/units on Floor ${floorNum} for selected dates.`);
      return;
    }
    setError("");
    addRoomsBatch(floorRooms);
  }

  function selectAllDormHalls() {
    const halls = liveRooms.filter((r) => r.category === "dormitory_hall" && !isRoomBlockedForGroupDates(r));
    if (halls.length === 0) {
      setError("No available Whole Dormitory Halls found for selected dates.");
      return;
    }
    setError("");
    addRoomsBatch(halls);
  }

  function autoPickRoomsByType() {
    const want = Math.max(1, Number(autoPickCount) || 1);
    const matching = liveRooms
      .filter((r) => (!autoPickType || r.type === autoPickType) && !selectedRoomNumbers.has(r.number) && !isRoomBlockedForGroupDates(r))
      .slice(0, want);
    if (matching.length === 0) {
      setError(`No available ${autoPickType || "rooms"} remaining for selected dates.`);
      return;
    }
    setError("");
    addRoomsBatch(matching);
  }

  function addCustomRoom() {
    const num = customRoomNum.trim();
    if (!num) return;
    if (grpUnavailable.has(num)) {
      setError(`${formatRoomLabel(num)} is already occupied or blocked for ${grpIn} to ${grpOut}.`);
      return;
    }
    if (selectedRoomNumbers.has(num)) {
      setCustomRoomNum("");
      return;
    }
    setSelectedRooms((prev) => [
      ...prev,
      {
        roomNumber: num,
        roomType: "Deluxe",
        category: "standard_room",
        guestName: grpName.trim() ? `${grpName.trim()} - ${formatRoomLabel(num)}` : `Guest - ${formatRoomLabel(num)}`,
        nightlyRate: 120,
        adults: 2,
        children: 0,
      },
    ]);
    setCustomRoomNum("");
  }

  function updateSelectedRoom(roomNumber: string, patch: Partial<SelectedGroupRoom>) {
    setSelectedRooms((prev) => prev.map((r) => (r.roomNumber === roomNumber ? { ...r, ...patch } : r)));
  }

  function removeSelectedRoom(roomNumber: string) {
    setSelectedRooms((prev) => prev.filter((r) => r.roomNumber !== roomNumber));
  }

  async function submitDayUse(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!duRoom.trim()) {
      setError("Please select or enter a room number.");
      return;
    }
    try {
      const res = await apiFetch<{ code: string }>("/reservations/day-use", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          guestName: duGuest,
          roomNumber: duRoom.trim(),
          useDate: duDate,
          startTime: duStart,
          endTime: duEnd,
          rate: Number(duRate) || 0,
        }),
      });
      setDayUseOpen(false);
      setDuGuest("");
      setDuRoom("");
      notify(`Day-Use booking ${res.code} created (${duStart}–${duEnd}).`);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create Day-Use booking.");
    }
  }

  async function submitGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (selectedRooms.length === 0) {
      setError("Please select at least one room, villa, or Dormitory Hall for the group booking.");
      return;
    }
    const payloadRooms = selectedRooms.map((r, idx) => ({
      roomNumber: r.roomNumber,
      guestName: r.guestName.trim() || `${grpName.trim() || "Group"} Guest ${idx + 1}`,
      roomType: r.roomType || "Deluxe",
      nightlyRate: grpRateMode === "custom" ? Number(r.nightlyRate) || 0 : 0,
      adults: r.adults || 2,
      children: r.children || 0,
    }));
    try {
      const res = await apiFetch<{ groupCode: string; roomsCount: number; masterFolioCode?: string }>("/reservations/group", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          groupName: grpName,
          eventType: grpEventType,
          companyName: grpCompany,
          leadGuestName: grpLeadName,
          leadEmail: grpLeadEmail,
          leadPhone: grpLeadPhone,
          checkInDate: grpIn,
          checkOutDate: grpOut,
          cutoffDate: grpCutoff || undefined,
          status: grpStatus,
          billingMode: grpBillingMode,
          rateMode: grpRateMode,
          packageCode: grpPackageCode,
          promoCode: grpPromoCode,
          groupDiscountPct: Number(grpDiscountPct) || 0,
          notes: grpNotes,
          rooms: payloadRooms,
        }),
      });
      setGroupOpen(false);
      setGrpName("");
      setGrpCompany("");
      setGrpLeadName("");
      setGrpLeadPhone("");
      setGrpNotes("");
      setRoomSearch("");
      setSelectedRooms([]);
      notify(
        `Master Group ${res.groupCode} created (${res.roomsCount} units${res.masterFolioCode ? ` · Folio ${res.masterFolioCode}` : ""}).`
      );
      loadGroups();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create group booking.");
    }
  }

  async function bulkCheckIn(groupCode: string) {
    setError("");
    try {
      const res = await apiFetch<{ checkedInCount: number }>(`/reservations/groups/${encodeURIComponent(groupCode)}/checkin`, {
        method: "POST",
        body: JSON.stringify({ reservationCodes: [] }),
      });
      notify(`Checked in ${res.checkedInCount} unit(s) for Group ${groupCode}.`);
      loadGroups();
      if (detailOpen && groupDetail?.groupCode === groupCode) {
        openGroupDetails(groupCode);
      }
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Group check-in failed.");
    }
  }

  async function bulkCheckOut(groupCode: string) {
    if (!groupDetail) return;
    setError("");
    let force = false;
    let reason = "";
    if (groupDetail.balanceDue > 0.05) {
      const promptMsg = window.prompt(
        `Group ${groupCode} has balance due (${groupDetail.currency} ${groupDetail.balanceDue.toFixed(2)}). Enter audit reason to Force Check-Out (e.g. City Ledger / Master Settlement), or Cancel to collect payment first:`,
        "Settling on Corporate City Ledger"
      );
      if (!promptMsg || promptMsg.trim().length < 4) return;
      force = true;
      reason = promptMsg.trim();
    }
    try {
      const res = await apiFetch<{ checkedOutCount: number }>(`/reservations/groups/${encodeURIComponent(groupCode)}/checkout`, {
        method: "POST",
        body: JSON.stringify({ force, reason }),
      });
      notify(`Checked out ${res.checkedOutCount} unit(s) for Group ${groupCode} (rooms moved to Dirty turnover).`);
      loadGroups();
      openGroupDetails(groupCode);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Group check-out failed.");
    }
  }

  async function saveRoomingList() {
    if (!groupDetail) return;
    setError("");
    try {
      const updates = Object.values(roomingEdits);
      const res = await apiFetch<{ updatedCount: number }>(`/reservations/groups/${encodeURIComponent(groupDetail.groupCode)}/rooming-list`, {
        method: "PATCH",
        body: JSON.stringify({ updates }),
      });
      setRoomingDirty(false);
      notify(`Saved rooming list for ${res.updatedCount} unit(s).`);
      openGroupDetails(groupDetail.groupCode);
      loadGroups();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save rooming list.");
    }
  }

  function applyPastedNames() {
    if (!groupDetail) return;
    const names = pasteNamesText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setRoomingEdits((prev) => {
      const next = { ...prev };
      groupDetail.rooms.forEach((rm, idx) => {
        if (names[idx] && next[rm.code]) {
          next[rm.code] = { ...next[rm.code], guestName: names[idx] };
        }
      });
      return next;
    });
    setRoomingDirty(true);
    setPasteNamesOpen(false);
    setPasteNamesText("");
  }

  async function submitGroupPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!groupDetail) return;
    setError("");
    try {
      const res = await apiFetch<{ paidAmount: number }>(`/reservations/groups/${encodeURIComponent(groupDetail.groupCode)}/pay`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(payAmount) || 0,
          method: payMethod,
          referenceNo: payRef,
          notes: `Payment recorded for ${groupDetail.groupName}`,
        }),
      });
      setPayDrawerOpen(false);
      setPayRef("");
      notify(`Recorded ${groupDetail.currency} ${res.paidAmount.toFixed(2)} toward Group ${groupDetail.groupCode}.`);
      openGroupDetails(groupDetail.groupCode);
      loadGroups();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Group payment failed.");
    }
  }

  async function submitAddUnitToGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupDetail || !addRoomNum) return;
    setError("");
    const liveRm = liveRooms.find((r) => r.number === addRoomNum);
    try {
      await apiFetch(`/reservations/groups/${encodeURIComponent(groupDetail.groupCode)}/rooms`, {
        method: "POST",
        body: JSON.stringify({
          rooms: [
            {
              roomNumber: addRoomNum,
              roomType: liveRm?.type || "Deluxe",
              guestName: addGuestName.trim() || `${groupDetail.groupName} - ${formatRoomLabel(addRoomNum)}`,
              nightlyRate: Number(addNightlyRate) || Number(liveRm?.baseRate || 120),
              adults: liveRm?.category === "dormitory_hall" ? 6 : 2,
              children: 0,
            },
          ],
        }),
      });
      setAddUnitsOpen(false);
      setAddRoomNum("");
      setAddGuestName("");
      notify(`Added ${formatRoomLabel(addRoomNum)} to Group ${groupDetail.groupCode}.`);
      openGroupDetails(groupDetail.groupCode);
      loadGroups();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add unit to group.");
    }
  }

  async function cancelWholeGroup(targetStatus: "Cancelled" | "No-Show") {
    if (!groupDetail) return;
    const reason = window.prompt(
      `${targetStatus} ALL remaining units in ${groupDetail.groupName} (${groupDetail.groupCode})? Enter mandatory audit reason (min 4 chars):`,
      ""
    );
    if (!reason || reason.trim().length < 4) return;
    setError("");
    try {
      await apiFetch(`/reservations/groups/${encodeURIComponent(groupDetail.groupCode)}/cancel`, {
        method: "POST",
        body: JSON.stringify({ targetStatus, reason: reason.trim() }),
      });
      notify(`Group ${groupDetail.groupCode} marked ${targetStatus}.`);
      openGroupDetails(groupDetail.groupCode);
      loadGroups();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update group status.");
    }
  }

  async function removeSingleUnit(resCode: string, roomNum: string) {
    if (!groupDetail) return;
    const reason = window.prompt(
      `Cancel & remove ${formatRoomLabel(roomNum)} (${resCode}) from Group ${groupDetail.groupCode}? Enter audit reason:`,
      "Guest dropped out of group"
    );
    if (!reason || reason.trim().length < 4) return;
    setError("");
    try {
      await apiFetch(
        `/reservations/groups/${encodeURIComponent(groupDetail.groupCode)}/rooms/${encodeURIComponent(resCode)}?reason=${encodeURIComponent(reason.trim())}`,
        { method: "DELETE" }
      );
      notify(`Removed ${resCode} from Group ${groupDetail.groupCode}.`);
      openGroupDetails(groupDetail.groupCode);
      loadGroups();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove unit.");
    }
  }

  function printRoomingList() {
    if (!groupDetail) return;
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    const rowsHtml = groupDetail.rooms
      .map(
        (r) => `
      <tr>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-weight:bold;">${r.roomNumber}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;">${r.roomType}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;font-family:monospace;">${r.code}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;">${r.guestName}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;">${r.adults ?? 2}A / ${r.children ?? 0}C</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;">${r.bookingStatus}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${r.currency} ${r.totalAmount.toFixed(2)}</td>
      </tr>`
      )
      .join("");
    w.document.write(`
      <html><head><title>Rooming List — ${groupDetail.groupCode}</title></head>
      <body style="font-family:system-ui,sans-serif;padding:24px;color:#0f172a;">
        <h2 style="margin:0;">${selectedProperty.name} — Master Group Rooming List</h2>
        <p style="color:#475569;margin-top:4px;">
          <strong>${groupDetail.groupName}</strong> (${groupDetail.groupCode}) · ${groupDetail.eventType || "Event"}
          ${groupDetail.companyName ? ` · ${groupDetail.companyName}` : ""}<br/>
          Dates: ${groupDetail.checkInDate} → ${groupDetail.checkOutDate} (${groupDetail.nights} nights) · Master Folio: ${groupDetail.masterFolioCode || "Split Folios"}
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:16px;">
          <thead>
            <tr style="background:#f8fafc;text-align:left;border-bottom:2px solid #cbd5e1;">
              <th style="padding:8px;">Unit</th><th style="padding:8px;">Type</th><th style="padding:8px;">Ref</th>
              <th style="padding:8px;">Guest / Leader</th><th style="padding:8px;">Pax</th>
              <th style="padding:8px;">Status</th><th style="padding:8px;text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div style="margin-top:20px;text-align:right;font-size:13px;">
          <strong>Grand Total:</strong> ${groupDetail.currency} ${groupDetail.totalAmount.toFixed(2)} &nbsp;|&nbsp;
          <strong>Paid:</strong> ${groupDetail.currency} ${groupDetail.paidAmount.toFixed(2)} &nbsp;|&nbsp;
          <strong>Balance Due:</strong> ${groupDetail.currency} ${groupDetail.balanceDue.toFixed(2)}
        </div>
        <script>window.print();</script>
      </body></html>
    `);
    w.document.close();
  }

  async function submitReinstate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch(`/reservations/${encodeURIComponent(rsCode.trim())}/reinstate`, {
        method: "POST",
        body: JSON.stringify({ reason: rsReason }),
      });
      setReinstateOpen(false);
      setRsCode("");
      setRsReason("");
      notify(`Reservation ${rsCode.trim()} reinstated to Confirmed (audited).`);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reinstate reservation.");
    }
  }

  const filteredGroups = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    return groups.filter((g) => {
      if (groupStatusFilter !== "All" && (g.status || "Confirmed") !== groupStatusFilter) return false;
      if (!q) return true;
      return (
        g.groupCode.toLowerCase().includes(q) ||
        (g.groupName || "").toLowerCase().includes(q) ||
        (g.companyName || "").toLowerCase().includes(q) ||
        (g.leadGuestName || "").toLowerCase().includes(q) ||
        g.roomNumbers.some((rn) => rn.toLowerCase().includes(q))
      );
    });
  }, [groups, groupSearch, groupStatusFilter]);

  const groupMetrics = useMemo(() => {
    const totalUnits = groups.reduce((s, g) => s + g.roomsCount, 0);
    const totalPending = groups.reduce((s, g) => s + g.pendingCount, 0);
    const totalCheckedIn = groups.reduce((s, g) => s + g.checkedInCount, 0);
    const totalBalance = groups.reduce((s, g) => s + (g.balanceDue ?? g.totalAmount), 0);
    return { totalUnits, totalPending, totalCheckedIn, totalBalance };
  }, [groups]);

  return (
    <section className={`${embedded ? "mt-0" : "mt-6"} rounded-2xl bg-white border border-slate-200 p-5 space-y-4`}>
      {/* Header & Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Master Group Bookings, Whole-Hall Blocks &amp; Day-Use</h2>
          <p className="text-xs text-slate-500">
            Book multi-room events, Whole Dormitory Halls, and Villas under 1 Master Booking with Master Folio consolidation &amp; editable Rooming Lists.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDayUseOpen(true)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            + Day-Use Room
          </button>
          <button
            type="button"
            onClick={() => setGroupOpen(true)}
            className="rounded-lg bg-[#0D3B2E] text-white px-3.5 py-1.5 text-xs font-semibold hover:bg-[#145240]"
          >
            + Master Group Booking
          </button>
          <button
            type="button"
            onClick={() => setReinstateOpen(true)}
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900"
          >
            Reinstate Booking
          </button>
        </div>
      </div>

      {/* Group KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] font-semibold text-slate-500">Master Group Blocks</div>
          <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">{groups.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] font-semibold text-slate-500">Total Units / Halls Reserved</div>
          <div className="font-mono text-lg font-bold text-[#0D3B2E] tabular-nums mt-0.5">{groupMetrics.totalUnits}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] font-semibold text-slate-500">In-House / Pending Arrivals</div>
          <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
            {groupMetrics.totalCheckedIn} in · <span className="text-amber-700">{groupMetrics.totalPending} pending</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] font-semibold text-slate-500">Outstanding Group Balance</div>
          <div className="font-mono text-lg font-bold text-amber-700 tabular-nums mt-0.5">
            {currency} {groupMetrics.totalBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Search & Status Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {["All", "Confirmed", "Tentative", "Partially Checked In", "Checked In", "Checked Out", "Cancelled"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setGroupStatusFilter(st);
                setGroupPage(1);
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                groupStatusFilter === st
                  ? "bg-[#0D3B2E] text-white border-[#0D3B2E]"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={groupSearch}
          onChange={(e) => {
            setGroupSearch(e.target.value);
            setGroupPage(1);
          }}
          placeholder="Search group code, event, company, organizer, or unit #..."
          className="w-full sm:w-72 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        />
      </div>

      {toast && <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs text-[#065F46]">{toast}</div>}
      {error && <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#B91C1C]">{error}</div>}

      {/* Master Group Cards */}
      {filteredGroups.length === 0 ? (
        <p className="text-xs text-slate-500 py-6 text-center rounded-xl border border-dashed border-slate-200">
          {groups.length === 0
            ? 'No multi-room or Dormitory Hall group blocks yet. Click "+ Master Group Booking" to create a master event reservation.'
            : "No group blocks match your search/status filters."}
        </p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredGroups.slice((groupPage - 1) * groupPageSize, groupPage * groupPageSize).map((g) => (
              <div
                key={g.groupCode}
                onClick={() => openGroupDetails(g.groupCode)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openGroupDetails(g.groupCode);
                  }
                }}
                className="rounded-xl border border-slate-200 hover:border-[#0D3B2E]/50 hover:bg-slate-50/70 transition-colors p-4 flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[#0D3B2E]">{g.groupCode}</span>
                      {g.groupName && g.groupName !== g.groupCode && (
                        <span className="text-sm font-bold text-slate-900 truncate">{g.groupName}</span>
                      )}
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusPillClass(g.status)}`}>
                      {g.status || "Confirmed"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {g.eventType && (
                      <span className="rounded bg-slate-100 text-slate-700 px-1.5 py-0.5 text-[10px] font-semibold">
                        {g.eventType}
                      </span>
                    )}
                    {g.companyName && (
                      <span className="rounded bg-blue-50 text-blue-800 px-1.5 py-0.5 text-[10px] font-semibold">
                        {g.companyName}
                      </span>
                    )}
                    {(g.dormHallCount ?? 0) > 0 && (
                      <span className="rounded bg-purple-100 text-purple-800 px-1.5 py-0.5 text-[10px] font-semibold">
                        {g.dormHallCount} Whole Dorm Hall
                      </span>
                    )}
                    {g.masterFolioCode && (
                      <span className="rounded bg-emerald-50 text-emerald-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                        {g.masterFolioCode}
                      </span>
                    )}
                    <span className="rounded bg-slate-100 text-slate-700 px-1.5 py-0.5 text-[10px] font-semibold">
                      {g.roomsCount} units ({g.roomNumbers.slice(0, 4).join(", ")}
                      {g.roomNumbers.length > 4 ? ` +${g.roomNumbers.length - 4}` : ""})
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span>
                      {g.checkInDate} &rarr; {g.checkOutDate} · {g.checkedInCount}/{g.roomsCount} in-house
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {g.currency || currency} {g.totalAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      {(g.balanceDue ?? 0) > 0 && (
                        <span className="ml-1.5 text-[11px] text-amber-700">
                          (Due: {g.balanceDue?.toLocaleString("en-US", { minimumFractionDigits: 2 })})
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => openGroupDetails(g.groupCode)}
                    className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Open Workspace
                  </button>
                  {g.pendingCount > 0 && (
                    <button
                      type="button"
                      onClick={() => bulkCheckIn(g.groupCode)}
                      className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold hover:bg-[#145240]"
                    >
                      1-Click Check-In ({g.pendingCount})
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {filteredGroups.length > groupPageSize && (
            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <Pagination
                totalItems={filteredGroups.length}
                currentPage={groupPage}
                pageSize={groupPageSize}
                onPageChange={setGroupPage}
                onPageSizeChange={setGroupPageSize}
                pageSizeOptions={[8, 16, 24]}
                itemLabel="group blocks"
              />
            </div>
          )}
        </div>
      )}

      {/* Modal: Day-Use */}
      <Modal open={dayUseOpen} onClose={() => setDayUseOpen(false)} title="Create Day-Use Room Booking">
        <form onSubmit={submitDayUse} className="space-y-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">Guest</span>
            <GuestPicker
              required
              value={duGuest}
              onChange={(name) => setDuGuest(name)}
              guests={liveGuests}
              placeholder="Search guest profile or type full name..."
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">Room</span>
            <RoomPicker
              required
              value={duRoom}
              onChange={(num, rm) => {
                setDuRoom(num);
                if (rm?.baseRate && Number(rm.baseRate) > 0) {
                  setDuRate(String(Math.round(Number(rm.baseRate) * 0.5)));
                }
              }}
              rooms={liveRooms}
              unavailableRoomNumbers={duUnavailable}
              showAvailableToggle
              placeholder="Search room #, type, or floor..."
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Date</span>
              <input type="date" required value={duDate} onChange={(e) => setDuDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Start</span>
              <input type="time" value={duStart} onChange={(e) => setDuStart(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">End</span>
              <input type="time" value={duEnd} onChange={(e) => setDuEnd(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">Day-Use Rate ({currency})</span>
            <input type="number" step="0.01" required value={duRate} onChange={(e) => setDuRate(e.target.value)} placeholder="Day-Use Rate" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          </label>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Create Day-Use Booking</button>
        </form>
      </Modal>

      {/* Modal: Master Group & Bulk Booking Creator */}
      <Modal
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        size="xl"
        title="Create Master Group / Event Booking"
        subtitle="Book rooms, Whole Dormitory Halls, beds, or Villas under 1 Master Block & Folio"
      >
        <form onSubmit={submitGroup} className="space-y-4">
          {/* Master Block Header */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <label className="md:col-span-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Event / Group Name *</span>
                <input
                  type="text"
                  required
                  value={grpName}
                  onChange={(e) => setGrpName(e.target.value)}
                  placeholder="e.g. Jaffna Youth Camp, Silva Wedding"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Event Type</span>
                <select
                  value={grpEventType}
                  onChange={(e) => setGrpEventType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                >
                  {EVENT_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Check-In *</span>
                <input type="date" required value={grpIn} onChange={(e) => setGrpIn(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono" />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Check-Out *</span>
                <input type="date" required value={grpOut} onChange={(e) => setGrpOut(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono" />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Cutoff Release Date</span>
                <input type="date" value={grpCutoff} onChange={(e) => setGrpCutoff(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono" />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Organizer / Company</span>
                <input type="text" value={grpCompany} onChange={(e) => setGrpCompany(e.target.value)} placeholder="e.g. Horizon Tours LK" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
              </label>
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Group Leader Name</span>
                <input type="text" value={grpLeadName} onChange={(e) => setGrpLeadName(e.target.value)} placeholder="Coordinator Name" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
              </label>
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Leader Email</span>
                <input type="email" value={grpLeadEmail} onChange={(e) => setGrpLeadEmail(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
              </label>
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Leader Phone / WhatsApp</span>
                <input type="text" value={grpLeadPhone} onChange={(e) => setGrpLeadPhone(e.target.value)} placeholder="+94 77..." className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1 border-t border-slate-200/80">
              <label className="md:col-span-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Folio Billing Routing</span>
                <select
                  value={grpBillingMode}
                  onChange={(e) => setGrpBillingMode(e.target.value as "master_consolidated" | "split_per_room" | "hybrid_master_rooms")}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                >
                  <option value="master_consolidated">Master Folio Pays All (Consolidated Invoice)</option>
                  <option value="hybrid_master_rooms">Hybrid (Master Pays Room/Meals · Guests Pay Extras)</option>
                  <option value="split_per_room">Split Folios (Each Guest Room Pays Individually)</option>
                </select>
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Pricing Mode</span>
                <select
                  value={grpRateMode}
                  onChange={(e) => setGrpRateMode(e.target.value as "custom" | "dynamic")}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="custom">Contract Override</option>
                  <option value="dynamic">B4 Dynamic Rates</option>
                </select>
              </label>
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Group Package / Meals</span>
                <select
                  value={grpPackageCode}
                  onChange={(e) => setGrpPackageCode(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">Room Only (No Package)</option>
                  {livePackages.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-1 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Bulk %</span>
                <input type="number" min={0} max={90} value={grpDiscountPct} onChange={(e) => setGrpDiscountPct(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono" />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Promo / Block Status</span>
                <div className="flex gap-1">
                  <input type="text" value={grpPromoCode} onChange={(e) => setGrpPromoCode(e.target.value.toUpperCase())} placeholder="Promo" className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono uppercase" />
                  <select value={grpStatus} onChange={(e) => setGrpStatus(e.target.value as "Confirmed" | "Tentative")} className="w-1/2 rounded-lg border border-slate-300 bg-white px-1.5 py-1.5 text-xs">
                    <option value="Confirmed">Confirmed</option>
                    <option value="Tentative">Tentative</option>
                  </select>
                </div>
              </label>
            </div>
          </div>

          {/* Split Panel: Selected Units vs Quick Bulk Unit Allocator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: Selected Rooms / Halls / Villas */}
            <div className="lg:col-span-6 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <span className="text-xs font-bold text-slate-800">Selected Inventory ({selectedRooms.length})</span>
                  {selectedRooms.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedRooms([])}
                      className="ml-2 text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      Clear All
                    </button>
                  )}
                </div>
                <span className="font-mono text-xs font-bold text-[#0D3B2E] tabular-nums">
                  {grpNights} {grpNights === 1 ? "nt" : "nts"} · Est. {currency}{" "}
                  {grpEstimatedSubtotal.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
              </div>

              {selectedRooms.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-lg border border-dashed border-slate-300 bg-white/70">
                  <span className="material-symbols-outlined text-[28px] text-slate-400">groups</span>
                  <p className="text-xs font-semibold text-slate-600 mt-1">No rooms or Dormitory Halls selected yet</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Use the 1-Click Floor / Whole Dorm Hall / Auto-Pick tools on the right, or click individual units.
                  </p>
                </div>
              ) : (
                <div className="max-h-[340px] overflow-y-auto space-y-2.5 pr-1">
                  {selectedRooms.map((item) => {
                    const cb = categoryBadge(item.category);
                    return (
                      <div key={item.roomNumber} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 shadow-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono text-xs font-bold text-[#0D3B2E]">
                              {formatRoomLabel(item.roomNumber)}
                            </span>
                            <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${cb.cls}`}>
                              {cb.text}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate">{item.roomType}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={item.adults}
                              onChange={(e) => updateSelectedRoom(item.roomNumber, { adults: Number(e.target.value) || 1 })}
                              title="Adults"
                              className="w-11 rounded border border-slate-300 px-1.5 py-0.5 text-xs font-mono text-center"
                            />
                            <span className="text-[10px] text-slate-400">A</span>
                            <input
                              type="number"
                              min={0}
                              max={30}
                              value={item.children}
                              onChange={(e) => updateSelectedRoom(item.roomNumber, { children: Number(e.target.value) || 0 })}
                              title="Children"
                              className="w-11 rounded border border-slate-300 px-1.5 py-0.5 text-xs font-mono text-center"
                            />
                            <span className="text-[10px] text-slate-400">C</span>
                            {grpRateMode === "custom" && (
                              <input
                                type="number"
                                min={0}
                                step="1"
                                value={item.nightlyRate}
                                onChange={(e) => updateSelectedRoom(item.roomNumber, { nightlyRate: Number(e.target.value) || 0 })}
                                className="w-20 rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs font-mono text-right"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => removeSelectedRoom(item.roomNumber)}
                              aria-label={`Remove ${item.roomNumber}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 text-sm font-bold"
                            >
                              ×
                            </button>
                          </div>
                        </div>

                        <GuestPicker
                          compact
                          value={item.guestName}
                          onChange={(name) => updateSelectedRoom(item.roomNumber, { guestName: name })}
                          guests={liveGuests}
                          placeholder="Search guest profile or type guest/coordinator name..."
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <label className="flex flex-col gap-1 pt-1">
                <span className="text-[11px] font-semibold text-slate-600">Internal Group Event Notes</span>
                <input type="text" value={grpNotes} onChange={(e) => setGrpNotes(e.target.value)} placeholder="Special catering requests, airport transfer schedule, stage setup..." className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
              </label>
            </div>

            {/* RIGHT: Category Tabs + Bulk Allocation Tools + Live Availability List */}
            <div className="lg:col-span-6 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
              {/* Quick 1-Click Bulk Allocation Bar */}
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-2">
                <div className="text-[11px] font-bold text-[#0D3B2E]">1-Click Bulk Unit Allocation</div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={selectAllDormHalls}
                    className="rounded-md bg-purple-700 hover:bg-purple-800 text-white px-2.5 py-1 text-[11px] font-semibold"
                  >
                    + Whole Dormitory Halls
                  </button>
                  {uniqueFloors.map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => selectWholeFloor(fl)}
                      className="rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 px-2 py-1 text-[11px] font-semibold"
                    >
                      + Floor {fl}
                    </button>
                  ))}
                </div>
                {uniqueRoomTypes.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-1 border-t border-emerald-200/70">
                    <span className="text-[11px] text-slate-600">Auto-pick</span>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={autoPickCount}
                      onChange={(e) => setAutoPickCount(e.target.value)}
                      className="w-12 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-mono text-center"
                    />
                    <select
                      value={autoPickType}
                      onChange={(e) => setAutoPickType(e.target.value)}
                      className="flex-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-xs"
                    >
                      {uniqueRoomTypes.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={autoPickRoomsByType}
                      className="rounded bg-[#0D3B2E] text-white px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Pick
                    </button>
                  </div>
                )}
              </div>

              {/* Category Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {[
                    { k: "all", lbl: "All" },
                    { k: "standard_room", lbl: "Rooms" },
                    { k: "dormitory_hall", lbl: "Dorm Halls" },
                    { k: "dormitory_bed", lbl: "Dorm Beds" },
                    { k: "villa", lbl: "Villas" },
                  ].map((tab) => (
                    <button
                      key={tab.k}
                      type="button"
                      onClick={() => setCatFilter(tab.k as typeof catFilter)}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold border ${
                        catFilter === tab.k ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {tab.lbl}
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="rounded border-slate-300 text-[#0D3B2E]"
                  />
                  Available only
                </label>
              </div>

              <input
                type="search"
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="Search room #, Dorm Hall, Villa, type, or floor..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />

              <div className="max-h-[240px] overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-slate-50/30">
                {filteredRooms.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">
                    No matching available units for {grpIn} to {grpOut}.
                  </div>
                ) : (
                  filteredRooms.map((room) => {
                    const isSelected = selectedRoomNumbers.has(room.number);
                    const isBlocked = isRoomBlockedForGroupDates(room);
                    const cb = categoryBadge(room.category);
                    return (
                      <button
                        key={room.id}
                        type="button"
                        disabled={isBlocked}
                        onClick={() => toggleRoomSelection(room)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                          isBlocked
                            ? "bg-slate-50 text-slate-400 opacity-55 cursor-not-allowed"
                            : isSelected
                              ? "bg-[#ECFDF5] text-[#065F46]"
                              : "hover:bg-slate-100/80 text-slate-800"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] ${
                              isBlocked
                                ? "bg-slate-200 border-slate-300 text-slate-400"
                                : isSelected
                                  ? "bg-[#0D3B2E] border-[#0D3B2E] text-white"
                                  : "border-slate-300 bg-white"
                            }`}
                          >
                            {isBlocked ? "–" : isSelected ? "✓" : ""}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-xs font-bold">{formatRoomLabel(room.number)}</span>
                              <span className={`rounded border px-1 py-0 text-[9px] font-semibold ${cb.cls}`}>{cb.text}</span>
                              <span className="text-[10px] text-slate-400">F{room.floor}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {room.type}
                              {room.category === "dormitory_hall" ? " (Exclusive whole hall — locks all beds)" : ""}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums shrink-0">
                          {currency} {Number(room.baseRate || 120).toLocaleString("en-US")}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customRoomNum}
                  onChange={(e) => setCustomRoomNum(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomRoom();
                    }
                  }}
                  placeholder="Or type custom unit #..."
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addCustomRoom}
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  + Add
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setGroupOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={selectedRooms.length === 0}
              className="px-6 py-2 rounded-xl bg-[#0D3B2E] hover:bg-[#145240] text-white text-sm font-semibold disabled:opacity-50"
            >
              Create Master Group ({selectedRooms.length} {selectedRooms.length === 1 ? "Unit" : "Units"})
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Master Group Workspace */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        size="xl"
        title={groupDetail ? `${groupDetail.groupName} · ${groupDetail.groupCode}` : "Master Group Workspace"}
        subtitle={
          groupDetail
            ? `${groupDetail.eventType || "Event"} · ${groupDetail.checkInDate || "—"} → ${groupDetail.checkOutDate || "—"} (${groupDetail.nights} nts) · ${groupDetail.roomsCount} linked units`
            : "Loading master group workspace..."
        }
      >
        {detailLoading || !groupDetail ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading Master Group Workspace...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Master Summary, Folio Settlement & Bulk Operations */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200">
                <div>
                  <div className="font-mono text-xs font-bold text-[#0D3B2E]">{groupDetail.groupCode}</div>
                  <div className="text-sm font-bold text-slate-900">{groupDetail.groupName}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {groupDetail.companyName ? `${groupDetail.companyName} · ` : ""}
                    Lead: {groupDetail.leadGuestName || "—"}
                    {groupDetail.cutoffDate ? ` · Cutoff ${groupDetail.cutoffDate}` : ""}
                  </div>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusPillClass(groupDetail.status)}`}>
                  {groupDetail.status || "Confirmed"}
                </span>
              </div>

              {/* Billing Mode & Master Folio Badge */}
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-slate-600">{BILLING_LABELS[groupDetail.billingMode || "split_per_room"]}</span>
                {groupDetail.masterFolioCode && (
                  <span className="font-mono font-bold text-[#0D3B2E]">{groupDetail.masterFolioCode}</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                  <div className="text-[11px] text-slate-500">Inventory Status</div>
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {groupDetail.checkedInCount}/{groupDetail.roomsCount} In-House
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {groupDetail.pendingCount} pending · {groupDetail.checkedOutCount || 0} out
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                  <div className="text-[11px] text-slate-500">Stay Dates</div>
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {groupDetail.nights} nt{groupDetail.nights === 1 ? "" : "s"}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {groupDetail.checkInDate} → {groupDetail.checkOutDate}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                  <div className="text-[11px] text-slate-500">Grand Total</div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {groupDetail.currency} {groupDetail.totalAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] text-emerald-700">
                    Paid: {groupDetail.currency} {groupDetail.paidAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                  <div className="text-[11px] text-slate-500">Balance Due</div>
                  <div className={`font-mono text-sm font-bold tabular-nums ${groupDetail.balanceDue > 0.05 ? "text-amber-700" : "text-emerald-700"}`}>
                    {groupDetail.currency} {groupDetail.balanceDue.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {groupDetail.masterFolioCode ? `Master ${groupDetail.masterFolioCode}` : `${groupDetail.roomsCount} folios`}
                  </div>
                </div>
              </div>

              {/* Consolidated Group Payment Inline Drawer */}
              {payDrawerOpen && (
                <form onSubmit={submitGroupPayment} className="rounded-lg border border-emerald-200 bg-white p-3 space-y-2">
                  <div className="text-xs font-bold text-[#0D3B2E]">Record Group Payment / Deposit</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="Amount"
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-mono"
                    />
                    <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="rounded border border-slate-300 px-2 py-1 text-xs">
                      <option>Bank Transfer</option>
                      <option>Cash</option>
                      <option>Card POS Terminal</option>
                      <option>City Ledger</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Bank slip / POS reference..."
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setPayDrawerOpen(false)} className="rounded border border-slate-200 px-2.5 py-1 text-xs">Cancel</button>
                    <button type="submit" className="rounded bg-[#0D3B2E] text-white px-3 py-1 text-xs font-semibold">Post Payment</button>
                  </div>
                </form>
              )}

              {/* Add Unit Inline Drawer */}
              {addUnitsOpen && (
                <form onSubmit={submitAddUnitToGroup} className="rounded-lg border border-blue-200 bg-white p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-800">Add Room / Dorm Hall / Villa to Group</div>
                  <RoomPicker
                    required
                    value={addRoomNum}
                    onChange={(num, rm) => {
                      setAddRoomNum(num);
                      if (rm?.baseRate) setAddNightlyRate(String(rm.baseRate));
                    }}
                    rooms={liveRooms}
                    showAvailableToggle
                    placeholder="Pick unit to add..."
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={addGuestName}
                      onChange={(e) => setAddGuestName(e.target.value)}
                      placeholder="Guest / Sub-leader name"
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={addNightlyRate}
                      onChange={(e) => setAddNightlyRate(e.target.value)}
                      placeholder={`Rate (${groupDetail.currency}/nt)`}
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setAddUnitsOpen(false)} className="rounded border border-slate-200 px-2.5 py-1 text-xs">Cancel</button>
                    <button type="submit" className="rounded bg-blue-700 text-white px-3 py-1 text-xs font-semibold">Add to Group</button>
                  </div>
                </form>
              )}

              {/* Bulk Action Buttons */}
              <div className="flex flex-col gap-2 pt-1">
                {groupDetail.pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => bulkCheckIn(groupDetail.groupCode)}
                    className="w-full rounded-xl bg-[#0D3B2E] hover:bg-[#145240] text-white py-2 text-xs font-semibold"
                  >
                    1-Click Bulk Check-In ({groupDetail.pendingCount} Remaining)
                  </button>
                )}
                {groupDetail.checkedInCount > 0 && (
                  <button
                    type="button"
                    onClick={() => bulkCheckOut(groupDetail.groupCode)}
                    className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2 text-xs font-semibold"
                  >
                    1-Click Bulk Check-Out ({groupDetail.checkedInCount} In-House)
                  </button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPayDrawerOpen((v) => !v)}
                    className="rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 py-1.5 text-xs font-semibold"
                  >
                    Record Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddUnitsOpen((v) => !v)}
                    className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 py-1.5 text-xs font-semibold"
                  >
                    + Add Room / Hall
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={printRoomingList}
                    className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 py-1.5 text-xs font-semibold"
                  >
                    Print Rooming List
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const roomLines = groupDetail.rooms
                        .map((r) => `• ${formatRoomLabel(r.roomNumber)} (${r.roomType}) — ${r.guestName} [${r.code}]`)
                        .join("\n");
                      const msg = [
                        `*${selectedProperty.name} — Master Group Summary*`,
                        `Group: *${groupDetail.groupName}* (${groupDetail.groupCode})`,
                        `Dates: ${groupDetail.checkInDate} to ${groupDetail.checkOutDate} (${groupDetail.nights} nights)`,
                        `Total: ${groupDetail.currency} ${groupDetail.totalAmount.toLocaleString("en-US")} · Balance: ${groupDetail.balanceDue.toLocaleString("en-US")}`,
                        ``,
                        `*Units (${groupDetail.roomsCount}):*`,
                        roomLines,
                      ].join("\n");
                      openWhatsAppLink(groupDetail.leadPhone || "", msg, groupDetail.groupName);
                    }}
                    className="rounded-lg bg-[#066839] hover:bg-[#05522d] text-white py-1.5 text-xs font-semibold"
                  >
                    WhatsApp Summary
                  </button>
                </div>
                <Link
                  href="/billing"
                  onClick={() => setDetailOpen(false)}
                  className="w-full text-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 py-1.5 text-xs font-semibold"
                >
                  Open {groupDetail.masterFolioCode ? `Master Folio (${groupDetail.masterFolioCode})` : "Linked Folios"} in Billing
                </Link>
                {(groupDetail.pendingCount > 0 || groupDetail.checkedInCount > 0) && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => cancelWholeGroup("Cancelled")}
                      className="rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 py-1.5 text-[11px] font-semibold"
                    >
                      Cancel Group (Reason)
                    </button>
                    <button
                      type="button"
                      onClick={() => cancelWholeGroup("No-Show")}
                      disabled={groupDetail.checkedInCount > 0}
                      className="rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 py-1.5 text-[11px] font-semibold disabled:opacity-40"
                    >
                      Mark No-Show
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Editable Rooming List */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-800">
                    Group Rooming List ({groupDetail.rooms.length} units)
                  </span>
                  <p className="text-[11px] text-slate-500">Edit individual guest names, contacts, or adult/child counts directly</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPasteNamesOpen((v) => !v)}
                    className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    Paste Guest List
                  </button>
                  {roomingDirty && (
                    <button
                      type="button"
                      onClick={saveRoomingList}
                      className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1 text-[11px] font-semibold"
                    >
                      Save Rooming List
                    </button>
                  )}
                </div>
              </div>

              {pasteNamesOpen && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                  <textarea
                    rows={3}
                    value={pasteNamesText}
                    onChange={(e) => setPasteNamesText(e.target.value)}
                    placeholder="Paste guest names (one per line or comma-separated) to auto-fill all units..."
                    className="w-full rounded border border-slate-300 bg-white p-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setPasteNamesOpen(false)} className="text-xs text-slate-500 px-2 py-1">Cancel</button>
                    <button type="button" onClick={applyPastedNames} className="rounded bg-slate-900 text-white px-3 py-1 text-xs font-semibold">Apply to Rows</button>
                  </div>
                </div>
              )}

              <div className="max-h-[420px] overflow-y-auto space-y-2.5 pr-1">
                {groupDetail.rooms.map((rm) => {
                  const cb = categoryBadge(rm.category);
                  const rowEdit = roomingEdits[rm.code];
                  return (
                    <div key={rm.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs font-bold text-[#0D3B2E]">
                            {formatRoomLabel(rm.roomNumber)}
                          </span>
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cb.cls}`}>
                            {cb.text}
                          </span>
                          <span className="text-xs text-slate-500">{rm.roomType}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                            {rm.code}
                          </span>
                          {rm.folioCode && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                              {rm.folioCode}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusPillClass(rm.bookingStatus)}`}>
                            {rm.bookingStatus}
                          </span>
                          <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px] font-semibold">
                            {rm.paymentStatus}
                          </span>
                        </div>
                      </div>

                      {rowEdit && rm.bookingStatus !== "Cancelled" ? (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1 border-t border-slate-100 items-center">
                          <input
                            type="text"
                            value={rowEdit.guestName}
                            onChange={(e) => {
                              setRoomingDirty(true);
                              setRoomingEdits((prev) => ({ ...prev, [rm.code]: { ...rowEdit, guestName: e.target.value } }));
                            }}
                            placeholder="Guest Name"
                            className="sm:col-span-4 rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-900"
                          />
                          <input
                            type="text"
                            value={rowEdit.phone}
                            onChange={(e) => {
                              setRoomingDirty(true);
                              setRoomingEdits((prev) => ({ ...prev, [rm.code]: { ...rowEdit, phone: e.target.value } }));
                            }}
                            placeholder="Phone"
                            className="sm:col-span-3 rounded border border-slate-200 px-2 py-1 text-xs"
                          />
                          <div className="sm:col-span-2 flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={rowEdit.adults}
                              onChange={(e) => {
                                setRoomingDirty(true);
                                setRoomingEdits((prev) => ({ ...prev, [rm.code]: { ...rowEdit, adults: Number(e.target.value) || 1 } }));
                              }}
                              className="w-10 rounded border border-slate-200 px-1 py-1 text-xs font-mono text-center"
                            />
                            <span className="text-[10px] text-slate-400">A</span>
                            <input
                              type="number"
                              min={0}
                              max={30}
                              value={rowEdit.children}
                              onChange={(e) => {
                                setRoomingDirty(true);
                                setRoomingEdits((prev) => ({ ...prev, [rm.code]: { ...rowEdit, children: Number(e.target.value) || 0 } }));
                              }}
                              className="w-10 rounded border border-slate-200 px-1 py-1 text-xs font-mono text-center"
                            />
                            <span className="text-[10px] text-slate-400">C</span>
                          </div>
                          <div className="sm:col-span-3 text-right font-mono text-xs font-bold text-slate-900 tabular-nums">
                            {rm.currency} {rm.totalAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 pt-1 border-t border-slate-100">{rm.guestName}</div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] text-slate-400 font-mono">
                          Rate {rm.currency} {rm.nightlyRate}/nt · Tax {rm.currency} {(rm.taxAmount ?? 0).toFixed(2)}
                          {rm.packageAmount ? ` · Pkg ${rm.currency} ${rm.packageAmount.toFixed(2)}` : ""}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {rm.bookingStatus === "Checked In" && (
                            <button
                              type="button"
                              onClick={async () => {
                                const reason = window.prompt(`Undo check-in for ${rm.roomNumber} (${rm.code})? Enter audit reason:`, "Accidental check-in");
                                if (!reason || reason.trim().length < 4) return;
                                await apiFetch(`/reservations/${encodeURIComponent(rm.code)}/reinstate`, {
                                  method: "POST",
                                  body: JSON.stringify({ reason: reason.trim() }),
                                });
                                notify(`Reverted ${rm.code} to Confirmed.`);
                                openGroupDetails(groupDetail.groupCode);
                                loadGroups();
                                onChanged?.();
                              }}
                              className="rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2 py-1 text-[10px] font-semibold text-amber-900"
                            >
                              Undo Check-In
                            </button>
                          )}
                          {rm.bookingStatus !== "Cancelled" && rm.bookingStatus !== "Checked Out" && (
                            <button
                              type="button"
                              onClick={() => removeSingleUnit(rm.code, rm.roomNumber)}
                              className="rounded border border-red-200 bg-red-50 hover:bg-red-100 px-2 py-1 text-[10px] font-semibold text-red-700"
                            >
                              Remove Unit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              openWhatsAppLink(
                                rm.phone,
                                `Hello ${rm.guestName},\nYour unit *${formatRoomLabel(rm.roomNumber)}* (${rm.roomType}) for *${groupDetail.groupName}* [${rm.code}] is ${rm.bookingStatus} (${rm.checkInDate} → ${rm.checkOutDate}).`,
                                rm.guestName
                              )
                            }
                            className="rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 text-[10px] font-semibold text-emerald-800"
                          >
                            WhatsApp
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Reinstate */}
      <Modal open={reinstateOpen} onClose={() => setReinstateOpen(false)} title="Reinstate Cancelled / Checked-Out Booking">
        <form onSubmit={submitReinstate} className="space-y-3">
          <input type="text" required value={rsCode} onChange={(e) => setRsCode(e.target.value)} placeholder="Reservation Code (e.g. VRV-8821)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          <input type="text" required minLength={4} value={rsReason} onChange={(e) => setRsReason(e.target.value)} placeholder="Mandatory audit reason..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Reinstate to Confirmed (Audited)</button>
        </form>
      </Modal>
    </section>
  );
}
