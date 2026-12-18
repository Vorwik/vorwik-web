"use client";

import React, { useMemo, useState } from "react";
import QRCode from "qrcode";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { AccommodationDetailsModal } from "@/components/AccommodationDetailsModal";
import { FacilitySelector } from "@/components/FacilitySelector";
import { Modal } from "@/components/Modal";
import { MultiPhotoManager } from "@/components/MultiPhotoManager";
import { Pagination } from "@/components/Pagination";
import { RoomBlockModal } from "@/components/RoomBlockModal";
import { RoomStatusBadge } from "@/components/RoomStatusBadge";
import { RoomStatusLegend } from "@/components/RoomStatusLegend";
import {
  CATEGORY_LABELS,
  OPERATIONAL_STATUS_OPTIONS,
  type AccommodationCategory,
  type AccommodationSummary,
  type FacilityItem,
  type HousekeepingStatus,
  type LiveAccommodation,
  type OperationalStatus,
  type RoomBlockItem,
  type RoomBlocksResponse,
  type RoomTypeItem,
  resolveMediaUrl,
} from "@/lib/accommodationTypes";
import {
  broadcastRoomStatusChanged,
  getRoomStatusToken,
  isRestrictingRoomStatus,
  normalizeRoomStatus,
  ROOM_STATUSES,
  type RoomStatus,
} from "@/lib/roomStatus";
import { apiFetch, isPlanUpgradeError } from "@/lib/api";
import { escapeHtml } from "@/lib/html";

type CategoryFilter = "all" | "standard_room" | "dormitories" | "villa";

function categoryPillClass(cat?: AccommodationCategory) {
  switch (cat) {
    case "dormitory_hall":
      return "bg-indigo-100/90 text-indigo-800 border border-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-200 dark:border-indigo-700";
    case "dormitory_bed":
      return "bg-sky-100/90 text-sky-800 border border-sky-200 dark:bg-sky-950/80 dark:text-sky-200 dark:border-sky-700";
    case "villa":
      return "bg-amber-100/90 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700";
    default:
      return "bg-white/90 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600";
  }
}

function facilityChipProps(name: string): { cls: string; icon: string } {
  const n = name.toLowerCase();
  if (n.includes("wi-fi") || n.includes("wifi")) {
    return { cls: "bg-indigo-50 text-indigo-700 border border-indigo-200", icon: "wifi" };
  }
  if (n.includes("air") || n.includes("a/c") || n.includes("ac")) {
    return { cls: "bg-cyan-50 text-cyan-800 border border-cyan-200", icon: "ac_unit" };
  }
  if (n.includes("bath") || n.includes("suite") || n.includes("hot water")) {
    return { cls: "bg-violet-50 text-violet-700 border border-violet-200", icon: "bathtub" };
  }
  if (n.includes("sea") || n.includes("ocean") || n.includes("beach")) {
    return { cls: "bg-sky-50 text-sky-700 border border-sky-200", icon: "waves" };
  }
  if (n.includes("garden") || n.includes("balcony") || n.includes("deck")) {
    return { cls: "bg-emerald-50 text-emerald-700 border border-emerald-200", icon: "yard" };
  }
  if (n.includes("kitchen") || n.includes("fridge") || n.includes("refrig")) {
    return { cls: "bg-orange-50 text-orange-700 border border-orange-200", icon: "kitchen" };
  }
  if (n.includes("tv") || n.includes("television")) {
    return { cls: "bg-blue-50 text-blue-700 border border-blue-200", icon: "tv" };
  }
  return { cls: "bg-teal-50 text-teal-700 border border-teal-200", icon: "check_circle" };
}

function housekeepingTextColor(status: HousekeepingStatus) {
  switch (status) {
    case "Inspected":
    case "Clean":
      return "text-emerald-700";
    case "Dirty":
    case "Cleaning":
      return "text-amber-700";
    case "Maintenance":
      return "text-rose-600";
  }
}

