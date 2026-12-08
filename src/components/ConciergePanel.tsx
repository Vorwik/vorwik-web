"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { apiFetch } from "@/lib/api";
import { compressImageToDataUrl } from "@/lib/imageCompress";
import { buildPartnerRelayMessage, openWhatsAppLink } from "@/lib/whatsapp";

interface ConciergeMenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  requiresPartner?: boolean;
  partnerCategory?: string;
}

interface TrustedPartner {
  id: string;
  name: string;
  serviceCategory: string;
  whatsappPhone: string;
  vehiclePlate: string;
  photoDataUrl: string;
  defaultGuestPrice: number;
  partnerPayoutCost: number;
  hotelMargin: number;
  notes: string;
  ratingAvg: number;
  ratingCount: number;
  sortPriority: number;
  isActive: boolean;
}

interface PartnerJobRow {
  id: string;
  reservationCode: string;
  roomNumber: string;
  guestName: string;
  partnerId: string | null;
  partnerName: string;
  partnerPhone: string;
  vehiclePlate: string;
  partnerPhoto: string;
  serviceCategory: string;
  itemName: string;
  pickupCode: string;
  pickupDetails: string;
  guestPrice: number;
  partnerCost: number;
  hotelMargin: number;
  currencyCode: string;
  status: string;
  folioCode: string;
  driverLink?: string;
  guestRating: number | null;
  escalated: boolean;
  suggestedNextPartner: {
    id: string;
    name: string;
    whatsappPhone: string;
    vehiclePlate: string;
  } | null;
  createdAt: string;
}

interface ConciergeRequestRow {
  id: string;
  reservationCode: string;
  roomNumber: string;
  guestName: string;
  itemName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes: string;
  status: string;
  postedToFolio: boolean;
  handledBy: string;
  createdAt: string;
}

interface PartnerPayoutGroup {
  partnerId: string;
  partnerName: string;
  partnerPhone: string;
  serviceCategory: string;
  currencyCode: string;
  jobCount: number;
  totalGuestPaid: number;
  totalPartnerOwed: number;
  totalHotelMargin: number;
  whatsappSummaryText: string;
}

interface PayoutSummaryResponse {
  currencyCode: string;
  totalPartnersPending: number;
  totalPartnerOwed: number;
  totalHotelMargin: number;
  partners: PartnerPayoutGroup[];
}

