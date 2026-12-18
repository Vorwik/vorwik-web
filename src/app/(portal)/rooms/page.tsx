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
import {
  CATEGORY_LABELS,
  OPERATIONAL_STATUS_OPTIONS,
  type AccommodationCategory,
  type AccommodationSummary,
  type FacilityItem,
  type HousekeepingStatus,
  type LiveAccommodation,
  type OperationalStatus,
  type RoomTypeItem,
  resolveMediaUrl,
} from "@/lib/accommodationTypes";
import { apiFetch, isPlanUpgradeError } from "@/lib/api";
import { escapeHtml } from "@/lib/html";

type CategoryFilter = "all" | "standard_room" | "dormitories" | "villa";

function operationalBadgeClass(status: string) {
  switch (status) {
    case "Occupied":
      return "bg-emerald-100 text-emerald-900 border border-emerald-200";
    case "Reserved":
      return "bg-indigo-100 text-indigo-900 border border-indigo-200";
    case "Cleaning":
      return "bg-amber-100 text-amber-900 border border-amber-200";
    case "Maintenance":
    case "Out of Order":
      return "bg-red-100 text-red-900 border border-red-200";
    default:
      return "bg-light-primary-container text-light-on-primary-container";
  }
}

function categoryPillClass(cat?: AccommodationCategory) {
  switch (cat) {
    case "dormitory_hall":
      return "bg-indigo-50 text-indigo-800 border border-indigo-200";
    case "dormitory_bed":
      return "bg-sky-50 text-sky-800 border border-sky-200";
    case "villa":
      return "bg-amber-50 text-amber-900 border border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}

function housekeepingTextColor(status: HousekeepingStatus) {
  switch (status) {
    case "Inspected":
    case "Clean":
      return "text-success";
    case "Dirty":
    case "Cleaning":
      return "text-warning";
    case "Maintenance":
      return "text-light-error";
  }
}

export default function RoomsPage() {
  const { globalSearch, selectedProperty, openSalesModal } = useAppContext();
  const { hasPermission, reloadProperties, entitlements } = useBackend();
  const canManage = hasPermission("rooms:manage");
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

  const reloadAll = async () => {
    await Promise.all([
      reloadRooms(),
      reloadRoomTypes(),
      reloadFacilities(),
      reloadSummary(),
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
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Full Accommodation Details Drawer / Modal
  const [detailsUnitKey, setDetailsUnitKey] = useState<string | null>(null);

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

  const computedSummary = useMemo(() => {
    if (summary) return summary;
    const std = rooms.filter((r) => (r.category || "standard_room") === "standard_room").length;
    const halls = rooms.filter((r) => r.category === "dormitory_hall").length;
    const beds = rooms.filter((r) => r.category === "dormitory_bed").length;
    const villas = rooms.filter((r) => r.category === "villa").length;
    const avail = rooms.filter((r) => (r.operationalStatus || r.occupancy) === "Available").length;
    const occ = rooms.filter((r) => ["Occupied", "Reserved"].includes(r.operationalStatus || r.occupancy)).length;
    const ooo = rooms.filter((r) => ["Maintenance", "Out of Order"].includes(r.operationalStatus || r.occupancy)).length;
    return {
      totalStandardRooms: std,
      totalDormitoryHalls: halls,
      totalDormitoryBeds: beds,
      totalVillas: villas,
      availableUnits: avail,
      occupiedUnits: occ,
      maintenanceOrOooUnits: ooo,
      totalUnits: rooms.length,
    };
  }, [summary, rooms]);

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
        const op = r.operationalStatus || r.occupancy;
        if (op !== statusFilter && r.occupancy !== statusFilter) return false;
      }
      return true;
    });
  }, [rooms, categoryFilter, globalSearch, floorFilter, statusFilter]);

  const selected = rooms.find((r) => r.id === selectedId) ?? filtered[0] ?? null;

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSelectRoom = (room: LiveAccommodation) => {
    setSelectedId(room.id);
    setDraftHousekeeping(room.housekeeping);
    setDraftOpStatus((room.operationalStatus || room.occupancy || "Available") as OperationalStatus);
  };

  const handleUpdateHousekeeping = async () => {
    if (!selected) return;
    try {
      await apiFetch(`/rooms/${selected.id}/housekeeping`, {
        method: "PATCH",
        body: JSON.stringify({ housekeeping: draftHousekeeping }),
      });
      await reloadAll();
      notify(`Updated ${selected.number} housekeeping to ${draftHousekeeping}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update room");
    }
  };

  const handleUpdateOperationalStatus = async () => {
    if (!selected) return;
    try {
      await apiFetch(`/rooms/${selected.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ operationalStatus: draftOpStatus }),
      });
      await reloadAll();
      notify(`Updated ${selected.number} operational status to ${draftOpStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update operational status");
    }
  };

  const handleToggleOOO = async () => {
    if (!selected) return;
    try {
      const res = await apiFetch<{ occupancy: string; housekeeping: HousekeepingStatus }>(
        `/rooms/${selected.id}/toggle-ooo`,
        { method: "POST" }
      );
      setDraftHousekeeping(res.housekeeping);
      await reloadAll();
      notify(`${selected.number} is now ${res.occupancy}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to toggle Out of Order");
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
              className="rounded border border-light-primary text-light-primary bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-primary-container/30"
            >
              Print Room QR Cards
            </button>
          )}
          {canManage && (
            <>
              <button
                type="button"
                onClick={openCreateRoomType}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-surface-container-low"
              >
                + Accommodation Type
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => {
                  setBulkTypeId(roomTypes[0]?.id ?? "");
                  setBulkOpen(true);
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-surface-container-low disabled:opacity-50"
              >
                Bulk Generate Floor
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => openAddAccommodationModal("dormitory_hall")}
                className="rounded border border-indigo-300 bg-indigo-50 text-indigo-900 px-3.5 py-2 font-label text-label-md hover:bg-indigo-100 disabled:opacity-50"
              >
                + Dormitory Hall
              </button>
              <button
                type="button"
                disabled={roomTypes.length === 0}
                onClick={() => openAddAccommodationModal("standard_room")}
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md hover:opacity-95 disabled:opacity-50"
              >
                + Add Accommodation
              </button>
            </>
          )}
        </div>
      </div>

      {/* Overview Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3">
          <div className="text-[11px] font-label text-light-on-surface-variant">Standard Rooms</div>
          <div className="font-headline text-title-lg text-light-on-surface tabular-nums">
            {computedSummary.totalStandardRooms}
          </div>
        </div>
        <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
          <div className="text-[11px] font-label text-indigo-800">Dormitory Halls</div>
          <div className="font-headline text-title-lg text-indigo-950 tabular-nums">
            {computedSummary.totalDormitoryHalls}
          </div>
        </div>
        <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-3">
          <div className="text-[11px] font-label text-sky-800">Dormitory Beds</div>
          <div className="font-headline text-title-lg text-sky-950 tabular-nums">
            {computedSummary.totalDormitoryBeds}
          </div>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
          <div className="text-[11px] font-label text-amber-800">Villas</div>
          <div className="font-headline text-title-lg text-amber-950 tabular-nums">
            {computedSummary.totalVillas}
          </div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
          <div className="text-[11px] font-label text-emerald-800">Available</div>
          <div className="font-headline text-title-lg text-emerald-950 tabular-nums">
            {computedSummary.availableUnits}
          </div>
        </div>
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3">
          <div className="text-[11px] font-label text-light-on-surface-variant">Occupied / Reserved</div>
          <div className="font-headline text-title-lg text-light-on-surface tabular-nums">
            {computedSummary.occupiedUnits}
          </div>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50/40 p-3">
          <div className="text-[11px] font-label text-red-800">Maint. / OOO</div>
          <div className="font-headline text-title-lg text-red-950 tabular-nums">
            {computedSummary.maintenanceOrOooUnits}
          </div>
        </div>
      </div>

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
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-4">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.slice((roomPage - 1) * roomPageSize, roomPage * roomPageSize).map((room) => {
                  const isSel = selected?.id === room.id;
                  const cat = (room.category || "standard_room") as AccommodationCategory;
                  const opStatus = room.operationalStatus || room.occupancy || "Available";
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
                      className={`text-left rounded-lg border overflow-hidden bg-light-surface-container-lowest transition-all cursor-pointer ${
                        isSel
                          ? "border-light-primary ring-1 ring-light-primary"
                          : "border-light-outline-variant hover:border-light-outline"
                      }`}
                    >
                      {coverSrc && (
                        <div className="h-24 w-full overflow-hidden border-b border-light-outline-variant bg-slate-100">
                          <img
                            src={coverSrc}
                            alt={room.unitName || room.number}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-mono text-mono-md font-semibold text-light-on-surface block truncate">
                              {room.unitName && room.unitName !== room.number
                                ? `${room.number} · ${room.unitName}`
                                : room.number}
                            </span>
                            <span
                              className={`inline-block mt-1 rounded px-1.5 py-0.5 text-[10px] font-label ${categoryPillClass(cat)}`}
                            >
                              {CATEGORY_LABELS[cat]}
                            </span>
                          </div>
                          <span
                            className={`rounded px-2 py-0.5 font-label text-label-sm shrink-0 ${operationalBadgeClass(
                              opStatus
                            )}`}
                          >
                            {opStatus}
                          </span>
                        </div>

                        <div className="mt-2 font-label text-label-md text-light-on-surface truncate">
                          {room.type}
                        </div>
                        <div className="font-body text-body-sm text-light-on-surface-variant truncate">
                          {cat === "dormitory_hall" && room.bedCount != null
                            ? `${room.availableBedCount ?? 0}/${room.bedCount} beds ready · `
                            : cat === "dormitory_bed" && room.parentHallName
                              ? `Inside ${room.parentHallName} · `
                              : room.bedroomCount && room.bedroomCount > 1
                                ? `${room.bedroomCount} bedrooms · `
                                : ""}
                          Floor {room.floor} · {currency} {(room.baseRate ?? 0).toFixed(2)}/nt
                        </div>

                        {room.facilities && room.facilities.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {room.facilities.slice(0, 3).map((fac) => (
                              <span
                                key={fac}
                                className="rounded bg-slate-100 text-slate-600 px-1.5 py-0.5 text-[10px]"
                              >
                                {fac}
                              </span>
                            ))}
                            {room.facilities.length > 3 && (
                              <span className="text-[10px] text-slate-400">
                                +{room.facilities.length - 3}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="mt-3 pt-2 border-t border-light-outline-variant flex items-center justify-between text-body-sm">
                          <span className={`font-label ${housekeepingTextColor(room.housekeeping)}`}>
                            {room.housekeeping}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailsUnitKey(room.id);
                            }}
                            className="text-xs font-label text-light-primary hover:underline"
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
              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4 h-fit">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="font-headline text-title-md text-light-on-surface">
                        {selected.unitName || selected.number}
                      </h2>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-label ${categoryPillClass(
                          selected.category
                        )}`}
                      >
                        {CATEGORY_LABELS[selected.category || "standard_room"]}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Code: {selected.number} · {selected.type} · Floor {selected.floor}
                      {selected.locationLabel ? ` · ${selected.locationLabel}` : ""}
                    </p>
                    {selected.parentHallName && (
                      <p className="text-xs text-indigo-700 font-medium mt-0.5">
                        Parent Hall: {selected.parentHallName}
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded px-2.5 py-1 font-label text-label-sm shrink-0 ${operationalBadgeClass(
                      selected.operationalStatus || selected.occupancy
                    )}`}
                  >
                    {selected.operationalStatus || selected.occupancy}
                  </span>
                </div>

                {selected.primaryPhotoUrl && (
                  <img
                    src={resolveMediaUrl(selected.primaryPhotoUrl)}
                    alt={selected.unitName || selected.number}
                    className="w-full h-36 object-cover rounded-lg border border-light-outline-variant"
                  />
                )}

                <div className="rounded bg-light-surface-container-low p-3 text-body-sm space-y-1">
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
                    <div>
                      <strong>Dormitory Beds:</strong> {selected.availableBedCount ?? 0} available /{" "}
                      {selected.bedCount} total
                    </div>
                  )}
                  {(selected.description || selected.details) && (
                    <div className="text-light-on-surface-variant pt-1">
                      {selected.description || selected.details}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailsUnitKey(selected.id)}
                    className="flex-1 rounded bg-light-primary text-light-on-primary py-2 px-3 font-label text-label-sm text-center"
                  >
                    {selected.category === "dormitory_hall"
                      ? "Manage Beds, Photos & Facilities"
                      : "Full Details, Photos & Facilities"}
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openEditUnitModal(selected)}
                      className="rounded border border-light-outline-variant px-3 py-2 font-label text-label-sm hover:bg-light-surface-container-low"
                    >
                      Edit
                    </button>
                  )}
                </div>

                {/* Operational Status Switcher */}
                <div className="space-y-1.5 pt-2 border-t border-light-outline-variant">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm">Operational Status</span>
                    <div className="flex gap-2">
                      <select
                        value={draftOpStatus}
                        onChange={(e) => setDraftOpStatus(e.target.value as OperationalStatus)}
                        className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
                      >
                        {OPERATIONAL_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={handleUpdateOperationalStatus}
                        className="rounded border border-light-primary text-light-primary px-3 py-2 font-label text-label-sm hover:bg-light-primary-container/20 disabled:opacity-50"
                      >
                        Apply
                      </button>
                    </div>
                  </label>
                </div>

                {/* Housekeeping Status */}
                <div className="space-y-1.5">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm">Housekeeping Readiness</span>
                    <select
                      value={draftHousekeeping}
                      onChange={(e) => setDraftHousekeeping(e.target.value as HousekeepingStatus)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
                    >
                      <option value="Inspected">Inspected (Ready for Check-In)</option>
                      <option value="Clean">Clean</option>
                      <option value="Cleaning">Cleaning in Progress</option>
                      <option value="Dirty">Dirty</option>
                      <option value="Maintenance">Maintenance</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={handleUpdateHousekeeping}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-low py-2 font-label text-label-sm hover:bg-light-surface-container"
                  >
                    Save Housekeeping Status
                  </button>
                </div>

                {canManage && (
                  <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleToggleOOO}
                      className="w-full rounded border border-light-outline-variant py-2 font-label text-label-md hover:bg-light-surface-container-low"
                    >
                      {selected.occupancy === "Out of Order"
                        ? "Return Unit to Service"
                        : "Mark Out of Order (OOO)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRoom(selected)}
                      className="w-full rounded border border-light-error/40 text-light-error py-2 font-label text-label-sm hover:bg-light-error-container/40"
                    >
                      Remove Unit from Inventory
                    </button>
                  </div>
                )}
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
                return (
                  <div
                    key={rt.id}
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden flex flex-col justify-between gap-4"
                  >
                    {cover && (
                      <div className="h-36 w-full bg-slate-100 border-b border-light-outline-variant overflow-hidden">
                        <img src={cover} alt={rt.name} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-mono-sm text-light-primary">{rt.code}</span>
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-label ${categoryPillClass(cat)}`}>
                              {CATEGORY_LABELS[cat]}
                            </span>
                          </div>
                          <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-2 py-0.5 font-mono text-mono-sm">
                            {rt.roomCount} units
                          </span>
                        </div>
                        <h3 className="font-headline text-title-md text-light-on-surface">{rt.name}</h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {rt.bedConfig} · {rt.sizeSqm} m² · Max {rt.maxAdults}A / {rt.maxChildren}C
                          {cat === "villa" && (rt.bedroomCount ?? 1) > 1 ? ` · ${rt.bedroomCount} Bedrooms` : ""}
                        </p>
                        {rt.description && (
                          <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                            {rt.description}
                          </p>
                        )}
                        {rt.amenities && rt.amenities.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {rt.amenities.slice(0, 5).map((a) => (
                              <span
                                key={a}
                                className="rounded bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px]"
                              >
                                {a}
                              </span>
                            ))}
                            {rt.amenities.length > 5 && (
                              <span className="text-[10px] text-slate-400">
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
    </div>
  );
}
