"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { type Guest } from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { GuestDuplicateMergeModal } from "@/components/GuestDuplicateMergeModal";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { PassportOcrButton } from "@/components/PassportOcrButton";
import { dispatchUpgradeBanner, PlanTierBadge } from "@/components/PlanUpgradeBanner";
import { apiFetch } from "@/lib/api";
import { openWhatsAppLink } from "@/lib/whatsapp";

interface GuestStayRecord {
  code: string;
  propertyName: string;
  roomNumber: string;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  nightlyRate: number;
  totalAmount: number;
  paidAmount: number;
  currency: string;
  channel: string;
  bookingStatus: string;
  paymentStatus: string;
  groupCode?: string;
  packageCode?: string;
  specialRequests?: string;
}

interface GuestNoteRecord {
  id: string;
  category: string;
  note: string;
  isPinned: boolean;
  createdBy: string;
  createdAt: string;
}

interface Guest360Detail extends Guest {
  totalNights?: number;
  stayHistory: GuestStayRecord[];
  notes: GuestNoteRecord[];
}

const PRESET_PREFERENCES = [
  "High Floor",
  "Quiet Wing",
  "King Bed",
  "Twin Beds",
  "Hypoallergenic Pillows",
  "Sea View",
  "Late Check-Out",
  "Early Check-In",
  "Vegetarian",
  "Halal Dining",
  "Airport Transfer",
  "Workspace Needed",
];

const NOTE_CATEGORIES = [
  "General",
  "Preference",
  "Housekeeping",
  "F&B / Dietary",
  "VIP Service",
  "Billing",
  "Security / Blacklist",
] as const;

