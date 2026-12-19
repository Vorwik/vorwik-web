"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { RoomPicker } from "@/components/RoomPicker";
import { apiFetch } from "@/lib/api";

interface LostFoundItem {
  id: string;
  itemCode: string;
  itemName: string;
  category: string;
  isValuable: boolean;
  description: string;
  locationFound: string;
  storageLocation: string;
  roomNumber: string;
  reservationCode: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  foundBy: string;
  foundAt: string | null;
  retentionUntil: string | null;
  daysUntilExpiry: number | null;
  isRetentionOverdue: boolean;
  status: "stored" | "contacted" | "claimed" | "shipped" | "donated" | "disposed" | string;
  contactedAt: string | null;
  contactedBy: string;
  claimedBy: string;
  claimedAt: string | null;
  claimantIdType: string;
  claimantIdNumber: string;
  handoverMethod: string;
  trackingNumber: string;
  shippingAddress: string;
  handoverBy: string;
  disposedBy: string;
  disposedAt: string | null;
  disposalReason: string;
  photoUrl: string;
  notes: string;
  createdAt: string | null;
  updatedAt: string | null;
}

interface LostFoundSummary {
  total: number;
  stored: number;
  contacted: number;
  activeCustody: number;
  claimed: number;
  shipped: number;
  donated: number;
  disposed: number;
  valuablesInCustody: number;
  overdueRetention: number;
}

interface CustodyEvent {
  id: string;
  eventType: string;
  fromStatus: string;
  toStatus: string;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  notes: string;
  createdAt: string | null;
}

const CATEGORIES = [
  "Electronics",
  "Documents / ID",
  "Jewelry / Valuables",
  "Clothing & Accessories",
  "Keys / Cards",
  "Luggage / Bags",
  "Cash / Cards",
  "Other",
];

const VALUABLE_CATS = new Set([
  "Electronics",
  "Documents / ID",
  "Jewelry / Valuables",
  "Cash / Cards",
]);

const STORAGE_BINS = [
  "Front Desk Safety Vault",
  "Front Desk Lost & Found Cabinet",
  "Housekeeping Linen Storage Bin",
  "Security / Duty Manager Safe",
  "Concierge Bell Desk Cage",
];

const EMPTY_SUMMARY: LostFoundSummary = {
  total: 0,
  stored: 0,
  contacted: 0,
  activeCustody: 0,
  claimed: 0,
  shipped: 0,
  donated: 0,
  disposed: 0,
  valuablesInCustody: 0,
  overdueRetention: 0,
};