export function ConciergePanel() {
  const { openSalesModal } = useAppContext();
  const { status: authStatus, activeProperty, hasPermission, hasFeature, entitlements } = useBackend();
  const propUuid = activeProperty?.uuid;
  const currency = activeProperty?.currencyCode || "USD";
  const canManageMenu = hasPermission("property:manage");
  const canSettlePayout = hasPermission("billing:refund");
  const enabled = hasFeature("qr_concierge");

  const [requests, setRequests] = useState<ConciergeRequestRow[]>([]);
  const [menu, setMenu] = useState<ConciergeMenuItem[]>([]);
  const [partners, setPartners] = useState<TrustedPartner[]>([]);
  const [partnerJobs, setPartnerJobs] = useState<PartnerJobRow[]>([]);
  const [payouts, setPayouts] = useState<PayoutSummaryResponse | null>(null);
  const [activeTab, setActiveTab] = useState<"partners_jobs" | "requests" | "trusted_partners" | "payouts">("partners_jobs");
  const [showMenuEditor, setShowMenuEditor] = useState(false);

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCat, setNewCat] = useState("upsell");
  const [newPrice, setNewPrice] = useState("25");

  // Trusted Partner form
  const [pName, setPName] = useState("");
  const [pCat, setPCat] = useState("transfer");
  const [pPhone, setPPhone] = useState("");
  const [pPlate, setPPlate] = useState("");
  const [pGuestPrice, setPGuestPrice] = useState("35");
  const [pCost, setPCost] = useState("28");
  const [pPhoto, setPPhoto] = useState("");
  const [pBusy, setPBusy] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (authStatus !== "live" || !propUuid || !enabled) return;
    try {
      const [reqs, items, pList, pJobs, paySum] = await Promise.all([
        apiFetch<ConciergeRequestRow[]>("/concierge/requests", { propertyId: propUuid }),
        apiFetch<ConciergeMenuItem[]>("/concierge/menu", { propertyId: propUuid }),
        apiFetch<TrustedPartner[]>("/partners", { propertyId: propUuid }),
        apiFetch<PartnerJobRow[]>("/partner-jobs", { propertyId: propUuid }),
        apiFetch<PayoutSummaryResponse>("/partners/payout-summary", { propertyId: propUuid }).catch(() => null),
      ]);
      setRequests(reqs);
      setMenu(items);
      setPartners(pList);
      setPartnerJobs(pJobs);
      setPayouts(paySum);
    } catch {
      // ignore
    }
  }, [authStatus, propUuid, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  if (!enabled) {
    return (
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">
              lock
            </span>
            <h2 className="font-headline text-title-md text-light-on-surface">
              In-Room QR Digital Concierge &amp; Upsell Queue
            </h2>
            <span className="rounded-full bg-warning-container text-on-warning-container px-2.5 py-0.5 font-label text-[11px]">
              Pro Feature · Current: {entitlements?.packageName ?? "Starter"}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Let guests scan a room QR tent card to order late checkout, airport transfers, or extra towels and post charges directly to Folio Window 2.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openSalesModal("In-Room QR Digital Concierge & Upsell Menu")}
          className="shrink-0 rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm hover:opacity-95"
        >
          Upgrade to Unlock →
        </button>
      </section>
    );
  }

  const handleAction = async (req: ConciergeRequestRow, nextStatus: string, postToFolio: boolean) => {
    setBusyId(req.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ postedToFolio: boolean; folioCode: string | null }>(
        `/concierge/requests/${req.id}/action`,
        {
          method: "POST",
          body: JSON.stringify({ status: nextStatus, postToFolio }),
        }
      );
      await load();
      setNotice(
        res.postedToFolio && res.folioCode
          ? `Approved ${req.itemName} for ${req.roomNumber} & posted ${currency} ${req.totalPrice.toFixed(2)} to Folio ${res.folioCode} (Window 2).`
          : `Updated ${req.itemName} (${req.roomNumber}) → ${nextStatus}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !propUuid) return;
    setError(null);
    try {
      await apiFetch("/concierge/menu", {
        method: "POST",
        propertyId: propUuid,
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          category: newCat,
          price: Number(newPrice) || 0,
        }),
      });
      setNewName("");
      setNewDesc("");
      setNewPrice("25");
      await load();
      setNotice("Added new item to In-Room QR Concierge menu.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add menu item");
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await apiFetch(`/concierge/menu/${id}`, { method: "DELETE" });
      await load();
    } catch {
      // ignore
    }
  };

  const handlePartnerPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 0.78);
      setPPhoto(dataUrl);
    } catch {
      setError("Could not process partner photo");
    }
  };

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pPhone.trim() || !propUuid) return;
    setPBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/partners", {
        method: "POST",
        propertyId: propUuid,
        body: JSON.stringify({
          name: pName.trim(),
          serviceCategory: pCat,
          whatsappPhone: pPhone.trim(),
          vehiclePlate: pPlate.trim(),
          photoDataUrl: pPhoto,
          defaultGuestPrice: Number(pGuestPrice) || 0,
          partnerPayoutCost: Number(pCost) || 0,
        }),
      });
      setPName("");
      setPPhone("");
      setPPlate("");
      setPPhoto("");
      await load();
      setNotice("Trusted Partner added! Guests requesting this category will automatically get their 4-digit pickup code.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add partner");
    } finally {
      setPBusy(false);
    }
  };

  const handleRemovePartner = async (id: string) => {
    try {
      await apiFetch(`/partners/${id}`, { method: "DELETE" });
      await load();
    } catch {
      // ignore
    }
  };

  const handleJobTransition = async (
    job: PartnerJobRow,
    action: "relayed" | "confirmed" | "done" | "cancelled" | "reassign",
    partnerId?: string
  ) => {
    setBusyId(job.id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/partner-jobs/${job.id}/transition`, {
        method: "POST",
        body: JSON.stringify({ action, partnerId }),
      });
      await load();
      setNotice(
        action === "done"
          ? `Job completed & Folio Window 2 finalized (${currency} ${job.guestPrice.toFixed(2)}).`
          : action === "cancelled"
          ? `Partner job cancelled & pending Folio Window 2 charge voided.`
          : `Partner job updated → ${action}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update partner job");
    } finally {
      setBusyId(null);
    }
  };

  const handleWhatsAppRelay = async (job: PartnerJobRow) => {
    const msg = buildPartnerRelayMessage({
      guestName: job.guestName,
      roomNumber: job.roomNumber,
      itemName: job.itemName,
      pickupCode: job.pickupCode,
      pickupDetails: job.pickupDetails,
      driverLink: job.driverLink,
    });
    openWhatsAppLink(job.partnerPhone, msg);
    if (job.status === "requested") {
      await handleJobTransition(job, "relayed");
    }
  };

  const handleSettlePayout = async (group: PartnerPayoutGroup) => {
    if (!group.partnerId || !propUuid) return;
    setBusyId(group.partnerId);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        settledCount: number;
        expenseCode: string | null;
        totalPartnerPaid: number;
        totalHotelMargin: number;
      }>(`/partners/${group.partnerId}/settle-payout`, {
        method: "POST",
        propertyId: propUuid,
        body: JSON.stringify({ paymentMethod: "Cash / Bank Transfer" }),
      });
      await load();
      setNotice(
        `Settled ${res.settledCount} job(s) for ${group.partnerName} (${currency} ${res.totalPartnerPaid.toLocaleString()}) & posted to Hotel P&L (${res.expenseCode}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not settle payout");
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = requests.filter((r) => r.status === "Pending").length;
  const activeJobsCount = partnerJobs.filter((j) => ["requested", "relayed", "confirmed"].includes(j.status)).length;

  return (
    <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              In-Room QR Concierge &amp; Upsell Requests
            </h2>
            {pendingCount > 0 && (
              <span className="rounded-full bg-light-primary text-light-on-primary px-2.5 py-0.5 font-mono text-[11px]">
                {pendingCount} Pending
              </span>
            )}
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Live guest requests scanned from room QR cards — approve paid upgrades to post directly to Folio Window 2
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm hover:bg-light-surface-container-low"
          >
            Refresh
          </button>
          {canManageMenu && (
            <button
              type="button"
              onClick={() => setShowMenuEditor((v) => !v)}
              className="rounded border border-light-primary text-light-primary px-3 py-1.5 font-label text-label-sm hover:bg-light-primary-container/30"
            >
              {showMenuEditor ? "Hide Upsell Menu" : `Edit Upsell Menu (${menu.length})`}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded border border-success/40 bg-success-container/40 px-3.5 py-2 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-3.5 py-2 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {showMenuEditor && canManageMenu && (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 space-y-3">
          <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <input
              required
              placeholder="Upsell / Service Name (e.g. Floating Breakfast)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="sm:col-span-4 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-body-sm"
            />
            <input
              placeholder="Short description"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="sm:col-span-3 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-body-sm"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="sm:col-span-2 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 text-body-sm"
            >
              <option value="upsell">Upsell</option>
              <option value="transport">Transport</option>
              <option value="housekeeping">Housekeeping</option>
              <option value="front_desk">Front Desk</option>
            </select>
            <input
              type="number"
              min={0}
              step="0.01"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="sm:col-span-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-mono text-body-sm"
            />
            <button
              type="submit"
              className="sm:col-span-2 rounded bg-light-primary text-light-on-primary py-1.5 px-3 font-label text-label-sm"
            >
              + Add Item
            </button>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {menu.map((item) => (
              <div
                key={item.id}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{item.name}</div>
                  <div className="text-light-on-surface-variant font-mono">
                    {item.price > 0 ? `${currency} ${item.price.toFixed(2)}` : "Free"} · {item.category}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteItem(item.id)}
                  className="text-light-error hover:underline shrink-0"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-Tabs: Partner Dispatch / QR Requests / Trusted Partners */}
      <div className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("partners_jobs")}
          className={`px-3 py-1.5 rounded font-label text-xs ${
            activeTab === "partners_jobs"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Partner Dispatch ({activeJobsCount} active)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("requests")}
          className={`px-3 py-1.5 rounded font-label text-xs ${
            activeTab === "requests"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          QR Concierge Queue ({pendingCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("trusted_partners")}
          className={`px-3 py-1.5 rounded font-label text-xs ${
            activeTab === "trusted_partners"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Trusted Partners ({partners.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("payouts")}
          className={`px-3 py-1.5 rounded font-label text-xs ${
            activeTab === "payouts"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Weekly Payouts ({payouts?.totalPartnersPending ?? 0})
        </button>
      </div>

      {activeTab === "payouts" ? (
        !payouts || payouts.partners.length === 0 ? (
          <div className="rounded-md border border-dashed border-light-outline-variant p-6 text-center text-body-sm text-light-on-surface-variant">
            All completed partner jobs are settled! When a partner finishes a job (status <strong>Done</strong>), their weekly payout &amp; hotel margin appear here.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span>
                Total Owed to Partners:{" "}
                <strong className="text-light-on-surface">
                  {currency} {payouts.totalPartnerOwed.toLocaleString()}
                </strong>
              </span>
              <span className="text-light-primary">
                Net Hotel Commission Earned: <strong>+{currency} {payouts.totalHotelMargin.toLocaleString()}</strong>
              </span>
            </div>
            <div className="divide-y divide-light-outline-variant rounded-md border border-light-outline-variant">
              {payouts.partners.map((g) => (
                <div key={g.partnerId || g.partnerName} className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="font-label text-label-md text-light-on-surface">{g.partnerName}</strong>
                      <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-2 py-0.5 font-mono text-[11px]">
                        {g.jobCount} job{g.jobCount === 1 ? "" : "s"}
                      </span>
                    </div>
                    <p className="text-xs text-light-on-surface-variant font-mono">
                      Guest Paid: {currency} {g.totalGuestPaid.toLocaleString()} ·{" "}
                      <strong className="text-light-on-surface">
                        You owe {g.partnerName}: {currency} {g.totalPartnerOwed.toLocaleString()}
                      </strong>{" "}
                      · <span className="text-light-primary">Hotel Margin: +{currency} {g.totalHotelMargin.toLocaleString()}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openWhatsAppLink(g.partnerPhone, g.whatsappSummaryText)}
                      className="rounded bg-[#16A34A] text-white px-3 py-1.5 font-label text-xs hover:opacity-95"
                    >
                      WhatsApp Payout →
                    </button>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(g.whatsappSummaryText)}
                      className="rounded border border-light-outline-variant px-2.5 py-1.5 font-label text-xs"
                    >
                      Copy Text
                    </button>
                    {canSettlePayout && g.partnerId && (
                      <button
                        type="button"
                        disabled={busyId === g.partnerId}
                        onClick={() => handleSettlePayout(g)}
                        className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-xs disabled:opacity-50"
                      >
                        {busyId === g.partnerId ? "Settling..." : "Mark Paid & Post to P&L"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      ) : activeTab === "partners_jobs" ? (
        partnerJobs.length === 0 ? (
          <div className="rounded-md border border-dashed border-light-outline-variant p-6 text-center text-body-sm text-light-on-surface-variant">
            No partner dispatch jobs yet. Add a Trusted Driver/Partner in the <strong>Trusted Partners</strong> tab — when a guest requests a ride or service via QR, it pops up here with a 4-digit code &amp; 1-tap WhatsApp relay.
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant rounded-md border border-light-outline-variant">
            {partnerJobs.map((job) => (
              <div key={job.id} className="p-3.5 space-y-2">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {job.partnerPhoto ? (
                      <img
                        src={job.partnerPhoto}
                        alt={job.partnerName}
                        className="w-10 h-10 rounded-full object-cover border border-light-outline-variant shrink-0"
                      />
                    ) : (
                      <span className="w-10 h-10 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-xs shrink-0">
                        {job.partnerName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="font-label text-label-md text-light-on-surface">
                          {job.roomNumber} · {job.itemName}
                        </strong>
                        <span className="rounded bg-light-primary text-light-on-primary px-2 py-0.5 font-mono text-[11px] font-bold">
                          CODE {job.pickupCode}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-label uppercase ${
                            job.status === "done"
                              ? "bg-success-container text-on-success-container"
                              : job.status === "cancelled"
                              ? "bg-light-error-container text-light-on-error-container"
                              : job.status === "confirmed"
                              ? "bg-light-secondary-container text-light-on-secondary-container"
                              : "bg-warning-container text-on-warning-container"
                          }`}
                        >
                          {job.status}
                        </span>
                        {job.escalated && (
                          <span className="rounded-full bg-light-error text-light-on-error px-2 py-0.5 text-[11px] font-label">
                            &gt;10m Unconfirmed!
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-light-on-surface-variant">
                        Guest: <strong>{job.guestName}</strong> ({job.reservationCode}) · Partner:{" "}
                        <strong>{job.partnerName}</strong>
                        {job.vehiclePlate ? ` (${job.vehiclePlate})` : ""} · Folio:{" "}
                        <span className="font-mono">
                          {currency} {job.guestPrice.toFixed(0)}
                        </span>{" "}
                        (Margin: +{currency} {job.hotelMargin.toFixed(0)})
                        {job.pickupDetails ? ` · "${job.pickupDetails}"` : ""}
                      </p>
                      {job.guestRating && (
                        <p className="text-xs text-light-primary font-mono">
                          Guest Rating: {"★".repeat(job.guestRating)} ({job.guestRating}/5)
                        </p>
                      )}
                    </div>
                  </div>

                  {["requested", "relayed", "confirmed"].includes(job.status) && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleWhatsAppRelay(job)}
                        className="rounded bg-[#16A34A] text-white px-3 py-1.5 font-label text-xs hover:opacity-95"
                      >
                        WhatsApp Relay →
                      </button>
                      {job.status !== "confirmed" && (
                        <button
                          type="button"
                          disabled={busyId === job.id}
                          onClick={() => handleJobTransition(job, "confirmed")}
                          className="rounded border border-light-primary text-light-primary px-2.5 py-1.5 font-label text-xs"
                        >
                          Confirm
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleJobTransition(job, "done")}
                        className="rounded bg-light-primary text-light-on-primary px-2.5 py-1.5 font-label text-xs"
                      >
                        Mark Done
                      </button>
                      {job.escalated && job.suggestedNextPartner && (
                        <button
                          type="button"
                          disabled={busyId === job.id}
                          onClick={() => handleJobTransition(job, "reassign", job.suggestedNextPartner!.id)}
                          className="rounded bg-warning-container text-on-warning-container px-2.5 py-1.5 font-label text-xs"
                        >
                          Reassign → {job.suggestedNextPartner.name}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleJobTransition(job, "cancelled")}
                        className="rounded border border-light-error/40 text-light-error px-2.5 py-1.5 font-label text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : activeTab === "trusted_partners" ? (
        <div className="space-y-4">
          {canManageMenu && (
            <form
              onSubmit={handleAddPartner}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <label className="sm:col-span-3 flex flex-col gap-1 text-xs">
                <span className="font-label text-light-on-surface-variant">Partner Name *</span>
                <input
                  required
                  placeholder="e.g. Ravi (Tuk-Tuk)"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-sm"
                />
              </label>
              <label className="sm:col-span-2 flex flex-col gap-1 text-xs">
                <span className="font-label text-light-on-surface-variant">Category</span>
                <select
                  value={pCat}
                  onChange={(e) => setPCat(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 text-body-sm"
                >
                  <option value="transfer">Transfer / Driver</option>
                  <option value="tour">Guide / Tour</option>
                  <option value="laundry">Laundry</option>
                  <option value="wellness">Massage / Spa</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="sm:col-span-2 flex flex-col gap-1 text-xs">
                <span className="font-label text-light-on-surface-variant">WhatsApp *</span>
                <input
                  required
                  placeholder="+94 77 123 4567"
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-sm font-mono"
                />
              </label>
              <label className="sm:col-span-1 flex flex-col gap-1 text-xs">
                <span className="font-label text-light-on-surface-variant">Plate</span>
                <input
                  placeholder="CAR-1234"
                  value={pPlate}
                  onChange={(e) => setPPlate(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 text-body-sm font-mono"
                />
              </label>
              <label className="sm:col-span-1 flex flex-col gap-1 text-xs">
                <span className="font-label text-light-on-surface-variant">Guest ({currency})</span>
                <input
                  type="number"
                  min={0}
                  value={pGuestPrice}
                  onChange={(e) => setPGuestPrice(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 text-body-sm font-mono"
                />
              </label>
              <label className="sm:col-span-1 flex flex-col gap-1 text-xs">
                <span className="font-label text-light-on-surface-variant">Payout ({currency})</span>
                <input
                  type="number"
                  min={0}
                  value={pCost}
                  onChange={(e) => setPCost(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 text-body-sm font-mono"
                />
              </label>
              <label className="sm:col-span-1 flex flex-col gap-1 text-xs">
                <span className="font-label text-light-on-surface-variant">Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePartnerPhotoUpload(e.target.files?.[0])}
                  className="text-[11px]"
                />
              </label>
              <button
                type="submit"
                disabled={pBusy}
                className="sm:col-span-1 rounded bg-light-primary text-light-on-primary py-1.5 px-3 font-label text-xs"
              >
                {pBusy ? "..." : "+ Add"}
              </button>
            </form>
          )}

          {partners.length === 0 ? (
            <p className="text-body-sm text-light-on-surface-variant">
              No trusted partners added yet. Add your trusted local driver, guide, or laundry partner above — no app or account needed for them!
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {partners.map((pt) => (
                <div
                  key={pt.id}
                  className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {pt.photoDataUrl ? (
                      <img
                        src={pt.photoDataUrl}
                        alt={pt.name}
                        className="w-10 h-10 rounded-full object-cover border border-light-outline-variant shrink-0"
                      />
                    ) : (
                      <span className="w-10 h-10 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center font-label text-xs shrink-0">
                        {pt.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 space-y-0.5 text-xs">
                      <div className="font-label text-label-md text-light-on-surface truncate">{pt.name}</div>
                      <div className="font-mono text-light-on-surface-variant">
                        {pt.serviceCategory} {pt.vehiclePlate ? `· ${pt.vehiclePlate}` : ""}
                      </div>
                      <div className="font-mono text-light-on-surface-variant">{pt.whatsappPhone}</div>
                      <div className="font-mono text-light-primary">
                        Guest {currency} {pt.defaultGuestPrice} · Pay {currency} {pt.partnerPayoutCost} (+{currency}{" "}
                        {pt.hotelMargin})
                      </div>
                      <div className="font-mono text-[11px] text-light-on-surface-variant">
                        Rating: ★ {pt.ratingAvg.toFixed(1)} ({pt.ratingCount})
                      </div>
                    </div>
                  </div>
                  {canManageMenu && (
                    <button
                      type="button"
                      onClick={() => handleRemovePartner(pt.id)}
                      className="text-xs text-light-error hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-md border border-dashed border-light-outline-variant p-6 text-center text-body-sm text-light-on-surface-variant">
          No guest QR concierge requests yet. Print your room QR tent cards from the <strong>Rooms</strong> page to start generating in-stay upsells!
        </div>
      ) : (
        <div className="divide-y divide-light-outline-variant rounded-md border border-light-outline-variant">
          {requests.map((req) => (
            <div
              key={req.id}
              className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-label text-label-md text-light-on-surface">
                    {req.roomNumber} · {req.itemName}
                    {req.quantity > 1 ? ` ×${req.quantity}` : ""}
                  </strong>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-label ${
                      req.status === "Completed"
                        ? "bg-success-container text-on-success-container"
                        : req.status === "Declined"
                        ? "bg-light-error-container text-light-on-error-container"
                        : "bg-warning-container text-on-warning-container"
                    }`}
                  >
                    {req.status}
                  </span>
                  {req.postedToFolio && (
                    <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-2 py-0.5 text-[11px] font-mono">
                      Posted Folio W2 ✓
                    </span>
                  )}
                </div>
                <p className="text-xs text-light-on-surface-variant">
                  {req.guestName} ({req.reservationCode}) ·{" "}
                  <strong>
                    {req.totalPrice > 0 ? `${currency} ${req.totalPrice.toFixed(2)}` : "Complimentary"}
                  </strong>
                  {req.notes ? ` · Note: "${req.notes}"` : ""}
                </p>
              </div>
              {req.status !== "Completed" && req.status !== "Declined" && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {req.totalPrice > 0 && !req.postedToFolio && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAction(req, "Completed", true)}
                      className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-xs hover:opacity-95 disabled:opacity-50"
                    >
                      Approve &amp; Post to Folio W2
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleAction(req, "Completed", false)}
                    className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-xs hover:bg-light-surface-container-low"
                  >
                    Mark Done
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleAction(req, "Declined", false)}
                    className="rounded border border-light-error/40 text-light-error px-2.5 py-1.5 font-label text-xs"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
