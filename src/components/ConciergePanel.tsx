"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { apiFetch } from "@/lib/api";

interface ConciergeMenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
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

export function ConciergePanel() {
  const { openSalesModal } = useAppContext();
  const { status: authStatus, activeProperty, hasPermission, hasFeature, entitlements } = useBackend();
  const propUuid = activeProperty?.uuid;
  const currency = activeProperty?.currencyCode || "USD";
  const canManageMenu = hasPermission("property:manage");
  const enabled = hasFeature("qr_concierge");

  const [requests, setRequests] = useState<ConciergeRequestRow[]>([]);
  const [menu, setMenu] = useState<ConciergeMenuItem[]>([]);
  const [showMenuEditor, setShowMenuEditor] = useState(false);

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCat, setNewCat] = useState("upsell");
  const [newPrice, setNewPrice] = useState("25");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (authStatus !== "live" || !propUuid || !enabled) return;
    try {
      const [reqs, items] = await Promise.all([
        apiFetch<ConciergeRequestRow[]>("/concierge/requests", { propertyId: propUuid }),
        apiFetch<ConciergeMenuItem[]>("/concierge/menu", { propertyId: propUuid }),
      ]);
      setRequests(reqs);
      setMenu(items);
    } catch {
      // ignore
    }
  }, [authStatus, propUuid]);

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

  const pendingCount = requests.filter((r) => r.status === "Pending").length;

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

      {requests.length === 0 ? (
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
