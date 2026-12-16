"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  const [guestError, setGuestError] = useState("");

  const [selectedId, setSelectedId] = useState<string>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [localSearch, setLocalSearch] = useState("");
  const [segment, setSegment] = useState("All Segments");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [dupOpen, setDupOpen] = useState(false);
  const [guestNotice, setGuestNotice] = useState("");

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newIdType, setNewIdType] = useState("");
  const [newIdNumber, setNewIdNumber] = useState("");
  const [newNationality, setNewNationality] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newTier, setNewTier] = useState<"VIP" | "Corporate" | "First-Time">("First-Time");

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return guests.filter((g) => {
      if (q) {
        const hit =
          g.name.toLowerCase().includes(q) ||
          g.email.toLowerCase().includes(q) ||
          g.phone.toLowerCase().includes(q) ||
          g.location.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (segment === "VIP / Repeat" && g.tier !== "VIP") return false;
      if (segment === "Corporate" && g.tier !== "Corporate") return false;
      if (segment === "First-Time" && g.tier !== "First-Time") return false;
      return true;
    });
  }, [guests, localSearch, globalSearch, segment]);

  const selected = guests.find((g) => g.id === selectedId) ?? filtered[0] ?? guests[0] ?? null;

  useEffect(() => {
    setPage(1);
  }, [localSearch, globalSearch, segment]);

  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const handleAddGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setGuestError("");
    try {
      if (isLive) {
        const created = await apiFetch<Guest>("/guests", {
          method: "POST",
          body: JSON.stringify({
            name: newName.trim(),
            email: newEmail.trim() || "guest@example.com",
            phone: newPhone.trim(),
            city: newCity,
            tier: newTier,
            idType: newIdType,
            idNumber: newIdNumber,
            nationality: newNationality,
            address: newAddress,
          }),
        });
        await reload();
        setSelectedId(created.id);
      } else {
        const parts = newName.trim().split(/\s+/);
        const initials = parts
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() ?? "")
          .join("");
        const created: Guest = {
          id: `G-0${guests.length + 1}`,
          initials: initials || "GS",
          name: newName.trim(),
          tier: newTier,
          location: `${newCity} · ${newTier}`,
          status: "Upcoming",
          email: newEmail.trim() || "guest@example.com",
          phone: newPhone.trim(),
          stays: 1,
          lastVisit: new Date().toISOString().slice(0, 10),
          lifetimeSpend: 0,
          preferences: ["Standard Pillows"],
          staffNote: "Newly created guest profile.",
          recentStays: [],
        };
        setGuests([created, ...guests]);
        setSelectedId(created.id);
      }
      setNewName("");
      setNewEmail("");
      setNewPhone("");
      setAddModalOpen(false);
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : "Could not create guest profile.");
    }
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Guest Directory &amp; CRM
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {guests.length.toLocaleString("en-US")} guest profiles · Preferences, stay
            history, and billing records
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
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span>Add Guest Profile</span>
          </button>
        </div>
      </div>

      {guestNotice && (
        <div className="rounded border border-emerald-200 bg-emerald-50 px-4 py-2 text-body-sm text-emerald-900">
          {guestNotice}
        </div>
      )}

      {/* Search & Segment Filters */}
      <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm flex-1">
          <label className="relative flex items-center w-full sm:w-72">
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
              placeholder="Search name, email, phone, or company..."
              className="w-full rounded bg-light-surface-container-low border border-light-outline-variant pl-9 pr-3 py-1.5 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-accent focus:ring-1 focus:ring-accent"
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
          </select>
        </div>
        <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
          Showing {filtered.length} of {guests.length.toLocaleString("en-US")}
        </span>
      </div>

      {/* Directory Table + Guest Profile Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
        <div className="xl:col-span-8 w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Guest
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Contact
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Stays
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Last Visit
                </th>
                <th scope="col" className="px-gutter-md py-3 text-right font-label text-label-sm uppercase text-light-on-surface-variant">
                  Lifetime
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-gutter-md py-8 text-center font-body text-body-sm text-light-on-surface-variant">
                    No guest profiles found yet. Click &ldquo;Add Guest Profile&rdquo; to create one.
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
                        isSelected ? "bg-light-primary-container/40" : "hover:bg-light-surface-container-low/60"
                      }`}
                    >
                      <td className="px-gutter-md py-3">
                        <span className="font-body text-body-md text-light-on-surface">
                          {guest.name}
                        </span>
                        {guest.tier === "VIP" && (
                          <span className="ml-1.5 inline-flex rounded-full bg-light-secondary-container text-light-on-secondary-container px-2 py-0.5 font-label text-label-sm">
                            VIP
                          </span>
                        )}
                      </td>
                      <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant">
                        {guest.email}
                        <br />
                        {guest.phone}
                      </td>
                      <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {guest.stays}
                      </td>
                      <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {guest.lastVisit}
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

        {/* Contextual Guest Profile Panel */}
        <aside className="xl:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          {!selected ? (
            <div className="py-10 text-center space-y-2">
              <p className="font-headline text-title-md text-light-on-surface">No guest selected</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Add a guest profile or create a reservation to build your hotel CRM.
              </p>
            </div>
          ) : (
            <>
              <header className="flex items-start justify-between border-b border-light-outline-variant pb-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md">
                    {selected.initials}
                  </span>
                  <div>
                    <h2 className="font-headline text-headline-md text-light-on-surface">
                      {selected.name}
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {selected.location}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                    selected.status === "In-House"
                      ? "bg-success-container text-on-success-container"
                      : "bg-light-secondary-container text-light-on-secondary-container"
                  }`}
                >
                  {selected.status}
                </span>
              </header>

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Preferences
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selected.preferences.map((pref) => (
                    <span
                      key={pref}
                      className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-2.5 py-0.5 font-label text-label-sm"
                    >
                      {pref}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded bg-light-surface-container-low p-gutter-sm flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Staff Note
                </span>
                <p className="font-body text-body-sm text-light-on-surface">{selected.staffNote}</p>
              </div>

              <div className="flex flex-col gap-gutter-xs border-t border-light-outline-variant pt-gutter-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Recent Stays &amp; Payments
                  </span>
                  {!canCrossPropVip && (
                    <button
                      type="button"
                      onClick={() =>
                        dispatchUpgradeBanner({
                          featureLabel: "Cross-Property Guest VIP Recognition",
                          tier: "enterprise",
                          description:
                            "Share VIP preferences, lifetime spend, and stay notes automatically across all properties in your hotel collection.",
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-[11px] font-label text-light-primary hover:underline"
                    >
                      <span>Cross-Property VIP Sync</span>
                      <PlanTierBadge tier="enterprise" />
                    </button>
                  )}
                </div>
                {selected.recentStays.length > 0 ? (
                  selected.recentStays.map((stay) => (
                    <div key={stay.ref} className="flex justify-between font-body text-body-sm py-1">
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {stay.ref} · {stay.date}
                      </span>
                      <span
                        className={`font-mono text-mono-sm tabular-nums ${
                          stay.paid ? "text-success" : "text-warning"
                        }`}
                      >
                        {stay.amount}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    No previous stays recorded.
                  </p>
                )}
              </div>

              <Link
                href={`/reservations?new=1&guestName=${encodeURIComponent(selected.name)}&email=${encodeURIComponent(selected.email || "")}&phone=${encodeURIComponent(selected.phone || "")}&channel=${encodeURIComponent(selected.tier === "Corporate" ? "Corporate" : "Direct")}`}
                className="w-full text-center rounded bg-light-primary text-light-on-primary py-2 font-label text-label-md hover:opacity-90"
              >
                New Reservation for Guest
              </Link>
            </>
          )}
        </aside>
      </div>

      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Guest Profile"
        subtitle="Create tenant-scoped guest profile via guest-service"
      >
        <form onSubmit={handleAddGuest} className="flex flex-col gap-gutter-md">
          <PassportOcrButton
            onExtracted={(res) => {
              if (res.fullName) setNewName(res.fullName);
              if (res.idType) setNewIdType(res.idType);
              if (res.idNumber) setNewIdNumber(res.idNumber);
              if (res.nationality) {
                setNewNationality(res.nationality);
                if (!newCity) setNewCity(res.nationality);
              }
              if (res.address) setNewAddress(res.address);
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Full Name
              </span>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Sophie Laurent"
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Segment</span>
              <select
                value={newTier}
                onChange={(e) => setNewTier(e.target.value as "VIP" | "Corporate" | "First-Time")}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option value="VIP">VIP</option>
                <option value="Corporate">Corporate</option>
                <option value="First-Time">First-Time</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Email</span>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="sophie@domain.ch"
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Phone</span>
              <input
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+41 79 200 11 22"
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Location</span>
            <input
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
            />
          </label>
          {guestError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {guestError}
            </div>
          )}
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
            >
              Create Profile
            </button>
          </div>
        </form>
      </Modal>
      <GuestDuplicateMergeModal
        open={dupOpen}
        onClose={() => setDupOpen(false)}
        currency={currency}
        onMerged={(msg) => {
          setGuestNotice(msg);
          void reload();
        }}
      />
    </>
  );
}