export default function RoomsPage() {
  const { globalSearch, selectedProperty, openSalesModal } = useAppContext();
  const { hasPermission, reloadProperties, entitlements, activeProperty } = useBackend();
  const canManage = hasPermission("rooms:manage");
  const canRelease = canManage || hasPermission("operations:front_desk") || hasPermission("operations:manage");
  const canHousekeep = canManage || hasPermission("operations:housekeeping") || hasPermission("operations:manage");
  const canUpdateStatus = canRelease || canHousekeep || hasPermission("reservations:write");
  const currency = selectedProperty.currencyCode || "USD";
  const maxRoomsCap = entitlements?.maxRooms ?? 30;
  const unlimitedRooms = maxRoomsCap >= 9999;

  const {
    data: rooms,
    loading: roomsLoading,
    reload: reloadRooms,
  } = useServiceData<LiveAccommodation[]>("/rooms", []);

  const {
    data: roomTypes,
    loading: typesLoading,
    reload: reloadRoomTypes,
  } = useServiceData<RoomTypeItem[]>("/room-types", []);

  const {
    data: allFacilities,
    reload: reloadFacilities,
  } = useServiceData<FacilityItem[]>("/facilities", []);

  const {
    data: summary,
    reload: reloadSummary,
  } = useServiceData<AccommodationSummary | null>("/accommodations/summary", null);

  const {
    data: blocksData,
    reload: reloadBlocks,
  } = useServiceData<RoomBlocksResponse | null>("/rooms/blocks", null);

  const reloadAll = async () => {
    await Promise.all([
      reloadRooms(),
      reloadRoomTypes(),
      reloadFacilities(),
      reloadSummary(),
      reloadBlocks(),
      reloadProperties(),
    ]);
  };

  const [tab, setTab] = useState<"rooms" | "types">("rooms");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [roomPage, setRoomPage] = useState(1);
  const [roomPageSize, setRoomPageSize] = useState(18);
  const [selectedId, setSelectedId] = useState<string>("");
  const [floorFilter, setFloorFilter] = useState("All Floors");
  const [statusFilter, setStatusFilter] = useState("All");
  const [draftHousekeeping, setDraftHousekeeping] = useState<HousekeepingStatus>("Inspected");
  const [draftOpStatus, setDraftOpStatus] = useState<OperationalStatus>("Available");
  const [draftReason, setDraftReason] = useState("");
  const [statusHistory, setStatusHistory] = useState<
    Array<{
      id?: string;
      previousState: string;
      newState: string;
      actorName?: string;
      actorEmail?: string;
      actorRole?: string;
      reason?: string;
      changedAt?: string | null;
    }>
  >([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Full Accommodation Details Drawer / Modal
  const [detailsUnitKey, setDetailsUnitKey] = useState<string | null>(null);

  // Room Block Scheduler Modal (Maintenance / Owner Use with Reason + Date Range)
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<RoomBlockItem | null>(null);

  // Add Single Accommodation Modal (Conditional: Standard Room / Dormitory Hall + Beds / Villa)
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [addCategory, setAddCategory] = useState<"standard_room" | "dormitory_hall" | "villa">("standard_room");
  const [newRoomNum, setNewRoomNum] = useState("");
  const [newUnitName, setNewUnitName] = useState("");
  const [newRoomFloor, setNewRoomFloor] = useState("1");
  const [newLocationLabel, setNewLocationLabel] = useState("");
  const [newRoomTypeId, setNewRoomTypeId] = useState("");
  const [newRoomBedTypeId, setNewRoomBedTypeId] = useState("");
  const [newRoomDetails, setNewRoomDetails] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newMaxAdults, setNewMaxAdults] = useState("");
  const [newMaxChildren, setNewMaxChildren] = useState("");
  const [newBedroomCount, setNewBedroomCount] = useState("1");
  const [newBedConfig, setNewBedConfig] = useState("");
  const [newRateOverride, setNewRateOverride] = useState("");
  const [newFacIds, setNewFacIds] = useState<string[]>([]);
  // Dormitory-specific configurable bed generation inputs
  const [dormBedCount, setDormBedCount] = useState("5");
  const [dormBedPrefix, setDormBedPrefix] = useState("Bed A");
  const [dormBedType, setDormBedType] = useState("Single Bunk Bed");
  const [dormBedRate, setDormBedRate] = useState("");
  const [dormMaxOccupancy, setDormMaxOccupancy] = useState("");

  // Edit Existing Unit Modal
  const [editUnitOpen, setEditUnitOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<LiveAccommodation | null>(null);
  const [euNumber, setEuNumber] = useState("");
  const [euName, setEuName] = useState("");
  const [euTypeId, setEuTypeId] = useState("");
  const [euFloor, setEuFloor] = useState("1");
  const [euLocation, setEuLocation] = useState("");
  const [euAdults, setEuAdults] = useState("2");
  const [euChildren, setEuChildren] = useState("0");
  const [euBedrooms, setEuBedrooms] = useState("1");
  const [euBedConfig, setEuBedConfig] = useState("");
  const [euRateOverride, setEuRateOverride] = useState("");
  const [euDetails, setEuDetails] = useState("");
  const [euDesc, setEuDesc] = useState("");

  // Bulk Generate Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkTypeId, setBulkTypeId] = useState("");
  const [bulkFloor, setBulkFloor] = useState("1");
  const [bulkStart, setBulkStart] = useState("101");
  const [bulkCount, setBulkCount] = useState("10");
  const [bulkPrefix, setBulkPrefix] = useState("RM ");

  // Add / Edit Room Type Modal
  const [rtModalOpen, setRtModalOpen] = useState(false);
  const [editingRoomType, setEditingRoomType] = useState<RoomTypeItem | null>(null);
  const [rtCode, setRtCode] = useState("");
  const [rtName, setRtName] = useState("");
  const [rtCategory, setRtCategory] = useState<AccommodationCategory>("standard_room");
  const [rtRate, setRtRate] = useState("150");
  const [rtFloor, setRtFloor] = useState("0");
  const [rtCeiling, setRtCeiling] = useState("100000");
  const [rtBed, setRtBed] = useState("King Bed");
  const [rtAdults, setRtAdults] = useState("2");
  const [rtChildren, setRtChildren] = useState("1");
  const [rtBedrooms, setRtBedrooms] = useState("1");
  const [rtSize, setRtSize] = useState("30");
  const [rtDesc, setRtDesc] = useState("");
  const [rtFacilityIds, setRtFacilityIds] = useState<string[]>([]);

  const liveStatusCounts = useMemo(() => {
    const counts: Record<RoomStatus, number> = {
      Available: 0,
      Reserved: 0,
      Occupied: 0,
      Dirty: 0,
      Cleaning: 0,
      Inspected: 0,
      Maintenance: 0,
      Blocked: 0,
    };
    const hallOpMap = new Map<string, RoomStatus>();
    for (const r of rooms) {
      if (r.category === "dormitory_hall" && r.uuid) {
        hallOpMap.set(r.uuid, normalizeRoomStatus(r.operationalStatus || r.occupancy));
      }
    }
    for (const r of rooms) {
      let st = normalizeRoomStatus(r.operationalStatus || r.occupancy);
      if (r.category === "dormitory_bed") {
        const hOp =
          (r.parentHallOperationalStatus ? normalizeRoomStatus(r.parentHallOperationalStatus) : null) ||
          (r.parentUnitId ? hallOpMap.get(r.parentUnitId) ?? null : null);
        if (hOp === "Blocked") st = "Blocked";
        else if (hOp === "Maintenance" && st !== "Blocked") st = "Maintenance";
      }
      counts[st] = (counts[st] ?? 0) + 1;
    }
    return counts;
  }, [rooms]);

  const computedSummary = useMemo(() => {
    if (summary) return summary;
    const std = rooms.filter((r) => (r.category || "standard_room") === "standard_room").length;
    const halls = rooms.filter((r) => r.category === "dormitory_hall").length;
    const beds = rooms.filter((r) => r.category === "dormitory_bed").length;
    const villas = rooms.filter((r) => r.category === "villa").length;
    return {
      totalStandardRooms: std,
      totalDormitoryHalls: halls,
      totalDormitoryBeds: beds,
      totalVillas: villas,
      availableUnits: liveStatusCounts.Available,
      occupiedUnits: liveStatusCounts.Occupied + liveStatusCounts.Reserved,
      maintenanceOrOooUnits: liveStatusCounts.Maintenance + liveStatusCounts.Blocked,
      totalUnits: rooms.length,
    };
  }, [summary, rooms, liveStatusCounts]);

  const floors = useMemo(() => {
    return Array.from(new Set(rooms.map((r) => r.floor))).sort((a, b) => a - b);
  }, [rooms]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      const cat = r.category || "standard_room";
      if (categoryFilter === "standard_room" && cat !== "standard_room") return false;
      if (categoryFilter === "dormitories" && cat !== "dormitory_hall" && cat !== "dormitory_bed") {
        return false;
      }
      if (categoryFilter === "villa" && cat !== "villa") return false;

      if (q) {
        const hit =
          r.number.toLowerCase().includes(q) ||
          (r.unitName || "").toLowerCase().includes(q) ||
          (r.parentHallName || "").toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q) ||
          (r.locationLabel || "").toLowerCase().includes(q) ||
          (r.occupantOrNote || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (floorFilter !== "All Floors" && String(r.floor) !== floorFilter) return false;
      if (statusFilter !== "All") {
        const op = normalizeRoomStatus(r.operationalStatus || r.occupancy);
        if (op !== statusFilter) return false;
      }
      return true;
    });
  }, [rooms, categoryFilter, globalSearch, floorFilter, statusFilter]);

  const selected = rooms.find((r) => r.id === selectedId) ?? filtered[0] ?? null;
  const selectedBlocks = useMemo(
    () =>
      selected
        ? (blocksData?.blocks || []).filter((b) => b.isActive && b.roomNumber === selected.number)
        : [],
    [blocksData, selected]
  );

  React.useEffect(() => {
    if (!selected?.id) {
      setStatusHistory([]);
      return;
    }
    let cancelled = false;
    apiFetch<{ history?: typeof statusHistory }>(`/rooms/${encodeURIComponent(selected.id)}/status-history?limit=12`)
      .then((res) => {
        if (!cancelled) setStatusHistory(res.history || []);
      })
      .catch(() => {
        if (!cancelled) setStatusHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.id, selected?.operationalStatus]);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSelectRoom = (room: LiveAccommodation) => {
    setSelectedId(room.id);
    setDraftHousekeeping(room.housekeeping);
    setDraftOpStatus(normalizeRoomStatus(room.operationalStatus || room.occupancy));
    setDraftReason("");
  };

  const handleUpdateHousekeeping = async () => {
    if (!selected) return;
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ operationalStatus?: OperationalStatus }>(`/rooms/${selected.id}/housekeeping`, {
        method: "PATCH",
        body: JSON.stringify({ housekeeping: draftHousekeeping }),
      });
      broadcastRoomStatusChanged({ roomNumber: selected.number, status: res.operationalStatus });
      await reloadAll();
      notify(`Updated ${selected.number} housekeeping to ${draftHousekeeping}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update room");
    }
  };

  const handleUpdateOperationalStatus = async () => {
    if (!selected) return;
    setErrorMsg(null);
    try {
      await apiFetch(`/rooms/${selected.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ operationalStatus: draftOpStatus, reason: draftReason.trim() }),
      });
      setDraftReason("");
      broadcastRoomStatusChanged({ roomNumber: selected.number, status: draftOpStatus });
      await reloadAll();
      notify(`Updated ${selected.number} status to ${draftOpStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update operational status");
    }
  };

  const handleReleaseToAvailable = async () => {
    if (!selected) return;
    setErrorMsg(null);
    try {
      await apiFetch(`/rooms/${selected.id}/release`, { method: "POST" });
      broadcastRoomStatusChanged({ roomNumber: selected.number, status: "Available" });
      await reloadAll();
      notify(`Released ${selected.number} to Available.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not release room to Available");
    }
  };

  const handleToggleOOO = async () => {
    if (!selected) return;
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ occupancy: string; housekeeping: HousekeepingStatus; operationalStatus?: RoomStatus }>(
        `/rooms/${selected.id}/toggle-ooo`,
        { method: "POST" }
      );
      setDraftHousekeeping(res.housekeeping);
      broadcastRoomStatusChanged({
        roomNumber: selected.number,
        status: res.operationalStatus || normalizeRoomStatus(res.occupancy),
      });
      await reloadAll();
      notify(`${selected.number} is now ${res.operationalStatus || res.occupancy}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to toggle Blocked status");
    }
  };

  const handleDeleteRoom = async (room: LiveAccommodation) => {
    try {
      await apiFetch(`/rooms/${room.id}`, { method: "DELETE" });
      await reloadAll();
      notify(`Removed ${room.number} from active inventory.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not remove accommodation unit");
    }
  };

  const openAddAccommodationModal = (presetCategory: "standard_room" | "dormitory_hall" | "villa" = "standard_room") => {
    setErrorMsg(null);
    setAddCategory(presetCategory);
    const matchingRt =
      roomTypes.find((rt) => (rt.category || "standard_room") === presetCategory) ?? roomTypes[0];
    setNewRoomTypeId(matchingRt?.id ?? "");
    const bedRt = roomTypes.find((rt) => rt.category === "dormitory_bed");
    setNewRoomBedTypeId(bedRt?.id ?? matchingRt?.id ?? "");
    setNewRoomNum("");
    setNewUnitName("");
    setNewRoomFloor("1");
    setNewLocationLabel(presetCategory === "villa" ? "Beachfront / Private Wing" : "");
    setNewRoomDetails("");
    setNewDescription("");
    setNewMaxAdults("");
    setNewMaxChildren("");
    setNewBedroomCount(presetCategory === "villa" ? "2" : "1");
    setNewBedConfig("");
    setNewRateOverride("");
    setNewFacIds([]);
    setDormBedCount("5");
    setDormBedPrefix("Bed A");
    setDormBedType("Single Bunk Bed");
    setDormBedRate("");
    setDormMaxOccupancy("");
    setAddRoomOpen(true);
  };

  const handleCreateAccommodation = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetType = newRoomTypeId || roomTypes[0]?.id;
    if (!targetType) {
      setErrorMsg("Create an Accommodation / Room Type first.");
      return;
    }
    try {
      if (addCategory === "dormitory_hall") {
        const count = Math.max(0, Number(dormBedCount) || 0);
        await apiFetch("/rooms/dormitories", {
          method: "POST",
          body: JSON.stringify({
            hallNumber: newRoomNum.trim(),
            hallName: (newUnitName || newRoomNum).trim(),
            hallRoomTypeId: targetType,
            bedRoomTypeId: newRoomBedTypeId || targetType,
            description: newDescription.trim(),
            floor: Number(newRoomFloor) || 1,
            locationLabel: newLocationLabel.trim(),
            maxOccupancy: dormMaxOccupancy.trim() ? Number(dormMaxOccupancy) : null,
            bedCount: count,
            bedPrefix: dormBedPrefix.trim(),
            defaultBedType: dormBedType.trim() || "Single Bunk Bed",
            defaultBedRate: dormBedRate.trim() ? Number(dormBedRate) : null,
            wholeHallRateOverride: newRateOverride.trim() ? Number(newRateOverride) : null,
            includeFacilityIds: newFacIds,
          }),
        });
        notify(`Created dormitory hall ${newUnitName || newRoomNum} with ${count} beds.`);
      } else {
        await apiFetch("/rooms", {
          method: "POST",
          body: JSON.stringify({
            roomNumber: newRoomNum.trim(),
            roomTypeId: targetType,
            category: addCategory,
            unitName: newUnitName.trim(),
            description: newDescription.trim(),
            floor: Number(newRoomFloor) || 1,
            locationLabel: newLocationLabel.trim(),
            details: newRoomDetails.trim(),
            maxAdults: newMaxAdults.trim() ? Number(newMaxAdults) : null,
            maxChildren: newMaxChildren.trim() ? Number(newMaxChildren) : null,
            bedroomCount: addCategory === "villa" ? Math.max(1, Number(newBedroomCount) || 1) : 1,
            bedConfig: newBedConfig.trim(),
            baseRateOverride: newRateOverride.trim() ? Number(newRateOverride) : null,
            includeFacilityIds: newFacIds,
          }),
        });
        notify(`${addCategory === "villa" ? "Villa" : "Room"} added to live inventory.`);
      }
      setAddRoomOpen(false);
      await reloadAll();
    } catch (err) {
      if (isPlanUpgradeError(err)) setAddRoomOpen(false);
      setErrorMsg(err instanceof Error ? err.message : "Failed to create accommodation");
    }
  };

  const openEditUnitModal = (room: LiveAccommodation) => {
    setEditingUnit(room);
    setEuNumber(room.number);
    setEuName(room.unitName || room.number);
    setEuTypeId(room.roomTypeId || roomTypes[0]?.id || "");
    setEuFloor(String(room.floor ?? 1));
    setEuLocation(room.locationLabel || "");
    setEuAdults(String(room.maxAdults ?? 2));
    setEuChildren(String(room.maxChildren ?? 0));
    setEuBedrooms(String(room.bedroomCount ?? 1));
    setEuBedConfig(room.bedConfig || "");
    setEuRateOverride(room.baseRateOverride != null ? String(room.baseRateOverride) : "");
    setEuDetails(room.details || "");
    setEuDesc(room.description || "");
    setEditUnitOpen(true);
  };

  const handleSaveUnitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit) return;
    try {
      await apiFetch(`/rooms/${editingUnit.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          roomNumber: euNumber.trim() !== editingUnit.number ? euNumber.trim() : null,
          roomTypeId: euTypeId || null,
          unitName: euName.trim(),
          description: euDesc.trim(),
          floor: Number(euFloor) || 1,
          locationLabel: euLocation.trim(),
          details: euDetails.trim(),
          maxAdults: Number(euAdults) || 1,
          maxChildren: Math.max(0, Number(euChildren) || 0),
          bedroomCount: Math.max(1, Number(euBedrooms) || 1),
          bedConfig: euBedConfig.trim(),
          baseRateOverride: euRateOverride.trim() ? Number(euRateOverride) : null,
        }),
      });
      setEditUnitOpen(false);
      setEditingUnit(null);
      await reloadAll();
      notify(`Saved changes for ${euName || euNumber}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save unit updates");
    }
  };

  const handleBulkCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetType = bulkTypeId || roomTypes[0]?.id;
    if (!targetType) {
      setErrorMsg("Create a Room Type first.");
      return;
    }
    try {
      const res = await apiFetch<{ createdCount: number }>("/rooms/bulk", {
        method: "POST",
        body: JSON.stringify({
          roomTypeId: targetType,
          floor: Number(bulkFloor),
          startNumber: Number(bulkStart),
          count: Number(bulkCount),
          prefix: bulkPrefix,
        }),
      });
      setBulkOpen(false);
      await reloadAll();
      notify(`Bulk generated ${res.createdCount} rooms on Floor ${bulkFloor}.`);
    } catch (err) {
      if (isPlanUpgradeError(err)) setBulkOpen(false);
      setErrorMsg(err instanceof Error ? err.message : "Bulk generation failed");
    }
  };

  const openCreateRoomType = () => {
    setEditingRoomType(null);
    setRtCode("");
    setRtName("");
    setRtCategory("standard_room");
    setRtDesc("");
    setRtRate("120");
    setRtFloor("0");
    setRtCeiling("100000");
    setRtBed("Queen Bed");
    setRtAdults("2");
    setRtChildren("1");
    setRtBedrooms("1");
    setRtSize("26");
    setRtFacilityIds([]);
    setRtModalOpen(true);
  };

  const openEditRoomType = (rt: RoomTypeItem) => {
    setEditingRoomType(rt);
    setRtCode(rt.code);
    setRtName(rt.name);
    setRtCategory(rt.category || "standard_room");
    setRtDesc(rt.description || "");
    setRtRate(String(rt.baseRate));
    setRtFloor(String(rt.minRateFloor ?? 0));
    setRtCeiling(String(rt.maxRateCeiling ?? 100000));
    setRtBed(rt.bedConfig || "Queen Bed");
    setRtAdults(String(rt.maxAdults ?? 2));
    setRtChildren(String(rt.maxChildren ?? 0));
    setRtBedrooms(String(rt.bedroomCount ?? 1));
    setRtSize(String(rt.sizeSqm ?? 26));
    setRtFacilityIds(rt.facilityIds || (rt.facilities || []).map((f) => f.id));
    setRtModalOpen(true);
  };

  const handleSaveRoomType = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingRoomType) {
        await apiFetch(`/room-types/${editingRoomType.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: rtName.trim(),
            category: rtCategory,
            description: rtDesc.trim(),
            baseRate: Number(rtRate),
            minRateFloor: Number(rtFloor) || 0,
            maxRateCeiling: Number(rtCeiling) || 100000,
            bedConfig: rtBed.trim(),
            maxAdults: Number(rtAdults) || 2,
            maxChildren: Number(rtChildren) || 0,
            bedroomCount: Math.max(1, Number(rtBedrooms) || 1),
            sizeSqm: Number(rtSize) || 26,
            facilityIds: rtFacilityIds,
          }),
        });
        setEditingRoomType(null);
        setRtModalOpen(false);
        await reloadAll();
        notify(`Updated category ${rtName.trim()}.`);
      } else {
        await apiFetch("/room-types", {
          method: "POST",
          body: JSON.stringify({
            code: rtCode.trim().toUpperCase(),
            name: rtName.trim(),
            category: rtCategory,
            description: rtDesc.trim(),
            baseRate: Number(rtRate),
            minRateFloor: Number(rtFloor) || 0,
            maxRateCeiling: Number(rtCeiling) || 100000,
            bedConfig: rtBed.trim(),
            maxAdults: Number(rtAdults) || 2,
            maxChildren: Number(rtChildren) || 0,
            bedroomCount: Math.max(1, Number(rtBedrooms) || 1),
            sizeSqm: Number(rtSize) || 26,
            facilityIds: rtFacilityIds,
          }),
        });
        setRtModalOpen(false);
        await reloadAll();
        notify("Accommodation category created.");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingRoomType
            ? "Failed to update category"
            : "Failed to create category"
      );
    }
  };

  const handleDeleteRoomType = async (rt: RoomTypeItem) => {
    try {
      await apiFetch(`/room-types/${rt.id}`, { method: "DELETE" });
      await reloadAll();
      notify(`Deleted category ${rt.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Cannot delete category");
    }
  };

  const handlePrintRoomQrCards = async () => {
    if (rooms.length === 0) return;
    const slug = selectedProperty.slug || selectedProperty.id;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://vorwik.com";
    const h = escapeHtml;
    const cardsHtml: string[] = [];
    for (const rm of rooms) {
      const url = `${origin}/room/${encodeURIComponent(slug)}/${encodeURIComponent(rm.number)}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, width: 170 });
      cardsHtml.push(`
        <div class="card">
          <div class="hotel">${h(selectedProperty.name)}</div>
          <div class="room">${h(rm.unitName || rm.number)} · ${h(rm.type)}</div>
          <div class="qr">${svg}</div>
          <div class="cta">Scan for In-Room Digital Concierge</div>
          <div class="sub">Late Checkout · Breakfast · Transfers · Extra Towels · Housekeeping</div>
        </div>
      `);
    }
    const win = window.open("", "_blank", "width=900,height=900");
    if (!win) return;
    win.opener = null;
    win.document.write(`
      <html>
        <head>
          <title>Room QR Tent Cards — ${h(selectedProperty.name)}</title>
          <style>
            body { font-family: Inter, Arial, sans-serif; margin: 24px; color: #18392B; }
            .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
            .card { border: 2px solid #066839; border-radius: 12px; padding: 20px; text-align: center; page-break-inside: avoid; }
            .hotel { font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #066839; font-weight: 700; }
            .room { font-size: 20px; font-weight: 800; margin: 4px 0 12px; }
            .qr { display: inline-block; padding: 8px; background: #fff; border: 1px solid #d8e3dd; border-radius: 8px; }
            .cta { font-size: 14px; font-weight: 700; margin-top: 10px; color: #0F5132; }
            .sub { font-size: 11px; color: #4c5852; margin-top: 4px; }
            @media print { body { margin: 8px; } }
          </style>
        </head>
        <body>
          <div class="grid">${cardsHtml.join("")}</div>
          <script>window.onload = function(){ window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-sm text-light-on-surface">
            Accommodation &amp; Inventory Management
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage rooms, dormitory halls &amp; beds, villas, facilities, photos, rates ({currency}), and operational statuses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {rooms.length > 0 && (
            <button
              type="button"
              onClick={handlePrintRoomQrCards}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/60 text-emerald-800 bg-emerald-50/70 px-3.5 py-2 font-label text-label-md hover:bg-emerald-100/80 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">qr_code_2</span>
              Print Room QR Cards
            </button>
          )}
          {canManage && (
            <>
              <button
                type="button"
                onClick={openCreateRoomType}
                className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-surface-container-low transition-colors"
              >
                <span className="material-symbols-outlined text-[16px] text-emerald-700" aria-hidden="true">category</span>
                + Accommodation Type
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => {
                  setBulkTypeId(roomTypes[0]?.id ?? "");
                  setBulkOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-surface-container-low disabled:opacity-50 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px] text-slate-600" aria-hidden="true">layers</span>
                Bulk Generate Floor
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => openAddAccommodationModal("dormitory_hall")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-800 px-3.5 py-2 font-label text-label-md hover:bg-indigo-100 disabled:opacity-50 transition-colors shadow-2xs"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">apartment</span>
                + Dormitory Hall
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => openAddAccommodationModal("standard_room")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 text-white px-4 py-2 font-label text-label-md hover:bg-emerald-900 disabled:opacity-50 transition-colors shadow-sm"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
                Add Accommodation
              </button>
            </>
          )}
        </div>
      </div>

      {/* Overview Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-label text-slate-600">Standard Rooms</span>
            <span className="material-symbols-outlined text-[16px] text-slate-500" aria-hidden="true">bed</span>
          </div>
          <div className="mt-1 font-headline text-title-lg text-slate-900 tabular-nums">
            {computedSummary.totalStandardRooms}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/90 to-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-label text-indigo-800">Dormitory Halls</span>
            <span className="material-symbols-outlined text-[16px] text-indigo-600" aria-hidden="true">apartment</span>
          </div>
          <div className="mt-1 font-headline text-title-lg text-indigo-950 tabular-nums">
            {computedSummary.totalDormitoryHalls}
          </div>
        </div>
        <div className="rounded-xl border border-sky-200 bg-gradient-to-br from-sky-50/90 to-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-label text-sky-800">Dormitory Beds</span>
            <span className="material-symbols-outlined text-[16px] text-sky-600" aria-hidden="true">single_bed</span>
          </div>
          <div className="mt-1 font-headline text-title-lg text-sky-950 tabular-nums">
            {computedSummary.totalDormitoryBeds}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50/90 to-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-label text-amber-800">Villas</span>
            <span className="material-symbols-outlined text-[16px] text-amber-600" aria-hidden="true">villa</span>
          </div>
          <div className="mt-1 font-headline text-title-lg text-amber-950 tabular-nums">
            {computedSummary.totalVillas}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-label text-emerald-800">Available</span>
            <span className="material-symbols-outlined text-[16px] text-emerald-600" aria-hidden="true">check_circle</span>
          </div>
          <div className="mt-1 font-headline text-title-lg text-emerald-950 tabular-nums">
            {computedSummary.availableUnits}
          </div>
        </div>
        <div className="rounded-xl border border-teal-200 bg-gradient-to-br from-teal-50/90 to-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-label text-teal-800">Occupied / Res.</span>
            <span className="material-symbols-outlined text-[16px] text-teal-600" aria-hidden="true">person</span>
          </div>
          <div className="mt-1 font-headline text-title-lg text-teal-950 tabular-nums">
            {computedSummary.occupiedUnits}
          </div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-gradient-to-br from-rose-50/90 to-white dark:from-rose-950/50 dark:to-slate-900 dark:border-rose-800 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-label text-rose-800 dark:text-rose-200">Maint. / Blocked</span>
            <span className="material-symbols-outlined text-[16px] text-rose-600" aria-hidden="true">build</span>
          </div>
          <div className="mt-1 font-headline text-title-lg text-rose-950 dark:text-rose-100 tabular-nums">
            {computedSummary.maintenanceOrOooUnits}
          </div>
        </div>
      </div>

      {/* Interactive 8-Status Legend & Live Counts */}
      {tab === "rooms" && (
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest dark:bg-slate-900/90 px-4 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-label text-light-on-surface-variant">
              Live Status Filter &amp; Color Legend
            </span>
            <span className="text-[11px] text-light-on-surface-variant">
              Click any status to filter inventory
            </span>
          </div>
          <RoomStatusLegend
            counts={liveStatusCounts}
            activeFilter={statusFilter}
            onSelectFilter={(st) => {
              setStatusFilter(st);
              setRoomPage(1);
            }}
          />
        </div>
      )}

      {/* Plan Room Quota Indicator */}
      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="rounded bg-light-primary-container/60 px-2 py-0.5 font-mono text-light-on-primary-container uppercase">
            {entitlements?.packageName ?? "Active"} Plan
          </span>
          <span className="font-mono text-light-on-surface">
            Active Units: <strong>{rooms.length}</strong> /{" "}
            <strong>{unlimitedRooms ? "Unlimited" : maxRoomsCap}</strong>
          </span>
          {!unlimitedRooms && rooms.length >= maxRoomsCap && (
            <span className="text-amber-800 font-semibold">· Unit limit reached</span>
          )}
        </div>
        {!unlimitedRooms && (
          <button
            type="button"
            onClick={() => openSalesModal("Higher Room Capacity / Plan Upgrade")}
            className="font-label text-light-primary hover:underline"
          >
            Need more rooms? Talk to VORWIK Sales →
          </button>
        )}
      </div>

      {/* Primary View Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("rooms")}
            className={`px-4 py-2 rounded font-label text-label-md ${
              tab === "rooms"
                ? "bg-light-primary-container text-light-on-primary-container"
                : "text-light-on-surface-variant hover:bg-light-surface-container-low"
            }`}
          >
            Accommodation Units ({rooms.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("types")}
            className={`px-4 py-2 rounded font-label text-label-md ${
              tab === "types"
                ? "bg-light-primary-container text-light-on-primary-container"
                : "text-light-on-surface-variant hover:bg-light-surface-container-low"
            }`}
          >
            Types, Rates, Photos &amp; Facilities ({roomTypes.length})
          </button>
        </div>

        {tab === "rooms" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all", label: "All" },
                { key: "standard_room", label: "Rooms" },
                { key: "dormitories", label: "Dormitories" },
                { key: "villa", label: "Villas" },
              ] as { key: CategoryFilter; label: string }[]
            ).map((cf) => (
              <button
                key={cf.key}
                type="button"
                onClick={() => {
                  setCategoryFilter(cf.key);
                  setRoomPage(1);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-label border transition-colors ${
                  categoryFilter === cf.key
                    ? "bg-light-primary text-light-on-primary border-light-primary"
                    : "bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low"
                }`}
              >
                {cf.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {feedback && (
        <div className="rounded-md border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {errorMsg}
        </div>
      )}

      {tab === "rooms" ? (
        roomsLoading ? (
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center font-body text-body-md text-light-on-surface-variant">
            Loading live accommodation inventory...
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-10 text-center space-y-3">
            <h2 className="font-headline text-title-md text-light-on-surface">
              No accommodations configured yet for {selectedProperty.name}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md mx-auto">
              Create your Room, Dormitory, or Villa categories first, then add physical rooms, dormitory halls with beds, or standalone villas.
            </p>
            {canManage && (
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={openCreateRoomType}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
                >
                  1. Create First Category
                </button>
                {roomTypes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openAddAccommodationModal("standard_room")}
                    className="rounded border border-light-primary text-light-primary px-4 py-2 font-label text-label-md"
                  >
                    2. Add Accommodation Unit
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex flex-wrap gap-3">
                <select
                  value={floorFilter}
                  onChange={(e) => {
                    setFloorFilter(e.target.value);
                    setRoomPage(1);
                  }}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
                >
                  <option value="All Floors">All Floors ({floors.length})</option>
                  {floors.map((fl) => (
                    <option key={fl} value={String(fl)}>
                      Floor {fl}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setRoomPage(1);
                  }}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
                >
                  <option value="All">Status: All</option>
                  {OPERATIONAL_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filtered.slice((roomPage - 1) * roomPageSize, roomPage * roomPageSize).map((room) => {
                  const isSel = selected?.id === room.id;
                  const cat = (room.category || "standard_room") as AccommodationCategory;
                  const opStatus = normalizeRoomStatus(room.operationalStatus || room.occupancy);
                  const token = getRoomStatusToken(opStatus);
                  const coverSrc = resolveMediaUrl(room.primaryPhotoUrl);
                  return (
                    <div
                      key={room.id}
                      onClick={() => handleSelectRoom(room)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectRoom(room);
                        }
                      }}
                      className={`text-left rounded-xl border-2 overflow-hidden bg-white dark:bg-slate-900 transition-all cursor-pointer flex flex-col justify-between ${
                        isSel ? token.cardSelectedClass : token.cardFrameClass
                      }`}
                    >
                      {coverSrc && (
                        <div className="h-24 w-full overflow-hidden border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                          <img
                            src={coverSrc}
                            alt={room.unitName || room.number}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      {/* Status-tinted header strip */}
                      <div className={`px-4 py-3 ${token.headerTintClass}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-headline text-title-sm font-bold text-slate-900 dark:text-slate-100 block truncate">
                              {room.unitName && room.unitName !== room.number
                                ? `${room.number} · ${room.unitName}`
                                : room.number}
                            </span>
                            <span
                              className={`inline-block mt-1 rounded-full px-2 py-0.5 text-[10px] font-label ${categoryPillClass(cat)}`}
                            >
                              {CATEGORY_LABELS[cat]}
                            </span>
                          </div>
                          <RoomStatusBadge status={opStatus} size="sm" />
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-label text-label-md font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {room.type}
                            </span>
                            <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 shrink-0 tabular-nums">
                              {currency === "USD" ? "$" : `${currency} `}
                              {(room.baseRate ?? 0).toFixed(0)}
                              <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">/nt</span>
                            </span>
                          </div>
                          <div className="mt-0.5 font-body text-xs text-slate-500 dark:text-slate-400 truncate">
                            {cat === "dormitory_hall" && room.bedCount != null
                              ? isRestrictingRoomStatus(opStatus)
                                ? `0/${room.bedCount} beds ready (Hall ${opStatus}) · `
                                : `${room.availableBedCount ?? 0}/${room.bedCount} beds ready · `
                              : cat === "dormitory_bed" && room.parentHallName
                                ? `Inside ${room.parentHallName} · `
                                : room.bedroomCount && room.bedroomCount > 1
                                  ? `${room.bedroomCount} bedrooms · `
                                  : ""}
                            Floor {room.floor}
                            {room.locationLabel ? ` · ${room.locationLabel}` : ""}
                          </div>

                          {/* Mixed bed breakdown chips for Dormitory Halls */}
                          {cat === "dormitory_hall" && room.hallStatusSummary && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {ROOM_STATUSES.map((st) => {
                                const cnt = room.hallStatusSummary?.[st] ?? 0;
                                if (cnt === 0) return null;
                                return <RoomStatusBadge key={st} status={st} size="xs" prefixLabel={`${cnt} `} />;
                              })}
                            </div>
                          )}

                          {room.facilities && room.facilities.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {room.facilities.slice(0, 3).map((fac) => {
                                const fp = facilityChipProps(fac);
                                return (
                                  <span
                                    key={fac}
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${fp.cls}`}
                                  >
                                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                                      {fp.icon}
                                    </span>
                                    {fac}
                                  </span>
                                );
                              })}
                              {room.facilities.length > 3 && (
                                <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 text-[10px]">
                                  +{room.facilities.length - 3}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                          <span
                            className={`font-label font-semibold ${
                              cat === "dormitory_bed" && isRestrictingRoomStatus(room.parentHallOperationalStatus)
                                ? "text-rose-600 dark:text-rose-400"
                                : housekeepingTextColor(room.housekeeping)
                            }`}
                          >
                            {cat === "dormitory_bed" && isRestrictingRoomStatus(room.parentHallOperationalStatus)
                              ? `Hall ${normalizeRoomStatus(room.parentHallOperationalStatus)}`
                              : room.housekeeping}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailsUnitKey(room.id);
                            }}
                            className="font-label font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            {cat === "dormitory_hall" ? "Manage Beds & Photos →" : "Details & Photos →"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filtered.length > roomPageSize && (
                <div className="rounded-lg border border-light-outline-variant overflow-hidden">
                  <Pagination
                    totalItems={filtered.length}
                    currentPage={roomPage}
                    pageSize={roomPageSize}
                    onPageChange={setRoomPage}
                    onPageSizeChange={setRoomPageSize}
                    pageSizeOptions={[12, 18, 30, 60]}
                    itemLabel="units"
                  />
                </div>
              )}
            </div>

            {selected && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
                <div className={`px-5 py-4 ${getRoomStatusToken(selected.operationalStatus || selected.occupancy).inspectorHeaderClass}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="font-headline text-title-md font-bold text-slate-900 dark:text-slate-100">
                          {selected.unitName || selected.number}
                        </h2>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-label ${categoryPillClass(
                            selected.category
                          )}`}
                        >
                          {CATEGORY_LABELS[selected.category || "standard_room"]}
                        </span>
                      </div>
                      <p className="font-body text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        Code: {selected.number} · {selected.type} · Floor {selected.floor}
                        {selected.locationLabel ? ` · ${selected.locationLabel}` : ""}
                      </p>
                      {selected.parentHallName && (
                        <p className="text-xs text-indigo-700 dark:text-indigo-300 font-medium mt-0.5">
                          Parent Hall: {selected.parentHallName}
                          {isRestrictingRoomStatus(selected.parentHallOperationalStatus)
                            ? ` (${normalizeRoomStatus(selected.parentHallOperationalStatus)})`
                            : ""}
                        </p>
                      )}
                    </div>
                    <RoomStatusBadge status={selected.operationalStatus || selected.occupancy} size="sm" />
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {selected.primaryPhotoUrl && (
                    <img
                      src={resolveMediaUrl(selected.primaryPhotoUrl)}
                      alt={selected.unitName || selected.number}
                      className="w-full h-36 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                    />
                  )}

                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5 text-body-sm space-y-1">
                    <div>
                      <strong>Nightly Rate:</strong> {currency} {(selected.baseRate ?? 0).toFixed(2)} / night
                    </div>
                    <div>
                      <strong>Capacity:</strong>{" "}
                      {selected.totalCapacity ?? (selected.maxAdults ?? 2) + (selected.maxChildren ?? 0)} guests (
                      {selected.maxAdults ?? 2}A / {selected.maxChildren ?? 0}C)
                      {selected.bedConfig ? ` · ${selected.bedConfig}` : ""}
                    </div>
                    {selected.category === "dormitory_hall" && selected.bedCount != null && (
                      <div className="text-indigo-800 dark:text-indigo-300 space-y-1.5">
                        <div>
                          <strong>Dormitory Beds:</strong>{" "}
                          {isRestrictingRoomStatus(selected.operationalStatus || selected.occupancy)
                            ? `0 available / ${selected.bedCount} total (Hall ${normalizeRoomStatus(
                                selected.operationalStatus || selected.occupancy
                              )})`
                            : `${selected.availableBedCount ?? 0} available / ${selected.bedCount} total`}
                        </div>
                        {selected.hallStatusSummary && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {ROOM_STATUSES.map((st) => {
                              const cnt = selected.hallStatusSummary?.[st] ?? 0;
                              if (cnt === 0) return null;
                              return <RoomStatusBadge key={st} status={st} size="xs" prefixLabel={`${cnt} `} />;
                            })}
                          </div>
                        )}
                      </div>
                    )}
                    {selected.category === "dormitory_bed" &&
                      isRestrictingRoomStatus(selected.parentHallOperationalStatus) && (
                        <div className="text-rose-700 dark:text-rose-300 font-medium">
                          Restricted because {selected.parentHallName || "parent hall"} is{" "}
                          {normalizeRoomStatus(selected.parentHallOperationalStatus)}.
                        </div>
                      )}
                    {(selected.description || selected.details) && (
                      <div className="text-slate-600 dark:text-slate-300 pt-1">
                        {selected.description || selected.details}
                      </div>
                    )}
                  </div>

                  {normalizeRoomStatus(selected.operationalStatus || selected.occupancy) === "Inspected" && canRelease && (
                    <button
                      type="button"
                      onClick={handleReleaseToAvailable}
                      className="w-full rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white py-2 px-3 font-label text-label-sm shadow-2xs transition-colors"
                    >
                      Release Inspected Room → Available
                    </button>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailsUnitKey(selected.id)}
                      className="flex-1 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white py-2.5 px-3 font-label text-label-sm text-center shadow-2xs transition-colors"
                    >
                      {selected.category === "dormitory_hall"
                        ? "Manage Beds, Photos & Facilities"
                        : "Full Details, Photos & Facilities"}
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => openEditUnitModal(selected)}
                        className="rounded-lg border border-slate-300 dark:border-slate-600 px-3.5 py-2 font-label text-label-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        Edit
                      </button>
                    )}
                  </div>

                  {/* Operational Status Switcher */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-sm text-slate-700 dark:text-slate-200">Operational Status</span>
                      <div className="flex gap-2">
                        <select
                          value={draftOpStatus}
                          disabled={!canUpdateStatus}
                          onChange={(e) => setDraftOpStatus(e.target.value as OperationalStatus)}
                          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-body-sm"
                        >
                          {OPERATIONAL_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!canUpdateStatus}
                          onClick={handleUpdateOperationalStatus}
                          className="rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 font-label text-label-sm disabled:opacity-50 shadow-2xs transition-colors"
                        >
                          Apply
                        </button>
                      </div>
                    </label>
                    <input
                      type="text"
                      value={draftReason}
                      disabled={!canUpdateStatus}
                      onChange={(e) => setDraftReason(e.target.value)}
                      placeholder="Optional reason / remarks (required for overrides)"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                    />
                  </div>

                  {/* Housekeeping Status */}
                  <div className="space-y-1.5">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-sm text-slate-700 dark:text-slate-200">Housekeeping Readiness</span>
                      <select
                        value={draftHousekeeping}
                        disabled={!canHousekeep}
                        onChange={(e) => setDraftHousekeeping(e.target.value as HousekeepingStatus)}
                        className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-body-sm"
                      >
                        <option value="Dirty">Dirty (Needs Cleaning)</option>
                        <option value="Cleaning">Cleaning in Progress</option>
                        <option value="Inspected">Inspected (Awaiting Release)</option>
                        <option value="Clean">Clean</option>
                        <option value="Maintenance">Maintenance</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      disabled={!canHousekeep}
                      onClick={handleUpdateHousekeeping}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 py-2 font-label text-label-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
                    >
                      Save Housekeeping Status
                    </button>
                  </div>

                  {(canRelease || canHousekeep) && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBlock(null);
                          setBlockModalOpen(true);
                        }}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 py-2 px-3 font-label text-label-sm text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                      >
                        + Block Date Range (Maint. / Owner Use)
                      </button>

                      {selectedBlocks.length > 0 && (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 p-2.5 space-y-1.5">
                          <div className="text-[11px] font-label uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Scheduled Blocks ({selectedBlocks.length})
                          </div>
                          {selectedBlocks.map((blk) => (
                            <div
                              key={blk.id}
                              className="flex items-center justify-between gap-2 text-[11px] border-t border-slate-200/70 dark:border-slate-700 pt-1.5"
                            >
                              <div className="min-w-0">
                                <div className="font-mono font-semibold truncate">
                                  {blk.blockLabel} · {blk.startDate} → {blk.endDate}
                                </div>
                                <div className="text-slate-500 dark:text-slate-400 truncate">{blk.reason}</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBlock(blk);
                                  setBlockModalOpen(true);
                                }}
                                className="rounded border border-slate-300 dark:border-slate-600 px-2 py-0.5 font-label text-[10px] hover:bg-white dark:hover:bg-slate-700 shrink-0"
                              >
                                Edit / Release
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {canRelease && (
                        <button
                          type="button"
                          onClick={handleToggleOOO}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 py-2 font-label text-label-md text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          {isRestrictingRoomStatus(selected.operationalStatus || selected.occupancy)
                            ? "Unblock & Return Unit to Service"
                            : "Quick Block Unit Immediately"}
                        </button>
                      )}
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(selected)}
                          className="w-full rounded-lg border border-rose-300 text-rose-600 dark:text-rose-400 py-2 font-label text-label-sm hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                        >
                          Remove Unit from Inventory
                        </button>
                      )}
                    </div>
                  )}

                  {/* Live Audit History */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-[11px] font-label uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Recent Status Audit Log
                    </div>
                    {statusHistory.length === 0 ? (
                      <p className="text-xs text-slate-400">No status changes recorded yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {statusHistory.map((h, idx) => (
                          <div key={h.id || idx} className="text-[11px] border-b border-slate-100 dark:border-slate-800 pb-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1 flex-wrap">
                                <RoomStatusBadge status={h.previousState} size="xs" />
                                <span>→</span>
                                <RoomStatusBadge status={h.newState} size="xs" />
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {h.changedAt ? h.changedAt.slice(0, 16).replace("T", " ") : ""}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              {h.actorName || h.actorEmail || "System"}
                              {h.reason ? ` · ${h.reason}` : ""}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )
      ) : (
        /* Accommodation Categories / Room Types Tab */
        <div className="space-y-4">
          {typesLoading ? (
            <div className="p-6 text-center text-light-on-surface-variant">Loading categories...</div>
          ) : roomTypes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-10 text-center space-y-3">
              <p className="font-headline text-title-md">No accommodation categories defined yet</p>
              {canManage && (
                <button
                  type="button"
                  onClick={openCreateRoomType}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
                >
                  + Create First Category
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {roomTypes.map((rt) => {
                const cat = (rt.category || "standard_room") as AccommodationCategory;
                const cover = resolveMediaUrl(rt.primaryPhotoUrl || rt.photos?.[0]?.url);
                const topAccent =
                  cat === "dormitory_hall"
                    ? "border-t-4 border-t-indigo-500"
                    : cat === "dormitory_bed"
                      ? "border-t-4 border-t-sky-500"
                      : cat === "villa"
                        ? "border-t-4 border-t-amber-500"
                        : "border-t-4 border-t-emerald-500";
                return (
                  <div
                    key={rt.id}
                    className={`rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between gap-4 shadow-2xs ${topAccent}`}
                  >
                    {cover && (
                      <div className="h-36 w-full bg-slate-100 border-b border-slate-200 overflow-hidden">
                        <img src={cover} alt={rt.name} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-mono-sm font-semibold text-emerald-700">{rt.code}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-label ${categoryPillClass(cat)}`}>
                              {CATEGORY_LABELS[cat]}
                            </span>
                          </div>
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 font-mono text-mono-sm">
                            {rt.roomCount} units
                          </span>
                        </div>
                        <h3 className="font-headline text-title-md text-slate-900">{rt.name}</h3>
                        <p className="font-body text-body-sm text-slate-600">
                          {rt.bedConfig} · {rt.sizeSqm} m² · Max {rt.maxAdults}A / {rt.maxChildren}C
                          {cat === "villa" && (rt.bedroomCount ?? 1) > 1 ? ` · ${rt.bedroomCount} Bedrooms` : ""}
                        </p>
                        {rt.description && (
                          <p className="font-body text-body-sm text-slate-500 line-clamp-2">
                            {rt.description}
                          </p>
                        )}
                        {rt.amenities && rt.amenities.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {rt.amenities.slice(0, 5).map((a) => {
                              const fp = facilityChipProps(a);
                              return (
                                <span
                                  key={a}
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${fp.cls}`}
                                >
                                  <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                                    {fp.icon}
                                  </span>
                                  {a}
                                </span>
                              );
                            })}
                            {rt.amenities.length > 5 && (
                              <span className="rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[10px]">
                                +{rt.amenities.length - 5}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between">
                        <span className="font-mono text-title-md text-light-on-surface">
                          {currency} {rt.baseRate.toFixed(2)}
                          <span className="text-body-sm text-light-on-surface-variant">/nt</span>
                          <span className="block text-[11px] text-light-on-surface-variant">
                            Guardrail: {currency} {(rt.minRateFloor ?? 0).toFixed(0)}–{(rt.maxRateCeiling ?? 100000).toFixed(0)}
                          </span>
                        </span>
                        {canManage && (
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openEditRoomType(rt)}
                              className="font-label text-label-sm text-light-primary hover:underline"
                            >
                              Edit / Photos
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRoomType(rt)}
                              className="font-label text-label-sm text-light-error hover:underline"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Details Drawer/Modal: Photos, Facilities Override, Beds Manager & History */}
      <AccommodationDetailsModal
        unitKey={detailsUnitKey}
        allFacilities={allFacilities}
        currency={currency}
        canManage={canManage}
        onClose={() => setDetailsUnitKey(null)}
        onChanged={reloadAll}
        onFacilityCreated={reloadFacilities}
      />

      {/* Modal: Create / Edit Room Type (Category + Facilities + Multi-Photo) */}
      <Modal
        open={rtModalOpen}
        onClose={() => {
          setRtModalOpen(false);
          setEditingRoomType(null);
        }}
        title={
          editingRoomType
            ? `Edit Category — ${editingRoomType.code}`
            : "Create Accommodation Category"
        }
      >
        <form onSubmit={handleSaveRoomType} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Category Type</span>
              <select
                value={rtCategory}
                onChange={(e) => setRtCategory(e.target.value as AccommodationCategory)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="standard_room">Standard Room</option>
                <option value="dormitory_hall">Dormitory Hall (Whole)</option>
                <option value="dormitory_bed">Dormitory Bed</option>
                <option value="villa">Villa (e.g. Lighthouse Villa)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Code</span>
              <input
                required
                disabled={Boolean(editingRoomType)}
                value={rtCode}
                onChange={(e) => setRtCode(e.target.value.toUpperCase())}
                placeholder="DLX_K"
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm disabled:opacity-60 disabled:bg-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Base Rate ({currency})</span>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={rtRate}
                onChange={(e) => setRtRate(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Min Rate Floor ({currency})</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={rtFloor}
                onChange={(e) => setRtFloor(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Max Rate Ceiling ({currency})</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={rtCeiling}
                onChange={(e) => setRtCeiling(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Category Name</span>
            <input
              required
              value={rtName}
              onChange={(e) => setRtName(e.target.value)}
              placeholder={rtCategory === "villa" ? "Private Beachfront Villa" : "Deluxe Ocean King"}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-label text-label-sm">Bed Config</span>
              <input
                value={rtBed}
                onChange={(e) => setRtBed(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Max Adults</span>
              <input
                type="number"
                min="1"
                value={rtAdults}
                onChange={(e) => setRtAdults(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Max Children</span>
              <input
                type="number"
                min="0"
                value={rtChildren}
                onChange={(e) => setRtChildren(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            {rtCategory === "villa" ? (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Bedrooms</span>
                <input
                  type="number"
                  min="1"
                  value={rtBedrooms}
                  onChange={(e) => setRtBedrooms(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
            ) : (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Size (m²)</span>
                <input
                  type="number"
                  min="2"
                  value={rtSize}
                  onChange={(e) => setRtSize(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Description</span>
            <textarea
              rows={2}
              value={rtDesc}
              onChange={(e) => setRtDesc(e.target.value)}
              placeholder="Description inherited by units & shown on direct booking website..."
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          <div className="space-y-1.5 border-t border-light-outline-variant pt-3">
            <span className="font-label text-label-sm block">
              Category Facilities &amp; Amenities (inherited by all units of this type)
            </span>
            <FacilitySelector
              allFacilities={allFacilities}
              mode="type"
              selectedIds={rtFacilityIds}
              canManage={canManage}
              onChangeTypeIds={setRtFacilityIds}
              onFacilityCreated={reloadFacilities}
            />
          </div>

          {editingRoomType && (
            <div className="space-y-1.5 border-t border-light-outline-variant pt-3">
              <span className="font-label text-label-sm block">
                Category Photos (Cover, Reorder &amp; Captions)
              </span>
              <MultiPhotoManager
                photos={
                  roomTypes.find((r) => r.id === editingRoomType.id)?.photos ??
                  editingRoomType.photos ??
                  []
                }
                roomTypeId={editingRoomType.id}
                canManage={canManage}
                onChanged={reloadAll}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setRtModalOpen(false);
                setEditingRoomType(null);
              }}
              className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              {editingRoomType ? "Save Category Changes" : "Create Category"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Conditional Add Accommodation (Standard Room / Dormitory Hall / Villa) */}
      <Modal
        open={addRoomOpen}
        onClose={() => setAddRoomOpen(false)}
        title="Add Accommodation Unit"
        subtitle="Create a Standard Room, a Dormitory Hall with configurable beds, or an independent Villa"
      >
        <form onSubmit={handleCreateAccommodation} className="space-y-3">
          {/* Category Selector Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "standard_room", label: "Standard Room" },
                { id: "dormitory_hall", label: "Dormitory Hall" },
                { id: "villa", label: "Villa" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAddCategory(opt.id);
                  const matchedRt = roomTypes.find((rt) => rt.category === opt.id);
                  if (matchedRt) setNewRoomTypeId(matchedRt.id);
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-label transition-colors ${
                  addCategory === opt.id
                    ? "bg-light-primary text-light-on-primary border-light-primary"
                    : "bg-light-surface-container-low text-light-on-surface border-light-outline-variant"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">
                {addCategory === "dormitory_hall"
                  ? "Hall Code / Number *"
                  : addCategory === "villa"
                    ? "Villa Code / Number *"
                    : "Room Number / Code *"}
              </span>
              <input
                required
                value={newRoomNum}
                onChange={(e) => setNewRoomNum(e.target.value)}
                placeholder={
                  addCategory === "dormitory_hall"
                    ? "HALL-A"
                    : addCategory === "villa"
                      ? "VILLA-LH"
                      : "RM 101"
                }
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Display Name</span>
              <input
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                placeholder={
                  addCategory === "dormitory_hall"
                    ? "Dormitory Hall A"
                    : addCategory === "villa"
                      ? "Lighthouse Villa"
                      : "Standard Ocean Room"
                }
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">
                {addCategory === "dormitory_hall" ? "Whole-Hall Category *" : "Accommodation Category *"}
              </span>
              <select
                value={newRoomTypeId}
                onChange={(e) => setNewRoomTypeId(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name} ({currency} {rt.baseRate}/nt)
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Rate Override ({currency}, optional)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={newRateOverride}
                onChange={(e) => setNewRateOverride(e.target.value)}
                placeholder="Uses category base rate"
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Floor</span>
              <input
                type="number"
                required
                value={newRoomFloor}
                onChange={(e) => setNewRoomFloor(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Building / Location Wing</span>
              <input
                value={newLocationLabel}
                onChange={(e) => setNewLocationLabel(e.target.value)}
                placeholder="Main Wing / Cliffside / Garden"
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          </div>

          {addCategory === "dormitory_hall" ? (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
              <div className="text-xs font-label text-indigo-900">
                Configurable Beds Setup (can also add/edit/remove beds later)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-label">Number of Beds</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={dormBedCount}
                    onChange={(e) => setDormBedCount(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-label">Bed Prefix</span>
                  <input
                    value={dormBedPrefix}
                    onChange={(e) => setDormBedPrefix(e.target.value)}
                    placeholder="Bed A"
                    className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-label">Default Bed Type</span>
                  <input
                    value={dormBedType}
                    onChange={(e) => setDormBedType(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-label">Bed Rate ({currency})</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={dormBedRate}
                    onChange={(e) => setDormBedRate(e.target.value)}
                    placeholder="Optional"
                    className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-label">Individual Bed Category</span>
                  <select
                    value={newRoomBedTypeId}
                    onChange={(e) => setNewRoomBedTypeId(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
                  >
                    {roomTypes.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name} ({currency} {rt.baseRate}/nt)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-label">Hall Max Occupancy</span>
                  <input
                    type="number"
                    min="1"
                    value={dormMaxOccupancy}
                    onChange={(e) => setDormMaxOccupancy(e.target.value)}
                    placeholder="Auto from bed count"
                    className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Max Adults</span>
                <input
                  type="number"
                  min="1"
                  value={newMaxAdults}
                  onChange={(e) => setNewMaxAdults(e.target.value)}
                  placeholder="Default"
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Max Children</span>
                <input
                  type="number"
                  min="0"
                  value={newMaxChildren}
                  onChange={(e) => setNewMaxChildren(e.target.value)}
                  placeholder="Default"
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              {addCategory === "villa" && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Bedrooms</span>
                  <input
                    type="number"
                    min="1"
                    value={newBedroomCount}
                    onChange={(e) => setNewBedroomCount(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
              )}
              <label className={`flex flex-col gap-1 ${addCategory === "villa" ? "" : "sm:col-span-2"}`}>
                <span className="font-label text-label-sm">Bed Config</span>
                <input
                  value={newBedConfig}
                  onChange={(e) => setNewBedConfig(e.target.value)}
                  placeholder="King + 2 Singles"
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                />
              </label>
            </div>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Description</span>
            <textarea
              rows={2}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Optional unit description..."
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          {addCategory !== "dormitory_hall" && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Internal Notes (optional)</span>
              <input
                value={newRoomDetails}
                onChange={(e) => setNewRoomDetails(e.target.value)}
                placeholder="Corner view · Ground floor access"
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          )}

          <div className="space-y-1 border-t border-light-outline-variant pt-2">
            <span className="font-label text-label-sm block">Unit-Specific Extra Facilities (optional)</span>
            <FacilitySelector
              allFacilities={allFacilities}
              mode="type"
              selectedIds={newFacIds}
              canManage={canManage}
              onChangeTypeIds={setNewFacIds}
              onFacilityCreated={reloadFacilities}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddRoomOpen(false)}
              className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              Create{" "}
              {addCategory === "dormitory_hall"
                ? "Dormitory Hall"
                : addCategory === "villa"
                  ? "Villa"
                  : "Room"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Edit Existing Accommodation Unit */}
      <Modal
        open={editUnitOpen}
        onClose={() => {
          setEditUnitOpen(false);
          setEditingUnit(null);
        }}
        title={editingUnit ? `Edit Unit — ${editingUnit.number}` : "Edit Unit"}
      >
        <form onSubmit={handleSaveUnitEdit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Unit Code / Number</span>
              <input
                required
                value={euNumber}
                onChange={(e) => setEuNumber(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Unit Display Name</span>
              <input
                value={euName}
                onChange={(e) => setEuName(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Category Type</span>
              <select
                value={euTypeId}
                onChange={(e) => setEuTypeId(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Nightly Rate Override ({currency})</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={euRateOverride}
                onChange={(e) => setEuRateOverride(e.target.value)}
                placeholder="Category default"
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Floor</span>
              <input
                type="number"
                value={euFloor}
                onChange={(e) => setEuFloor(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Max Adults</span>
              <input
                type="number"
                min="1"
                value={euAdults}
                onChange={(e) => setEuAdults(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Max Children</span>
              <input
                type="number"
                min="0"
                value={euChildren}
                onChange={(e) => setEuChildren(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Bedrooms</span>
              <input
                type="number"
                min="1"
                value={euBedrooms}
                onChange={(e) => setEuBedrooms(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Location / Wing</span>
              <input
                value={euLocation}
                onChange={(e) => setEuLocation(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Bed Config</span>
              <input
                value={euBedConfig}
                onChange={(e) => setEuBedConfig(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Description</span>
            <textarea
              rows={2}
              value={euDesc}
              onChange={(e) => setEuDesc(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Notes</span>
            <input
              value={euDetails}
              onChange={(e) => setEuDetails(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setEditUnitOpen(false);
                setEditingUnit(null);
              }}
              className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              Save Unit Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Bulk Generate Floor */}
      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title="Bulk Generate Rooms">
        <form onSubmit={handleBulkCreate} className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Room Type</span>
            <select
              value={bulkTypeId}
              onChange={(e) => setBulkTypeId(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name} ({currency} {rt.baseRate}/nt)
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Floor</span>
              <input
                type="number"
                required
                value={bulkFloor}
                onChange={(e) => setBulkFloor(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Prefix</span>
              <input
                value={bulkPrefix}
                onChange={(e) => setBulkPrefix(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Start #</span>
              <input
                type="number"
                min="1"
                required
                value={bulkStart}
                onChange={(e) => setBulkStart(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Count (1–100)</span>
              <input
                type="number"
                min="1"
                max="100"
                required
                value={bulkCount}
                onChange={(e) => setBulkCount(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              Generate {bulkCount} Rooms
            </button>
          </div>
        </form>
      </Modal>

      <RoomBlockModal
        open={blockModalOpen}
        onClose={() => {
          setBlockModalOpen(false);
          setEditingBlock(null);
        }}
        onSaved={reloadAll}
        propertyId={activeProperty?.uuid}
        rooms={rooms}
        initialRoomNumber={selected?.number}
        editingBlock={editingBlock}
        canOwnerBlock={canRelease}
      />
    </div>
  );
}