function lfStatusStyle(status: string) {
  switch (status) {
    case "stored":
      return {
        label: "Stored",
        badge: "bg-amber-100 text-amber-800 border-amber-200",
        dot: "bg-amber-600",
      };
    case "contacted":
      return {
        label: "Contacted",
        badge: "bg-blue-100 text-blue-800 border-blue-200",
        dot: "bg-blue-600",
      };
    case "claimed":
      return {
        label: "Claimed",
        badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
        dot: "bg-emerald-600",
      };
    case "shipped":
      return {
        label: "Shipped",
        badge: "bg-teal-100 text-teal-800 border-teal-200",
        dot: "bg-teal-600",
      };
    case "donated":
      return {
        label: "Donated",
        badge: "bg-slate-200 text-slate-700 border-slate-300",
        dot: "bg-slate-600",
      };
    case "disposed":
      return {
        label: "Disposed",
        badge: "bg-rose-100 text-rose-800 border-rose-200",
        dot: "bg-rose-600",
      };
    default:
      return {
        label: status,
        badge: "bg-slate-100 text-slate-700 border-slate-200",
        dot: "bg-slate-500",
      };
  }
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function fmtDateOnly(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function LostAndFoundPage() {
  const { globalSearch } = useAppContext();
  const { activeProperty } = useBackend();
  const {
    data: items,
    loading,
    reload: reloadItems,
  } = useServiceData<LostFoundItem[]>("/front-desk/lost-found", []);
  const {
    data: summary,
    reload: reloadSummary,
  } = useServiceData<LostFoundSummary>("/front-desk/lost-found/summary", EMPTY_SUMMARY);

  const [statusTab, setStatusTab] = useState<string>("active");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [valuableOnly, setValuableOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [history, setHistory] = useState<CustodyEvent[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Create Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [cItemName, setCItemName] = useState("");
  const [cCategory, setCCategory] = useState("Electronics");
  const [cIsValuable, setCIsValuable] = useState(true);
  const [cStorageLoc, setCStorageLoc] = useState("Front Desk Safety Vault");
  const [cRoomNumber, setCRoomNumber] = useState("");
  const [cResCode, setCResCode] = useState("");
  const [cGuestName, setCGuestName] = useState("");
  const [cGuestEmail, setCGuestEmail] = useState("");
  const [cGuestPhone, setCGuestPhone] = useState("");
  const [cLocationFound, setCLocationFound] = useState("");
  const [cFoundBy, setCFoundBy] = useState("");
  const [cRetentionDays, setCRetentionDays] = useState("180");
  const [cDescription, setCDescription] = useState("");
  const [cNotes, setCNotes] = useState("");
  const [cPhotoUrl, setCPhotoUrl] = useState("");

  // Notify Guest Modal state
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [nChannel, setNChannel] = useState<"Email" | "WhatsApp" | "Phone">("Email");
  const [nEmail, setNEmail] = useState("");
  const [nPhone, setNPhone] = useState("");
  const [nMessage, setNMessage] = useState("");

  // Claim / Ship Modal state
  const [claimOpen, setClaimOpen] = useState(false);
  const [clMethod, setClMethod] = useState<"In-Person Pickup" | "Courier / Postal">("In-Person Pickup");
  const [clBy, setClBy] = useState("");
  const [clIdType, setClIdType] = useState("Passport");
  const [clIdNumber, setClIdNumber] = useState("");
  const [clTracking, setClTracking] = useState("");
  const [clAddress, setClAddress] = useState("");
  const [clNotes, setClNotes] = useState("");

  // Dispose / Donate Modal state
  const [disposeOpen, setDisposeOpen] = useState(false);
  const [dDisposition, setDDisposition] = useState<"disposed" | "donated">("disposed");
  const [dReason, setDReason] = useState("Retention period expired without guest claim");
  const [dNotes, setDNotes] = useState("");

  // Move Storage Bin inline state
  const [moveBin, setMoveBin] = useState("");

  const refreshAll = useCallback(async () => {
    await Promise.all([reloadItems(), reloadSummary()]);
  }, [reloadItems, reloadSummary]);

  const filteredItems = useMemo(() => {
    const q = (localSearch || globalSearch || "").trim().toLowerCase();
    return items.filter((it) => {
      if (statusTab === "active" && !["stored", "contacted"].includes(it.status)) return false;
      if (statusTab === "closed_disposal" && !["donated", "disposed"].includes(it.status)) return false;
      if (!["all", "active", "closed_disposal"].includes(statusTab) && it.status !== statusTab) {
        return false;
      }
      if (categoryFilter !== "all" && it.category !== categoryFilter) return false;
      if (valuableOnly && !it.isValuable) return false;
      if (overdueOnly && !it.isRetentionOverdue) return false;
      if (!q) return true;
      return (
        it.itemCode.toLowerCase().includes(q) ||
        it.itemName.toLowerCase().includes(q) ||
        it.roomNumber.toLowerCase().includes(q) ||
        it.guestName.toLowerCase().includes(q) ||
        it.reservationCode.toLowerCase().includes(q) ||
        it.storageLocation.toLowerCase().includes(q) ||
        it.locationFound.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q)
      );
    });
  }, [items, statusTab, categoryFilter, valuableOnly, overdueOnly, localSearch, globalSearch]);

  const selectedItem = useMemo(() => {
    if (!filteredItems.length) return items.find((i) => i.id === selectedId) ?? null;
    return filteredItems.find((i) => i.id === selectedId) ?? filteredItems[0];
  }, [filteredItems, items, selectedId]);

  useEffect(() => {
    if (!selectedItem) {
      setHistory([]);
      return;
    }
    setMoveBin(selectedItem.storageLocation);
    let cancelled = false;
    setHistoryLoading(true);
    apiFetch<{ events: CustodyEvent[] }>(`/front-desk/lost-found/${selectedItem.id}/history`)
      .then((res) => {
        if (!cancelled) setHistory(res?.events ?? []);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedItem]);

  const reloadHistory = async (itemId: string) => {
    try {
      const res = await apiFetch<{ events: CustodyEvent[] }>(`/front-desk/lost-found/${itemId}/history`);
      setHistory(res?.events ?? []);
    } catch {
      // ignore non-critical reload error
    }
  };

  const handleCategoryChange = (cat: string) => {
    setCCategory(cat);
    const valuable = VALUABLE_CATS.has(cat);
    setCIsValuable(valuable);
    setCStorageLoc(valuable ? "Front Desk Safety Vault" : "Front Desk Lost & Found Cabinet");
    setCRetentionDays(valuable ? "180" : "90");
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_200_000) {
      setBanner({ kind: "err", text: "Photo must be under 1.2 MB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cItemName.trim()) return;
    setBusyAction(true);
    setBanner(null);
    try {
      const created = await apiFetch<{
        id: string;
        itemCode: string;
        guestName?: string;
        reservationCode?: string;
      }>("/front-desk/lost-found", {
        method: "POST",
        body: JSON.stringify({
          propertyId: activeProperty?.uuid,
          itemName: cItemName.trim(),
          category: cCategory,
          isValuable: cIsValuable,
          storageLocation: cStorageLoc.trim(),
          roomNumber: cRoomNumber.trim(),
          reservationCode: cResCode.trim(),
          guestName: cGuestName.trim(),
          guestEmail: cGuestEmail.trim(),
          guestPhone: cGuestPhone.trim(),
          locationFound: cLocationFound.trim(),
          foundBy: cFoundBy.trim(),
          retentionDays: Number(cRetentionDays) || 90,
          description: cDescription.trim(),
          notes: cNotes.trim(),
          photoUrl: cPhotoUrl,
        }),
      });
      await refreshAll();
      setSelectedId(created.id);
      setCreateOpen(false);
      setCItemName("");
      setCRoomNumber("");
      setCResCode("");
      setCGuestName("");
      setCGuestEmail("");
      setCGuestPhone("");
      setCLocationFound("");
      setCFoundBy("");
      setCDescription("");
      setCNotes("");
      setCPhotoUrl("");
      const matchMsg = created.guestName
        ? ` — Auto-matched to ${created.guestName}${created.reservationCode ? ` (${created.reservationCode})` : ""}`
        : "";
      setBanner({ kind: "ok", text: `Logged ${created.itemCode} in ${cStorageLoc}${matchMsg}.` });
    } catch (err: unknown) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Failed to log item." });
    } finally {
      setBusyAction(false);
    }
  };

  const openNotifyModal = (it: LostFoundItem) => {
    setNEmail(it.guestEmail || "");
    setNPhone(it.guestPhone || "");
    setNChannel(it.guestEmail ? "Email" : it.guestPhone ? "WhatsApp" : "Phone");
    setNMessage(
      `Dear ${it.guestName || "Guest"}, our team found "${it.itemName}" (${it.itemCode})${
        it.roomNumber ? ` in Room ${it.roomNumber}` : ""
      }. Please contact Front Desk to arrange collection or courier delivery.`
    );
    setNotifyOpen(true);
  };

  const submitNotify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setBusyAction(true);
    setBanner(null);
    try {
      await apiFetch(`/front-desk/lost-found/${selectedItem.id}/notify-guest`, {
        method: "POST",
        body: JSON.stringify({
          channel: nChannel,
          guestEmail: nEmail.trim(),
          guestPhone: nPhone.trim(),
          message: nMessage.trim(),
        }),
      });
      await Promise.all([refreshAll(), reloadHistory(selectedItem.id)]);
      setNotifyOpen(false);
      setBanner({ kind: "ok", text: `Guest outreach recorded (${nChannel}) for ${selectedItem.itemCode}.` });
    } catch (err: unknown) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Failed to notify guest." });
    } finally {
      setBusyAction(false);
    }
  };

  const openClaimModal = (it: LostFoundItem) => {
    setClMethod("In-Person Pickup");
    setClBy(it.guestName || "");
    setClIdType("Passport");
    setClIdNumber("");
    setClTracking("");
    setClAddress("");
    setClNotes("");
    setClaimOpen(true);
  };

  const submitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !clBy.trim()) return;
    setBusyAction(true);
    setBanner(null);
    try {
      await apiFetch(`/front-desk/lost-found/${selectedItem.id}/claim`, {
        method: "POST",
        body: JSON.stringify({
          handoverMethod: clMethod,
          claimedBy: clBy.trim(),
          claimantIdType: clIdType,
          claimantIdNumber: clIdNumber.trim(),
          trackingNumber: clTracking.trim(),
          shippingAddress: clAddress.trim(),
          notes: clNotes.trim(),
        }),
      });
      await Promise.all([refreshAll(), reloadHistory(selectedItem.id)]);
      setClaimOpen(false);
      setBanner({
        kind: "ok",
        text: `${selectedItem.itemCode} marked as ${clMethod === "Courier / Postal" ? "Shipped" : "Claimed"} (${clBy.trim()}).`,
      });
    } catch (err: unknown) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Handover failed." });
    } finally {
      setBusyAction(false);
    }
  };

  const submitDispose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !dReason.trim()) return;
    setBusyAction(true);
    setBanner(null);
    try {
      await apiFetch(`/front-desk/lost-found/${selectedItem.id}/dispose`, {
        method: "POST",
        body: JSON.stringify({
          disposition: dDisposition,
          reason: dReason.trim(),
          notes: dNotes.trim(),
        }),
      });
      await Promise.all([refreshAll(), reloadHistory(selectedItem.id)]);
      setDisposeOpen(false);
      setDNotes("");
      setBanner({ kind: "ok", text: `${selectedItem.itemCode} closed as ${dDisposition}.` });
    } catch (err: unknown) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Disposal failed." });
    } finally {
      setBusyAction(false);
    }
  };

  const saveStorageBinMove = async () => {
    if (!selectedItem || !moveBin.trim() || moveBin.trim() === selectedItem.storageLocation) return;
    setBusyAction(true);
    try {
      await apiFetch(`/front-desk/lost-found/${selectedItem.id}`, {
        method: "PATCH",
        body: JSON.stringify({ storageLocation: moveBin.trim() }),
      });
      await Promise.all([refreshAll(), reloadHistory(selectedItem.id)]);
      setBanner({ kind: "ok", text: `Updated storage bin for ${selectedItem.itemCode}.` });
    } catch (err: unknown) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Could not move bin." });
    } finally {
      setBusyAction(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      "Item Code",
      "Item Name",
      "Category",
      "Valuable",
      "Status",
      "Room",
      "Location Found",
      "Storage Bin",
      "Reservation",
      "Guest Name",
      "Guest Email",
      "Guest Phone",
      "Found By",
      "Retention Until",
      "Claimed/Disposed By",
      "Handover Method",
      "Tracking #",
    ];
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filteredItems.map((i) =>
      [
        i.itemCode,
        i.itemName,
        i.category,
        i.isValuable ? "YES" : "NO",
        i.status,
        i.roomNumber,
        i.locationFound,
        i.storageLocation,
        i.reservationCode,
        i.guestName,
        i.guestEmail,
        i.guestPhone,
        i.foundBy,
        i.retentionUntil ?? "",
        i.claimedBy || i.disposedBy,
        i.handoverMethod,
        i.trackingNumber,
      ]
        .map(escape)
        .join(",")
    );
    const csv = [headers.map(escape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lost-and-found-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printReceipt = (it: LostFoundItem) => {
    const win = window.open("", "_blank", "width=640,height=760");
    if (!win) return;
    const propName = activeProperty?.name || "VORWIK PMS Property";
    win.document.write(`
      <html><head><title>Handover Receipt - ${it.itemCode}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 32px; color: #111827; line-height: 1.5; }
        h1 { font-size: 20px; margin: 0 0 4px; }
        .sub { color: #4b5563; font-size: 13px; margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; }
        td { padding: 8px 10px; border-bottom: 1px solid #e5e7eb; }
        td.k { font-weight: 600; width: 38%; color: #374151; }
        .sig { margin-top: 42px; display: flex; justify-content: space-between; gap: 32px; }
        .sig > div { flex: 1; border-top: 1px solid #374151; padding-top: 6px; font-size: 12px; color: #4b5563; }
      </style></head><body>
      <h1>${propName}</h1>
      <div class="sub">Lost &amp; Found Chain-of-Custody &amp; Handover Receipt &bull; Case ${it.itemCode}</div>
      <table>
        <tr><td class="k">Item Description</td><td>${it.itemName} (${it.category})</td></tr>
        <tr><td class="k">Found At</td><td>${it.locationFound || (it.roomNumber ? `Room ${it.roomNumber}` : "—")}</td></tr>
        <tr><td class="k">Storage Location</td><td>${it.storageLocation}</td></tr>
        <tr><td class="k">Handover Method</td><td>${it.handoverMethod || it.status}</td></tr>
        <tr><td class="k">Claimed / Received By</td><td>${it.claimedBy || "—"}</td></tr>
        <tr><td class="k">Verification ID</td><td>${it.claimantIdType ? `${it.claimantIdType}: ${it.claimantIdNumber}` : "—"}</td></tr>
        <tr><td class="k">Tracking / Courier</td><td>${it.trackingNumber || "—"}</td></tr>
        <tr><td class="k">Released By (Staff)</td><td>${it.handoverBy || "—"}</td></tr>
        <tr><td class="k">Handover Timestamp</td><td>${fmtDateTime(it.claimedAt)}</td></tr>
      </table>
      <div class="sig"><div>Recipient Signature</div><div>Front Desk / Duty Officer Signature</div></div>
      <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-sm text-light-on-surface flex items-center gap-2.5">
            <span className="material-symbols-outlined text-light-primary">luggage</span>
            Lost &amp; Found Register
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Mews &amp; OPERA-grade custody tracking, vault security, guest outreach, verified handover &amp; retention control.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportCsv}
            className="px-3.5 py-2 rounded border border-light-outline bg-light-surface-container-lowest text-light-on-surface text-label-md font-medium hover:bg-light-surface-container-low inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md font-medium hover:opacity-95 inline-flex items-center gap-1.5 shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            Log Found Item
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded border text-body-sm flex items-center justify-between ${
            banner.kind === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* 5 Executive KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
          <p className="text-label-sm text-light-on-surface-variant">Active Custody</p>
          <p className="font-headline text-headline-sm text-light-on-surface mt-1">{summary.activeCustody}</p>
          <p className="text-[11px] text-light-on-surface-variant mt-0.5">{summary.stored} stored · {summary.contacted} contacted</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setValuableOnly((v) => !v);
            setStatusTab("active");
          }}
          className={`text-left p-4 rounded-xl border transition-colors ${
            valuableOnly
              ? "border-indigo-400 bg-indigo-50"
              : "border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low"
          }`}
        >
          <p className="text-label-sm text-indigo-700 flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]">verified_user</span>
            Valuables in Vault
          </p>
          <p className="font-headline text-headline-sm text-indigo-900 mt-1">{summary.valuablesInCustody}</p>
          <p className="text-[11px] text-indigo-700/80 mt-0.5">Click to filter vault items</p>
        </button>
        <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
          <p className="text-label-sm text-blue-700">Guest Contacted</p>
          <p className="font-headline text-headline-sm text-blue-900 mt-1">{summary.contacted}</p>
          <p className="text-[11px] text-light-on-surface-variant mt-0.5">Awaiting pickup / courier</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOverdueOnly((v) => !v);
            setStatusTab("active");
          }}
          className={`text-left p-4 rounded-xl border transition-colors ${
            overdueOnly
              ? "border-rose-400 bg-rose-50"
              : summary.overdueRetention > 0
              ? "border-amber-300 bg-amber-50/70 hover:bg-amber-50"
              : "border-light-outline-variant bg-light-surface-container-lowest"
          }`}
        >
          <p className="text-label-sm text-amber-800 flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]">schedule</span>
            Overdue Retention
          </p>
          <p className="font-headline text-headline-sm text-amber-900 mt-1">{summary.overdueRetention}</p>
          <p className="text-[11px] text-amber-800/80 mt-0.5">Ready for disposal review</p>
        </button>
        <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
          <p className="text-label-sm text-emerald-700">Returned to Guests</p>
          <p className="font-headline text-headline-sm text-emerald-900 mt-1">
            {summary.claimed + summary.shipped}
          </p>
          <p className="text-[11px] text-light-on-surface-variant mt-0.5">
            {summary.claimed} claimed · {summary.shipped} shipped
          </p>
        </div>
      </div>

      {/* Filters & Status Tabs */}
      <div className="p-3.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "active", label: `Active Custody (${summary.activeCustody})` },
            { id: "all", label: `All (${summary.total})` },
            { id: "stored", label: "Stored" },
            { id: "contacted", label: "Contacted" },
            { id: "claimed", label: "Claimed" },
            { id: "shipped", label: "Shipped" },
            { id: "closed_disposal", label: "Donated / Disposed" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-label-sm font-medium transition-colors ${
                statusTab === tab.id
                  ? "bg-light-primary text-light-on-primary"
                  : "bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filter code, item, room, guest..."
            className="px-3 py-1.5 rounded border border-light-outline bg-light-surface text-body-sm w-56"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded border border-light-outline bg-light-surface text-body-sm"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 2-Pane Mews/OPERA Register */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Register Table */}
        <div className="xl:col-span-7 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-body-sm text-light-on-surface-variant">
              Loading Lost &amp; Found Register...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <span className="material-symbols-outlined text-4xl text-light-on-surface-variant/60">inventory_2</span>
              <p className="text-title-sm text-light-on-surface">No items match these filters</p>
              <p className="text-body-sm text-light-on-surface-variant">
                Log a found item or clear active filters to review historical cases.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant/70">
              {filteredItems.map((it) => {
                const st = lfStatusStyle(it.status);
                const isSelected = selectedItem?.id === it.id;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setSelectedId(it.id)}
                    className={`w-full text-left p-4 transition-colors flex items-start gap-3.5 ${
                      isSelected ? "bg-light-primary-container/25" : "hover:bg-light-surface-container-low/70"
                    }`}
                  >
                    {it.photoUrl ? (
                      <img
                        src={it.photoUrl}
                        alt={it.itemName}
                        className="w-14 h-14 rounded-lg object-cover border border-light-outline-variant shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-light-surface-container flex items-center justify-center border border-light-outline-variant shrink-0">
                        <span className="material-symbols-outlined text-light-on-surface-variant">
                          {it.isValuable ? "diamond" : "luggage"}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs font-semibold text-light-primary">{it.itemCode}</span>
                          <span className="font-medium text-body-md text-light-on-surface truncate">{it.itemName}</span>
                          {it.isValuable && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-semibold">
                              VAULT
                            </span>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${st.badge}`}>
                          {st.label}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-light-on-surface-variant">
                        <span>{it.category}</span>
                        <span>&bull;</span>
                        <span>
                          {it.roomNumber ? `Room ${it.roomNumber}` : it.locationFound || "Public Area"}
                        </span>
                        {it.guestName && (
                          <>
                            <span>&bull;</span>
                            <span className="text-light-on-surface font-medium">
                              {it.guestName}
                              {it.reservationCode ? ` (${it.reservationCode})` : ""}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-light-on-surface-variant">
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">warehouse</span>
                          {it.storageLocation}
                        </span>
                        {it.isRetentionOverdue ? (
                          <span className="text-rose-700 font-semibold">
                            Retention expired ({fmtDateOnly(it.retentionUntil)})
                          </span>
                        ) : it.retentionUntil ? (
                          <span>
                            Hold until {fmtDateOnly(it.retentionUntil)}
                            {typeof it.daysUntilExpiry === "number" && it.daysUntilExpiry >= 0
                              ? ` (${it.daysUntilExpiry}d)`
                              : ""}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sticky Custody Case Drawer */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-5">
          {!selectedItem ? (
            <div className="py-12 text-center text-body-sm text-light-on-surface-variant">
              Select a Lost &amp; Found case from the register to inspect custody details, notify the guest, or complete handover.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-light-surface-container text-light-on-surface">
                      {selectedItem.itemCode}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        lfStatusStyle(selectedItem.status).badge
                      }`}
                    >
                      {lfStatusStyle(selectedItem.status).label}
                    </span>
                    {selectedItem.isValuable && (
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-semibold">
                        High-Value / Vault
                      </span>
                    )}
                  </div>
                  <h2 className="font-headline text-title-lg text-light-on-surface mt-2">
                    {selectedItem.itemName}
                  </h2>
                  <p className="text-body-sm text-light-on-surface-variant">
                    {selectedItem.category} &bull; Found by {selectedItem.foundBy || "Staff"} on{" "}
                    {fmtDateTime(selectedItem.foundAt || selectedItem.createdAt)}
                  </p>
                </div>
              </div>

              {selectedItem.photoUrl && (
                <div className="rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface">
                  <img
                    src={selectedItem.photoUrl}
                    alt={selectedItem.itemName}
                    className="w-full max-h-52 object-cover"
                  />
                </div>
              )}

              {selectedItem.isRetentionOverdue && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] text-rose-700">warning</span>
                  <div>
                    <strong>Retention deadline passed ({fmtDateOnly(selectedItem.retentionUntil)}).</strong> Policy permits
                    charitable donation or formal disposal with audit reason.
                  </div>
                </div>
              )}

              {/* Custody & Location Info */}
              <div className="grid grid-cols-2 gap-3 text-body-sm bg-light-surface-container-low p-3.5 rounded-lg">
                <div>
                  <p className="text-[11px] text-light-on-surface-variant">Location Found</p>
                  <p className="font-medium text-light-on-surface">
                    {selectedItem.roomNumber ? `Room ${selectedItem.roomNumber}` : ""}
                    {selectedItem.roomNumber && selectedItem.locationFound ? " · " : ""}
                    {selectedItem.locationFound || (!selectedItem.roomNumber ? "Public Area" : "")}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-light-on-surface-variant">Retention Policy</p>
                  <p className="font-medium text-light-on-surface">{fmtDateOnly(selectedItem.retentionUntil)}</p>
                </div>
                <div className="col-span-2 pt-1 border-t border-light-outline-variant/60">
                  <p className="text-[11px] text-light-on-surface-variant mb-1">Custody / Storage Bin</p>
                  <div className="flex gap-2">
                    <select
                      value={moveBin}
                      onChange={(e) => setMoveBin(e.target.value)}
                      disabled={busyAction || !["stored", "contacted"].includes(selectedItem.status)}
                      className="flex-1 px-2.5 py-1.5 rounded border border-light-outline bg-light-surface text-xs"
                    >
                      {!STORAGE_BINS.includes(moveBin) && moveBin && <option value={moveBin}>{moveBin}</option>}
                      {STORAGE_BINS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    {["stored", "contacted"].includes(selectedItem.status) &&
                      moveBin !== selectedItem.storageLocation && (
                        <button
                          type="button"
                          onClick={saveStorageBinMove}
                          disabled={busyAction}
                          className="px-3 py-1 rounded bg-light-primary text-light-on-primary text-xs font-medium"
                        >
                          Move Bin
                        </button>
                      )}
                  </div>
                </div>
              </div>

              {/* Matched Guest & Stay Card */}
              <div className="p-3.5 rounded-lg border border-light-outline-variant space-y-1.5 text-body-sm">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-variant">
                    Matched Guest &amp; Stay
                  </p>
                  {selectedItem.reservationCode && (
                    <span className="font-mono text-xs text-light-primary font-semibold">
                      {selectedItem.reservationCode}
                    </span>
                  )}
                </div>
                <p className="font-medium text-light-on-surface">
                  {selectedItem.guestName || "Unidentified / Walk-In Public Area"}
                </p>
                <div className="flex flex-wrap gap-3 text-xs text-light-on-surface-variant">
                  <span>{selectedItem.guestEmail || "No email"}</span>
                  <span>&bull;</span>
                  <span>{selectedItem.guestPhone || "No phone"}</span>
                </div>
                {selectedItem.guestPhone && (
                  <a
                    href={`https://wa.me/${selectedItem.guestPhone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                      `Hello ${selectedItem.guestName || "Guest"}, our team has safely stored "${
                        selectedItem.itemName
                      }" (${selectedItem.itemCode}). Please let us know how you would like to collect or have it shipped.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline pt-1"
                  >
                    <span className="material-symbols-outlined text-[15px]">chat</span>
                    Message on WhatsApp
                  </a>
                )}
              </div>

              {(selectedItem.description || selectedItem.notes) && (
                <div className="text-body-sm space-y-1">
                  {selectedItem.description && (
                    <p className="text-light-on-surface">{selectedItem.description}</p>
                  )}
                  {selectedItem.notes && (
                    <p className="text-xs text-light-on-surface-variant italic">Note: {selectedItem.notes}</p>
                  )}
                </div>
              )}

              {/* Active Action Buttons */}
              {["stored", "contacted"].includes(selectedItem.status) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => openNotifyModal(selectedItem)}
                    className="px-3 py-2 rounded border border-blue-300 bg-blue-50 text-blue-900 text-xs font-semibold hover:bg-blue-100 inline-flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">mark_email_read</span>
                    Notify Guest
                  </button>
                  <button
                    type="button"
                    onClick={() => openClaimModal(selectedItem)}
                    className="px-3 py-2 rounded bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">how_to_reg</span>
                    Claim / Ship
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisposeOpen(true)}
                    className="px-3 py-2 rounded border border-rose-300 bg-rose-50 text-rose-900 text-xs font-semibold hover:bg-rose-100 inline-flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
                    Dispose / Donate
                  </button>
                </div>
              )}

              {/* Handover Receipt Card when Claimed or Shipped */}
              {["claimed", "shipped"].includes(selectedItem.status) && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1.5 text-xs text-emerald-950">
                  <div className="flex items-center justify-between">
                    <strong>{selectedItem.handoverMethod || "Handover"} Completed</strong>
                    <button
                      type="button"
                      onClick={() => printReceipt(selectedItem)}
                      className="px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-900 font-medium inline-flex items-center gap-1 hover:bg-emerald-100"
                    >
                      <span className="material-symbols-outlined text-[14px]">print</span>
                      Print Receipt
                    </button>
                  </div>
                  <p>
                    Received by: <strong>{selectedItem.claimedBy || "—"}</strong>{" "}
                    {selectedItem.claimantIdNumber
                      ? `(${selectedItem.claimantIdType || "ID"}: ${selectedItem.claimantIdNumber})`
                      : ""}
                  </p>
                  {selectedItem.trackingNumber && (
                    <p>
                      Courier Tracking: <span className="font-mono">{selectedItem.trackingNumber}</span>
                    </p>
                  )}
                  {selectedItem.shippingAddress && <p>Ship To: {selectedItem.shippingAddress}</p>}
                  <p className="text-emerald-800/80">
                    Released by {selectedItem.handoverBy || "Staff"} · {fmtDateTime(selectedItem.claimedAt)}
                  </p>
                </div>
              )}

              {/* Disposal Summary */}
              {["donated", "disposed"].includes(selectedItem.status) && (
                <div className="p-3.5 rounded-lg bg-slate-100 border border-slate-300 space-y-1 text-xs text-slate-900">
                  <p className="font-semibold uppercase">
                    Closed ({selectedItem.status}) &bull; {fmtDateTime(selectedItem.disposedAt)}
                  </p>
                  <p>Reason: {selectedItem.disposalReason || "—"}</p>
                  <p className="text-slate-600">Authorized by: {selectedItem.disposedBy || "—"}</p>
                </div>
              )}

              {/* Chain of Custody Timeline */}
              <div className="pt-2 border-t border-light-outline-variant">
                <h3 className="text-label-md font-semibold text-light-on-surface mb-2.5 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px]">history</span>
                  Chain of Custody Audit Timeline
                </h3>
                {historyLoading ? (
                  <p className="text-xs text-light-on-surface-variant">Loading custody log...</p>
                ) : history.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant">No custody events recorded yet.</p>
                ) : (
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {history.map((ev) => (
                      <div key={ev.id} className="text-xs border-l-2 border-light-primary/40 pl-3 py-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-light-on-surface capitalize">
                            {ev.eventType.replace(/_/g, " ")}
                            {ev.toStatus ? ` → ${ev.toStatus}` : ""}
                          </span>
                          <span className="text-[11px] text-light-on-surface-variant">{fmtDateTime(ev.createdAt)}</span>
                        </div>
                        {ev.notes && <p className="text-light-on-surface-variant mt-0.5">{ev.notes}</p>}
                        <p className="text-[11px] text-light-on-surface-variant/80">
                          {ev.actorName || ev.actorEmail} ({ev.actorRole})
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal 1: Log Found Item */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Found Item"
        subtitle="Creates a tracked custody record with automatic reservation/guest matching and retention expiry."
        size="lg"
      >
        <form onSubmit={submitCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="block text-label-sm font-medium mb-1">Item Name *</label>
              <input
                type="text"
                required
                value={cItemName}
                onChange={(e) => setCItemName(e.target.value)}
                placeholder="e.g. Apple iPhone 15 Pro (Navy Case) or Passport"
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Category</label>
              <select
                value={cCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Storage / Custody Location</label>
              <select
                value={cStorageLoc}
                onChange={(e) => setCStorageLoc(e.target.value)}
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              >
                {STORAGE_BINS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Room / Villa / Bed (Auto-Matches Guest)</label>
              <RoomPicker
                value={cRoomNumber}
                onChange={(rm) => setCRoomNumber(rm)}
                clearable
                placeholder="Optional: search room or villa..."
              />
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Specific Spot Found</label>
              <input
                type="text"
                value={cLocationFound}
                onChange={(e) => setCLocationFound(e.target.value)}
                placeholder="e.g. Wardrobe Safe, Lobby Lounge, Pool Deck"
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Reservation Code (Optional)</label>
              <input
                type="text"
                value={cResCode}
                onChange={(e) => setCResCode(e.target.value)}
                placeholder="Leave blank to auto-match from room"
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Guest Name (Optional)</label>
              <input
                type="text"
                value={cGuestName}
                onChange={(e) => setCGuestName(e.target.value)}
                placeholder="Leave blank to auto-match from stay"
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Guest Email</label>
              <input
                type="email"
                value={cGuestEmail}
                onChange={(e) => setCGuestEmail(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Guest Phone / WhatsApp</label>
              <input
                type="text"
                value={cGuestPhone}
                onChange={(e) => setCGuestPhone(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Found By (Staff Name)</label>
              <input
                type="text"
                value={cFoundBy}
                onChange={(e) => setCFoundBy(e.target.value)}
                placeholder="Defaults to current staff user"
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>

            <div>
              <label className="block text-label-sm font-medium mb-1">Retention Period</label>
              <select
                value={cRetentionDays}
                onChange={(e) => setCRetentionDays(e.target.value)}
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              >
                <option value="30">30 Days (Perishable / Minor)</option>
                <option value="90">90 Days (Standard Policy)</option>
                <option value="180">180 Days (Valuables / Documents)</option>
                <option value="365">365 Days (Extended Legal Hold)</option>
              </select>
            </div>

            <div className="md:col-span-2 flex items-center gap-2.5 pt-1">
              <input
                id="lf-valuable"
                type="checkbox"
                checked={cIsValuable}
                onChange={(e) => setCIsValuable(e.target.checked)}
                className="w-4 h-4 accent-indigo-600"
              />
              <label htmlFor="lf-valuable" className="text-body-sm font-medium text-light-on-surface">
                Mark as High-Value / Vault Custody Item (requires supervisor safe storage)
              </label>
            </div>

            <div className="md:col-span-2">
              <label className="block text-label-sm font-medium mb-1">Photo Evidence (Optional, &le; 1.2 MB)</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoUpload}
                className="w-full text-xs"
              />
              {cPhotoUrl && (
                <div className="mt-2 flex items-center gap-3">
                  <img src={cPhotoUrl} alt="Preview" className="w-16 h-16 rounded object-cover border" />
                  <button type="button" onClick={() => setCPhotoUrl("")} className="text-xs text-rose-700 underline">
                    Remove photo
                  </button>
                </div>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="block text-label-sm font-medium mb-1">Item Description &amp; Identifying Marks</label>
              <textarea
                rows={2}
                value={cDescription}
                onChange={(e) => setCDescription(e.target.value)}
                placeholder="Color, brand, serial markings, condition..."
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded border border-light-outline text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyAction}
              className="px-5 py-2 rounded bg-light-primary text-light-on-primary text-label-md font-medium disabled:opacity-50"
            >
              {busyAction ? "Saving..." : "Log Found Item"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Notify Guest */}
      <Modal
        open={notifyOpen}
        onClose={() => setNotifyOpen(false)}
        title={`Notify Guest · ${selectedItem?.itemCode ?? ""}`}
        subtitle="Logs outreach in Chain of Custody and transitions status from Stored to Contacted."
      >
        <form onSubmit={submitNotify} className="space-y-3.5">
          <div>
            <label className="block text-label-sm font-medium mb-1">Outreach Channel</label>
            <div className="grid grid-cols-3 gap-2">
              {(["Email", "WhatsApp", "Phone"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setNChannel(ch)}
                  className={`py-2 rounded border text-xs font-medium ${
                    nChannel === ch
                      ? "border-blue-600 bg-blue-50 text-blue-900"
                      : "border-light-outline bg-light-surface text-light-on-surface"
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-label-sm font-medium mb-1">Guest Email</label>
              <input
                type="email"
                value={nEmail}
                onChange={(e) => setNEmail(e.target.value)}
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>
            <div>
              <label className="block text-label-sm font-medium mb-1">Guest Phone</label>
              <input
                type="text"
                value={nPhone}
                onChange={(e) => setNPhone(e.target.value)}
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-label-sm font-medium mb-1">Outreach Summary / Message</label>
            <textarea
              rows={3}
              value={nMessage}
              onChange={(e) => setNMessage(e.target.value)}
              className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNotifyOpen(false)}
              className="px-4 py-2 rounded border border-light-outline text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyAction}
              className="px-5 py-2 rounded bg-blue-600 text-white text-label-md font-medium disabled:opacity-50"
            >
              {busyAction ? "Recording..." : "Mark Contacted"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Verified Claim / Courier Dispatch */}
      <Modal
        open={claimOpen}
        onClose={() => setClaimOpen(false)}
        title={`Complete Handover · ${selectedItem?.itemCode ?? ""}`}
        subtitle="Record claimant ID verification or courier tracking before releasing item from custody."
      >
        <form onSubmit={submitClaim} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(["In-Person Pickup", "Courier / Postal"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setClMethod(m)}
                className={`py-2 px-3 rounded border text-xs font-semibold ${
                  clMethod === m
                    ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                    : "border-light-outline bg-light-surface text-light-on-surface"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-label-sm font-medium mb-1">Claimant / Recipient Full Name *</label>
            <input
              type="text"
              required
              value={clBy}
              onChange={(e) => setClBy(e.target.value)}
              placeholder="Full name of guest or authorized courier/representative"
              className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-label-sm font-medium mb-1">Verification ID Type</label>
              <select
                value={clIdType}
                onChange={(e) => setClIdType(e.target.value)}
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              >
                <option value="Passport">Passport</option>
                <option value="National ID">National ID / NIC</option>
                <option value="Driving License">Driving License</option>
                <option value="Courier Waybill">Courier Waybill</option>
                <option value="">None / Guest Known</option>
              </select>
            </div>
            <div>
              <label className="block text-label-sm font-medium mb-1">ID / Waybill Number</label>
              <input
                type="text"
                value={clIdNumber}
                onChange={(e) => setClIdNumber(e.target.value)}
                placeholder="e.g. N4829102"
                className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
              />
            </div>
          </div>

          {clMethod === "Courier / Postal" && (
            <>
              <div>
                <label className="block text-label-sm font-medium mb-1">Courier Tracking Number *</label>
                <input
                  type="text"
                  required={!clAddress.trim()}
                  value={clTracking}
                  onChange={(e) => setClTracking(e.target.value)}
                  placeholder="e.g. DHL-88912044"
                  className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
                />
              </div>
              <div>
                <label className="block text-label-sm font-medium mb-1">Shipping Destination Address</label>
                <textarea
                  rows={2}
                  value={clAddress}
                  onChange={(e) => setClAddress(e.target.value)}
                  placeholder="Full recipient delivery address..."
                  className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-label-sm font-medium mb-1">Handover Notes</label>
            <input
              type="text"
              value={clNotes}
              onChange={(e) => setClNotes(e.target.value)}
              placeholder="Optional signature / shipping fee note"
              className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setClaimOpen(false)}
              className="px-4 py-2 rounded border border-light-outline text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyAction}
              className="px-5 py-2 rounded bg-emerald-600 text-white text-label-md font-medium disabled:opacity-50"
            >
              {busyAction
                ? "Completing..."
                : clMethod === "Courier / Postal"
                ? "Confirm Courier Dispatch"
                : "Confirm Handover"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 4: Dispose / Donate */}
      <Modal
        open={disposeOpen}
        onClose={() => setDisposeOpen(false)}
        title={`Close Item · ${selectedItem?.itemCode ?? ""}`}
        subtitle="Authorized disposal or charitable donation once retention window expires or item is unclaimed."
      >
        <form onSubmit={submitDispose} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDDisposition("donated")}
              className={`py-2 px-3 rounded border text-xs font-semibold ${
                dDisposition === "donated"
                  ? "border-slate-700 bg-slate-100 text-slate-900"
                  : "border-light-outline bg-light-surface text-light-on-surface"
              }`}
            >
              Donate to Charity
            </button>
            <button
              type="button"
              onClick={() => setDDisposition("disposed")}
              className={`py-2 px-3 rounded border text-xs font-semibold ${
                dDisposition === "disposed"
                  ? "border-rose-600 bg-rose-50 text-rose-900"
                  : "border-light-outline bg-light-surface text-light-on-surface"
              }`}
            >
              Formal Disposal
            </button>
          </div>
          <div>
            <label className="block text-label-sm font-medium mb-1">Authorization Reason *</label>
            <input
              type="text"
              required
              minLength={3}
              value={dReason}
              onChange={(e) => setDReason(e.target.value)}
              className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
            />
          </div>
          <div>
            <label className="block text-label-sm font-medium mb-1">Additional Remarks</label>
            <textarea
              rows={2}
              value={dNotes}
              onChange={(e) => setDNotes(e.target.value)}
              placeholder="Charity recipient, duty manager sign-off..."
              className="w-full px-3 py-2 rounded border border-light-outline bg-light-surface text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDisposeOpen(false)}
              className="px-4 py-2 rounded border border-light-outline text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyAction}
              className="px-5 py-2 rounded bg-rose-600 text-white text-label-md font-medium disabled:opacity-50"
            >
              {busyAction ? "Closing..." : dDisposition === "donated" ? "Confirm Donation" : "Confirm Disposal"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