export default function GuestsPage() {
  const { globalSearch, selectedProperty } = useAppContext();
  const { hasFeature, isSuperadmin } = useBackend();
  const canCrossPropVip = isSuperadmin || hasFeature("cross_property_vip");
  const currency = selectedProperty.currencyCode || "USD";
  const {
    data: guests,
    setData: setGuests,
    isLive,
    reload,
  } = useServiceData<Guest[]>("/guests", []);

  const [selectedId, setSelectedId] = useState<string>("");
  const [detail360, setDetail360] = useState<Guest360Detail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "history" | "notes">("profile");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [localSearch, setLocalSearch] = useState("");
  const [segment, setSegment] = useState("All Segments");
  const [dupOpen, setDupOpen] = useState(false);
  const [guestNotice, setGuestNotice] = useState("");
  const [guestError, setGuestError] = useState("");

  // Create / Edit Profile Modal
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formCity, setFormCity] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formIdType, setFormIdType] = useState("NIC");
  const [formIdNumber, setFormIdNumber] = useState("");
  const [formNationality, setFormNationality] = useState("");
  const [formCompany, setFormCompany] = useState("");
  const [formDob, setFormDob] = useState("");
  const [formGender, setFormGender] = useState("");
  const [formEmergency, setFormEmergency] = useState("");
  const [formVehicle, setFormVehicle] = useState("");
  const [formTier, setFormTier] = useState<"VIP" | "Corporate" | "First-Time" | "Returning">("First-Time");
  const [formVip, setFormVip] = useState(false);
  const [formPrefs, setFormPrefs] = useState<string[]>([]);
  const [customPrefInput, setCustomPrefInput] = useState("");
  const [formStaffNote, setFormStaffNote] = useState("");
  const [formDnr, setFormDnr] = useState(false);
  const [formDnrReason, setFormDnrReason] = useState("");

  // Add Guest Note Form
  const [noteCategory, setNoteCategory] = useState<(typeof NOTE_CATEGORIES)[number]>("General");
  const [noteText, setNoteText] = useState("");
  const [notePinned, setNotePinned] = useState(false);

  // Quick Preference add on Right Panel
  const [quickPref, setQuickPref] = useState("");

  const notify = (msg: string) => {
    setGuestNotice(msg);
    setTimeout(() => setGuestNotice(""), 4000);
  };

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return guests.filter((g) => {
      if (q) {
        const hit =
          g.id.toLowerCase().includes(q) ||
          g.name.toLowerCase().includes(q) ||
          (g.email || "").toLowerCase().includes(q) ||
          (g.phone || "").toLowerCase().includes(q) ||
          (g.idNumber || "").toLowerCase().includes(q) ||
          (g.address || "").toLowerCase().includes(q) ||
          (g.companyName || "").toLowerCase().includes(q) ||
          (g.nationality || "").toLowerCase().includes(q) ||
          (g.location || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (segment === "VIP / Repeat") return g.tier === "VIP" || g.vipFlag;
      if (segment === "Corporate") return g.tier === "Corporate";
      if (segment === "First-Time") return g.tier === "First-Time";
      if (segment === "Blacklisted (DNR)") return Boolean(g.doNotRent);
      return true;
    });
  }, [guests, localSearch, globalSearch, segment]);

  const selected = guests.find((g) => g.id === selectedId) ?? filtered[0] ?? guests[0] ?? null;

  const loadGuest360 = useCallback(
    async (guestCode: string) => {
      if (!isLive || !guestCode) {
        setDetail360(null);
        return;
      }
      setDetailLoading(true);
      try {
        const d = await apiFetch<Guest360Detail>(`/guests/${encodeURIComponent(guestCode)}`);
        setDetail360(d);
      } catch {
        setDetail360(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [isLive]
  );

  useEffect(() => {
    if (selected?.id) {
      void loadGuest360(selected.id);
    } else {
      setDetail360(null);
    }
  }, [selected?.id, loadGuest360]);

  useEffect(() => {
    setPage(1);
  }, [localSearch, globalSearch, segment]);

  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const metrics = useMemo(() => {
    const vipCount = guests.filter((g) => g.vipFlag || g.tier === "VIP").length;
    const inHouseCount = guests.filter((g) => g.status === "In-House").length;
    const dnrCount = guests.filter((g) => g.doNotRent).length;
    return { vipCount, inHouseCount, dnrCount };
  }, [guests]);

  function openCreateModal() {
    setEditingCode(null);
    setGuestError("");
    setFormName("");
    setFormEmail("");
    setFormPhone("");
    setFormCity("");
    setFormAddress("");
    setFormIdType("NIC");
    setFormIdNumber("");
    setFormNationality("");
    setFormCompany("");
    setFormDob("");
    setFormGender("");
    setFormEmergency("");
    setFormVehicle("");
    setFormTier("First-Time");
    setFormVip(false);
    setFormPrefs([]);
    setFormStaffNote("");
    setFormDnr(false);
    setFormDnrReason("");
    setProfileModalOpen(true);
  }

  function openEditModal(g: Guest) {
    setEditingCode(g.id);
    setGuestError("");
    setFormName(g.name);
    setFormEmail(g.email === "guest@example.com" ? "" : g.email || "");
    setFormPhone(g.phone || "");
    setFormCity((g.location || "").split("·")[0]?.trim() || "");
    setFormAddress(g.address || "");
    setFormIdType(g.idType || "NIC");
    setFormIdNumber(g.idNumber || "");
    setFormNationality(g.nationality || "");
    setFormCompany(g.companyName || "");
    setFormDob(g.dateOfBirth || "");
    setFormGender(g.gender || "");
    setFormEmergency(g.emergencyContact || "");
    setFormVehicle(g.vehiclePlate || "");
    setFormTier((g.tier as typeof formTier) || "First-Time");
    setFormVip(Boolean(g.vipFlag || g.tier === "VIP"));
    setFormPrefs(g.preferences || []);
    setFormStaffNote(g.staffNote || "");
    setFormDnr(Boolean(g.doNotRent));
    setFormDnrReason(g.dnrReason || "");
    setProfileModalOpen(true);
  }

  function toggleFormPref(pref: string) {
    setFormPrefs((prev) => (prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]));
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;
    if (formDnr && formDnrReason.trim().length < 4) {
      setGuestError("Please provide a written Blacklist (Do-Not-Rent) reason (min 4 characters).");
      return;
    }
    setGuestError("");
    try {
      if (isLive) {
        if (editingCode) {
          await apiFetch<Guest>(`/guests/${encodeURIComponent(editingCode)}`, {
            method: "PATCH",
            body: JSON.stringify({
              name: formName.trim(),
              email: formEmail.trim() || "guest@example.com",
              phone: formPhone.trim(),
              city: formCity.trim(),
              tier: formTier,
              idType: formIdType.trim(),
              idNumber: formIdNumber.trim(),
              nationality: formNationality.trim(),
              address: formAddress.trim(),
              dateOfBirth: formDob.trim(),
              gender: formGender.trim(),
              companyName: formCompany.trim(),
              emergencyContact: formEmergency.trim(),
              vehiclePlate: formVehicle.trim(),
              preferences: formPrefs,
              staffNote: formStaffNote.trim(),
              vipFlag: formVip || formTier === "VIP",
              doNotRent: formDnr,
              dnrReason: formDnrReason.trim(),
            }),
          });
          notify(`Updated guest profile ${formName.trim()}.`);
          await reload();
          await loadGuest360(editingCode);
        } else {
          const created = await apiFetch<Guest>("/guests", {
            method: "POST",
            body: JSON.stringify({
              name: formName.trim(),
              email: formEmail.trim() || "guest@example.com",
              phone: formPhone.trim(),
              city: formCity.trim(),
              tier: formTier,
              idType: formIdType.trim(),
              idNumber: formIdNumber.trim(),
              nationality: formNationality.trim(),
              address: formAddress.trim(),
              dateOfBirth: formDob.trim(),
              gender: formGender.trim(),
              companyName: formCompany.trim(),
              emergencyContact: formEmergency.trim(),
              vehiclePlate: formVehicle.trim(),
              preferences: formPrefs,
              staffNote: formStaffNote.trim(),
              vipFlag: formVip || formTier === "VIP",
              doNotRent: formDnr,
              dnrReason: formDnrReason.trim(),
            }),
          });
          notify(`Created guest profile ${created.name} (${created.id}).`);
          await reload();
          setSelectedId(created.id);
        }
      } else {
        const parts = formName.trim().split(/\s+/);
        const initials = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "GS";
        const mockRec: Guest = {
          id: editingCode || `G-0${guests.length + 1}`,
          initials,
          name: formName.trim(),
          tier: formTier,
          location: `${formCity || "Direct"} · ${formTier}`,
          status: "Upcoming",
          email: formEmail.trim() || "guest@example.com",
          phone: formPhone.trim(),
          stays: 1,
          lastVisit: new Date().toISOString().slice(0, 10),
          lifetimeSpend: 0,
          preferences: formPrefs,
          staffNote: formStaffNote.trim(),
          recentStays: [],
          idType: formIdType,
          idNumber: formIdNumber,
          nationality: formNationality,
          address: formAddress,
          doNotRent: formDnr,
          dnrReason: formDnrReason,
          vipFlag: formVip,
        };
        setGuests(editingCode ? guests.map((g) => (g.id === editingCode ? mockRec : g)) : [mockRec, ...guests]);
        setSelectedId(mockRec.id);
      }
      setProfileModalOpen(false);
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : "Could not save guest profile.");
    }
  }

  async function toggleQuickBlacklist(g: Guest) {
    setGuestError("");
    const enabling = !g.doNotRent;
    const reason = enabling
      ? window.prompt(`Blacklist / Flag Do-Not-Rent for ${g.name}? Enter mandatory reason (min 4 chars):`, "")
      : window.prompt(`Remove ${g.name} from Blacklist (DNR)? Enter audit reason:`, "Cleared by management");
    if (!reason || reason.trim().length < 4) return;
    try {
      await apiFetch(`/guests/${encodeURIComponent(g.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ doNotRent: enabling, dnrReason: reason.trim() }),
      });
      notify(enabling ? `${g.name} flagged BLACKLISTED (Do-Not-Rent).` : `${g.name} removed from Blacklist.`);
      await reload();
      await loadGuest360(g.id);
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : "Could not update blacklist status.");
    }
  }

  async function addQuickPreference(prefToAdd: string) {
    if (!selected || !prefToAdd.trim()) return;
    const clean = prefToAdd.trim();
    const nextPrefs = Array.from(new Set([...(selected.preferences || []), clean]));
    try {
      await apiFetch(`/guests/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ preferences: nextPrefs }),
      });
      setQuickPref("");
      notify(`Added preference "${clean}" for ${selected.name}.`);
      await reload();
      await loadGuest360(selected.id);
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : "Could not update preferences.");
    }
  }

  async function removePreference(pref: string) {
    if (!selected) return;
    const nextPrefs = (selected.preferences || []).filter((p) => p !== pref);
    try {
      await apiFetch(`/guests/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ preferences: nextPrefs }),
      });
      await reload();
      await loadGuest360(selected.id);
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : "Could not remove preference.");
    }
  }

  async function submitGuestNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || noteText.trim().length < 2) return;
    setGuestError("");
    try {
      await apiFetch(`/guests/${encodeURIComponent(selected.id)}/notes`, {
        method: "POST",
        body: JSON.stringify({ category: noteCategory, note: noteText.trim(), isPinned: notePinned }),
      });
      setNoteText("");
      setNotePinned(false);
      notify("Added note to guest timeline.");
      await loadGuest360(selected.id);
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : "Could not add guest note.");
    }
  }

  const activeProfile = detail360 && detail360.id === selected?.id ? detail360 : selected;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Guest Profile Database &amp; 360 CRM</h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {guests.length.toLocaleString("en-US")} guest profiles · NIC/Passport identity, preferences, stay history &amp; Blacklist (DNR) alerts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDupOpen(true)}
            className="inline-flex items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
          >
            Find Duplicates &amp; Merge
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">person_add</span>
            <span>Add Guest Profile</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setSegment("All Segments")}
          className="text-left rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3.5 hover:border-light-primary/50"
        >
          <div className="font-label text-label-sm text-light-on-surface-variant">Total Profiles</div>
          <div className="font-mono text-xl font-bold text-light-on-surface tabular-nums mt-0.5">{guests.length}</div>
        </button>
        <button
          type="button"
          onClick={() => setSegment("VIP / Repeat")}
          className="text-left rounded-lg border border-amber-200 bg-amber-50/60 p-3.5 hover:border-amber-400"
        >
          <div className="font-label text-label-sm text-amber-900">VIP &amp; Repeat Guests</div>
          <div className="font-mono text-xl font-bold text-amber-800 tabular-nums mt-0.5">{metrics.vipCount}</div>
        </button>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="font-label text-label-sm text-emerald-900">Currently In-House</div>
          <div className="font-mono text-xl font-bold text-emerald-800 tabular-nums mt-0.5">{metrics.inHouseCount}</div>
        </div>
        <button
          type="button"
          onClick={() => setSegment("Blacklisted (DNR)")}
          className="text-left rounded-lg border border-red-200 bg-red-50/70 p-3.5 hover:border-red-400"
        >
          <div className="font-label text-label-sm text-red-900">Blacklisted (Do-Not-Rent)</div>
          <div className="font-mono text-xl font-bold text-red-700 tabular-nums mt-0.5">{metrics.dnrCount}</div>
        </button>
      </div>

      {guestNotice && (
        <div className="rounded border border-emerald-200 bg-emerald-50 px-4 py-2 text-body-sm text-emerald-900">{guestNotice}</div>
      )}
      {guestError && (
        <div className="rounded border border-red-200 bg-red-50 px-4 py-2 text-body-sm text-red-800">{guestError}</div>
      )}

      {/* Search & Segment Filters */}
      <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm flex-1">
          <label className="relative flex items-center w-full sm:w-80">
            <span className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none" aria-hidden="true">
              search
            </span>
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search name, NIC/Passport, phone, email, address..."
              className="w-full rounded bg-light-surface-container-low border border-light-outline-variant pl-9 pr-3 py-1.5 font-body text-body-sm text-light-on-surface"
            />
          </label>
          <select
            aria-label="Guest tier"
            value={segment}
            onChange={(e) => setSegment(e.target.value)}
            className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-label-sm text-light-on-surface"
          >
            <option>All Segments</option>
            <option>VIP / Repeat</option>
            <option>Corporate</option>
            <option>First-Time</option>
            <option>Blacklisted (DNR)</option>
          </select>
        </div>
        <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
          Showing {filtered.length} of {guests.length.toLocaleString("en-US")}
        </span>
      </div>

      {/* Directory Table + Guest 360 Right Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
        <div className="xl:col-span-7 w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Guest / ID</th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Contact &amp; Address</th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Stays</th>
                <th scope="col" className="px-gutter-md py-3 text-right font-label text-label-sm uppercase text-light-on-surface-variant">Lifetime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-gutter-md py-8 text-center font-body text-body-sm text-light-on-surface-variant">
                    No guest profiles match your filters. Click &ldquo;Add Guest Profile&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                paginated.map((guest) => {
                  const isSelected = guest.id === selected?.id;
                  return (
                    <tr
                      key={guest.id}
                      onClick={() => setSelectedId(guest.id)}
                      className={`cursor-pointer transition-colors duration-state-change ${
                        guest.doNotRent
                          ? isSelected
                            ? "bg-red-100/70"
                            : "bg-red-50/40 hover:bg-red-50/80"
                          : isSelected
                            ? "bg-light-primary-container/40"
                            : "hover:bg-light-surface-container-low/60"
                      }`}
                    >
                      <td className="px-gutter-md py-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-body text-body-md font-semibold text-light-on-surface">{guest.name}</span>
                          {guest.doNotRent && (
                            <span className="inline-flex rounded-full bg-red-600 text-white px-2 py-0.5 font-label text-[10px] font-bold">
                              BLACKLISTED
                            </span>
                          )}
                          {(guest.vipFlag || guest.tier === "VIP") && (
                            <span className="inline-flex rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-label text-[10px] font-bold">
                              VIP
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-light-on-surface-variant mt-0.5">
                          {guest.id}
                          {guest.idNumber ? ` · ${guest.idType || "ID"}: ${guest.idNumber}` : ""}
                          {guest.nationality ? ` · ${guest.nationality}` : ""}
                        </div>
                      </td>
                      <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant">
                        <div>{guest.phone || "—"} · {guest.email}</div>
                        {guest.address && <div className="text-[11px] text-slate-500 truncate max-w-[230px]">{guest.address}</div>}
                      </td>
                      <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                        <div>{guest.stays}</div>
                        <div className="text-[10px] text-slate-400">{guest.lastVisit || "—"}</div>
                      </td>
                      <td className="px-gutter-md py-3 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {currency} {guest.lifetimeSpend.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          <Pagination
            totalItems={filtered.length}
            currentPage={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="guests"
          />
        </div>

        {/* Sticky Contextual Guest 360 Profile Panel */}
        <aside className="xl:col-span-5 xl:sticky xl:top-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          {!activeProfile ? (
            <div className="py-10 text-center space-y-2">
              <p className="font-headline text-title-md text-light-on-surface">No guest selected</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Select or create a guest profile to view NIC/Passport, stay history, preferences &amp; Blacklist status.
              </p>
            </div>
          ) : (
            <>
              <header className="flex items-start justify-between gap-2 border-b border-light-outline-variant pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center font-label text-label-md shrink-0 ${
                      activeProfile.doNotRent
                        ? "bg-red-600 text-white ring-4 ring-red-100"
                        : "bg-light-primary text-light-on-primary"
                    }`}
                  >
                    {activeProfile.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="font-headline text-title-lg text-light-on-surface truncate">{activeProfile.name}</h2>
                      <span className="font-mono text-[11px] text-slate-500">{activeProfile.id}</span>
                    </div>
                    <p className="font-body text-xs text-light-on-surface-variant truncate">
                      {activeProfile.companyName ? `${activeProfile.companyName} · ` : ""}
                      {activeProfile.location}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(activeProfile)}
                    className="rounded border border-light-outline-variant bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    Edit Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleQuickBlacklist(activeProfile)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold border ${
                      activeProfile.doNotRent
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        : "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                    }`}
                  >
                    {activeProfile.doNotRent ? "Un-Blacklist" : "Blacklist"}
                  </button>
                </div>
              </header>

              {/* Blacklist / Do-Not-Rent Alert Banner */}
              {activeProfile.doNotRent && (
                <div className="rounded-lg border border-red-300 bg-red-50 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-red-800">BLACKLISTED — DO NOT RENT (DNR)</span>
                    {activeProfile.blacklistedAt && (
                      <span className="font-mono text-[10px] text-red-700">
                        {String(activeProfile.blacklistedAt).slice(0, 10)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-red-900">{activeProfile.dnrReason || "Restricted by management"}</p>
                  {activeProfile.blacklistedBy && (
                    <p className="text-[10px] text-red-700">Flagged by: {activeProfile.blacklistedBy}</p>
                  )}
                </div>
              )}

              {/* Tabs inside Guest 360 */}
              <div className="flex gap-1 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-1">
                {[
                  { id: "profile", label: "Identity & Prefs" },
                  { id: "history", label: `Stay History (${detail360?.stayHistory?.length ?? activeProfile.stays})` },
                  { id: "notes", label: `Notes (${detail360?.notes?.length ?? 0})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as typeof activeTab)}
                    className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                      activeTab === t.id ? "bg-light-primary text-light-on-primary" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {activeTab === "profile" && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded bg-slate-50 border border-slate-200 p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-slate-500">NIC / Passport</div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">
                        {activeProfile.idNumber ? `${activeProfile.idType || "ID"}: ${activeProfile.idNumber}` : "Not recorded"}
                      </div>
                      <div className="text-[11px] text-slate-500">{activeProfile.nationality || "Nationality —"}</div>
                    </div>
                    <div className="rounded bg-slate-50 border border-slate-200 p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Phone &amp; Email</div>
                      <div className="font-semibold text-slate-900 mt-0.5 flex items-center justify-between gap-1">
                        <span className="truncate">{activeProfile.phone || "No phone"}</span>
                        {activeProfile.phone && (
                          <button
                            type="button"
                            onClick={() => openWhatsAppLink(activeProfile.phone, `Hello ${activeProfile.name},`, activeProfile.name)}
                            className="text-[10px] text-emerald-700 font-bold hover:underline shrink-0"
                          >
                            WhatsApp
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{activeProfile.email}</div>
                    </div>
                    <div className="col-span-2 rounded bg-slate-50 border border-slate-200 p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Residential / Billing Address</div>
                      <div className="text-slate-800 mt-0.5">{activeProfile.address || "No street address saved yet."}</div>
                      {(activeProfile.dateOfBirth || activeProfile.vehiclePlate || activeProfile.emergencyContact) && (
                        <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-3">
                          {activeProfile.dateOfBirth && <span>DOB: {activeProfile.dateOfBirth}</span>}
                          {activeProfile.vehiclePlate && <span>Vehicle: {activeProfile.vehiclePlate}</span>}
                          {activeProfile.emergencyContact && <span>Emergency: {activeProfile.emergencyContact}</span>}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Interactive Preferences */}
                  <div className="space-y-1.5">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Guest Preferences &amp; Tags</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(activeProfile.preferences || []).map((pref) => (
                        <span
                          key={pref}
                          className="inline-flex items-center gap-1 rounded-full bg-light-secondary-container text-light-on-secondary-container px-2.5 py-0.5 font-label text-xs"
                        >
                          {pref}
                          <button
                            type="button"
                            onClick={() => removePreference(pref)}
                            className="hover:text-red-600 font-bold ml-0.5"
                            title="Remove preference"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                      {(activeProfile.preferences || []).length === 0 && (
                        <span className="text-xs text-slate-400">No preferences added yet.</span>
                      )}
                    </div>
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={quickPref}
                        onChange={(e) => setQuickPref(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void addQuickPreference(quickPref);
                          }
                        }}
                        placeholder="Add preference (e.g. Top Floor, Vegan)..."
                        className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addQuickPreference(quickPref)}
                        className="rounded bg-slate-900 text-white px-3 py-1 text-xs font-semibold"
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  {/* Staff Note */}
                  <div className="rounded bg-light-surface-container-low p-3 space-y-1 border border-slate-200">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Profile Alert / Staff Note</span>
                    <p className="font-body text-xs text-light-on-surface">
                      {activeProfile.staffNote || "No pinned profile note yet."}
                    </p>
                  </div>
                </div>
              )}

              {activeTab === "history" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded border border-slate-200 bg-slate-50 p-2">
                      <div className="text-[10px] text-slate-500">Total Stays</div>
                      <div className="font-mono text-sm font-bold text-slate-900">{activeProfile.stays}</div>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-2">
                      <div className="text-[10px] text-slate-500">Total Nights</div>
                      <div className="font-mono text-sm font-bold text-slate-900">{detail360?.totalNights ?? "—"}</div>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-2">
                      <div className="text-[10px] text-slate-500">Lifetime Spend</div>
                      <div className="font-mono text-sm font-bold text-[#0D3B2E]">
                        {currency} {activeProfile.lifetimeSpend.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>

                  {!canCrossPropVip && (
                    <button
                      type="button"
                      onClick={() =>
                        dispatchUpgradeBanner({
                          featureLabel: "Cross-Property Guest VIP Recognition",
                          tier: "enterprise",
                          description: "Share VIP preferences, lifetime spend, and stay notes automatically across all properties.",
                        })
                      }
                      className="w-full flex items-center justify-between rounded border border-slate-200 px-2.5 py-1.5 text-[11px] font-label text-light-primary hover:bg-slate-50"
                    >
                      <span>Cross-Property VIP Sync</span>
                      <PlanTierBadge tier="enterprise" />
                    </button>
                  )}

                  {detailLoading ? (
                    <div className="py-6 text-center text-xs text-slate-500">Loading stay history from reservations...</div>
                  ) : (detail360?.stayHistory || []).length > 0 ? (
                    <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                      {detail360!.stayHistory.map((stay) => (
                        <div key={stay.code} className="rounded-lg border border-slate-200 p-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-[#0D3B2E]">{stay.code}</span>
                              {stay.groupCode && (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] text-emerald-800">
                                  {stay.groupCode}
                                </span>
                              )}
                              <span className="text-slate-600">{stay.roomNumber} · {stay.roomType}</span>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                              {stay.bookingStatus}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>{stay.checkInDate} → {stay.checkOutDate} ({stay.nights} nts · {stay.channel})</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {stay.currency} {stay.totalAmount.toFixed(2)} ({stay.paymentStatus})
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : activeProfile.recentStays.length > 0 ? (
                    activeProfile.recentStays.map((stay) => (
                      <div key={stay.ref} className="flex justify-between text-xs py-1 border-b border-slate-100">
                        <span className="font-mono">{stay.ref} · {stay.date}</span>
                        <span className={`font-mono ${stay.paid ? "text-success" : "text-warning"}`}>{stay.amount}</span>
                      </div>
                    ))
                  ) : (
                    <p className="py-6 text-center text-xs text-slate-500">No reservations linked to this guest profile yet.</p>
                  )}
                </div>
              )}

              {activeTab === "notes" && (
                <div className="space-y-3">
                  <form onSubmit={submitGuestNote} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={noteCategory}
                        onChange={(e) => setNoteCategory(e.target.value as (typeof NOTE_CATEGORIES)[number])}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                      >
                        {NOTE_CATEGORIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={notePinned} onChange={(e) => setNotePinned(e.target.checked)} />
                        Pin to top
                      </label>
                    </div>
                    <textarea
                      rows={2}
                      required
                      minLength={2}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Log guest request, dietary note, housekeeping remark, or incident..."
                      className="w-full rounded border border-slate-300 bg-white p-2 text-xs"
                    />
                    <div className="flex justify-end">
                      <button type="submit" className="rounded bg-[#0D3B2E] text-white px-3 py-1 text-xs font-semibold">
                        + Add Note
                      </button>
                    </div>
                  </form>

                  <div className="max-h-[260px] overflow-y-auto space-y-2 pr-1">
                    {(detail360?.notes || []).map((n) => (
                      <div key={n.id} className={`rounded-lg border p-2.5 text-xs space-y-1 ${n.isPinned ? "border-amber-300 bg-amber-50/60" : "border-slate-200 bg-white"}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-slate-900 text-white px-1.5 py-0.5 text-[10px] font-semibold">{n.category}</span>
                            {n.isPinned && <span className="text-[10px] font-bold text-amber-800">PINNED</span>}
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono">{n.createdAt.slice(0, 10)} · {n.createdBy}</span>
                        </div>
                        <p className="text-slate-800">{n.note}</p>
                      </div>
                    ))}
                    {(detail360?.notes || []).length === 0 && (
                      <p className="py-4 text-center text-xs text-slate-400">No chronological staff notes recorded yet.</p>
                    )}
                  </div>
                </div>
              )}

              <Link
                href={`/reservations?new=1&guestName=${encodeURIComponent(activeProfile.name)}&email=${encodeURIComponent(activeProfile.email || "")}&phone=${encodeURIComponent(activeProfile.phone || "")}&channel=${encodeURIComponent(activeProfile.tier === "Corporate" ? "Corporate" : "Direct")}`}
                className={`w-full text-center rounded py-2 font-label text-label-md hover:opacity-90 ${
                  activeProfile.doNotRent
                    ? "bg-red-600 text-white"
                    : "bg-light-primary text-light-on-primary"
                }`}
              >
                {activeProfile.doNotRent ? "Book Anyway (DNR Alert Active)" : "New Reservation for Guest"}
              </Link>
            </>
          )}
        </aside>
      </div>

      {/* Add / Edit Full B6 Guest Profile Modal */}
      <Modal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        size="xl"
        title={editingCode ? `Edit Guest Profile · ${editingCode}` : "Create Guest 360 Profile"}
        subtitle="Identity documents (NIC/Passport), contact address, preferences & Blacklist/DNR controls"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <PassportOcrButton
            onExtracted={(res) => {
              if (res.fullName) setFormName(res.fullName);
              if (res.idType) setFormIdType(res.idType);
              if (res.idNumber) setFormIdNumber(res.idNumber);
              if (res.nationality) {
                setFormNationality(res.nationality);
                if (!formCity) setFormCity(res.nationality);
              }
              if (res.address) setFormAddress(res.address);
            }}
          />

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <label className="md:col-span-5 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Full Name *</span>
              <input required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Dilshan Perera" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Segment / Tier</span>
              <select value={formTier} onChange={(e) => setFormTier(e.target.value as typeof formTier)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm">
                <option value="First-Time">First-Time</option>
                <option value="Returning">Returning</option>
                <option value="VIP">VIP</option>
                <option value="Corporate">Corporate</option>
              </select>
            </label>
            <label className="md:col-span-4 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Company / Organization</span>
              <input value={formCompany} onChange={(e) => setFormCompany(e.target.value)} placeholder="Optional corporate account" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </label>

            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">ID Document Type</span>
              <select value={formIdType} onChange={(e) => setFormIdType(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm">
                <option value="NIC">National ID (NIC)</option>
                <option value="Passport">Passport</option>
                <option value="Driving License">Driving License</option>
                <option value="Other">Other Gov ID</option>
              </select>
            </label>
            <label className="md:col-span-4 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">NIC / Passport Number</span>
              <input value={formIdNumber} onChange={(e) => setFormIdNumber(e.target.value)} placeholder="e.g. 941234567V or N1234567" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono" />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Nationality</span>
              <input value={formNationality} onChange={(e) => setFormNationality(e.target.value)} placeholder="e.g. Sri Lankan" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </label>
            <label className="md:col-span-2 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Date of Birth</span>
              <input type="date" value={formDob} onChange={(e) => setFormDob(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono" />
            </label>

            <label className="md:col-span-4 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Phone / WhatsApp</span>
              <input value={formPhone} onChange={(e) => setFormPhone(e.target.value)} placeholder="+94 77..." className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </label>
            <label className="md:col-span-4 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Email</span>
              <input type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="guest@domain.com" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </label>
            <label className="md:col-span-4 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">City / Origin</span>
              <input value={formCity} onChange={(e) => setFormCity(e.target.value)} placeholder="Colombo / Zurich" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </label>

            <label className="md:col-span-6 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Street / Billing Address</span>
              <input value={formAddress} onChange={(e) => setFormAddress(e.target.value)} placeholder="No. 42, Galle Road, Colombo 03" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Emergency Contact</span>
              <input value={formEmergency} onChange={(e) => setFormEmergency(e.target.value)} placeholder="Name & phone" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Vehicle Plate</span>
              <input value={formVehicle} onChange={(e) => setFormVehicle(e.target.value)} placeholder="WP CAB-1234" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono" />
            </label>
          </div>

          {/* Preferences Selector */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-600">Room &amp; Service Preferences</span>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_PREFERENCES.map((p) => {
                const active = formPrefs.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => toggleFormPref(p)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold border ${
                      active ? "bg-[#0D3B2E] text-white border-[#0D3B2E]" : "bg-white text-slate-600 border-slate-300"
                    }`}
                  >
                    {active ? "✓ " : "+ "}
                    {p}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customPrefInput}
                onChange={(e) => setCustomPrefInput(e.target.value)}
                placeholder="Add custom preference..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (customPrefInput.trim()) {
                    toggleFormPref(customPrefInput.trim());
                    setCustomPrefInput("");
                  }
                }}
                className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold"
              >
                Add Tag
              </button>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-600">Pinned Staff Note</span>
            <textarea rows={2} value={formStaffNote} onChange={(e) => setFormStaffNote(e.target.value)} placeholder="Important guest remarks visible at Front Desk..." className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
          </label>

          {/* Blacklist & VIP Flags */}
          <div className="rounded-xl border border-red-200 bg-red-50/50 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-red-900 cursor-pointer">
                <input type="checkbox" checked={formDnr} onChange={(e) => setFormDnr(e.target.checked)} className="rounded border-red-400 text-red-600" />
                Blacklist Guest (Do-Not-Rent / DNR Alert at Booking &amp; Check-In)
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-900 cursor-pointer">
                <input type="checkbox" checked={formVip} onChange={(e) => setFormVip(e.target.checked)} className="rounded border-amber-400 text-amber-600" />
                VIP Guest Recognition
              </label>
            </div>
            {formDnr && (
              <input
                type="text"
                required
                minLength={4}
                value={formDnrReason}
                onChange={(e) => setFormDnrReason(e.target.value)}
                placeholder="Mandatory audit reason for blacklisting (e.g. Property damage / Unpaid balance)..."
                className="w-full rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs"
              />
            )}
          </div>

          {guestError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{guestError}</div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={() => setProfileModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-[#0D3B2E] text-white px-5 py-2 text-sm font-semibold">
              {editingCode ? "Save Changes" : "Create Guest Profile"}
            </button>
          </div>
        </form>
      </Modal>

      <GuestDuplicateMergeModal
        open={dupOpen}
        onClose={() => setDupOpen(false)}
        currency={currency}
        onMerged={(msg) => {
          notify(msg);
          void reload();
        }}
      />
    </>
  );
}
