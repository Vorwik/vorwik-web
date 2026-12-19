"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { apiFetch, createIdempotencyKey } from "@/lib/api";
import {
  collectSettledErrors,
  type FnbCategory,
  type FnbMenuItem,
  type FnbOrder,
  type FnbOutlet,
  useFnbRealtime,
} from "@/lib/fnbRealtime";

interface PosTable {
  id: string;
  outletId: string | null;
  tableNumber: string;
  name: string;
  capacity: number;
  status: string;
  activeOrderId: string | null;
  activeOrderNumber: string | null;
}

interface InHouseRoomOption {
  reservationCode: string;
  roomNumber: string;
  guestName: string;
  folioCode: string;
  folioBalance: number;
}

interface CartLine {
  key: string;
  menuItem: FnbMenuItem;
  variantId: string | null;
  variantName: string;
  unitPrice: number;
  modifierIds: string[];
  modifierNames: string[];
  modifiersPrice: number;
  quantity: number;
  prepNotes: string;
}

export default function WaiterPosPage() {
  const { selectedProperty } = useAppContext();
  const propId = selectedProperty.uuid;

  const [outlets, setOutlets] = useState<FnbOutlet[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState("");
  const [categories, setCategories] = useState<FnbCategory[]>([]);
  const [menuItems, setMenuItems] = useState<FnbMenuItem[]>([]);
  const [tables, setTables] = useState<PosTable[]>([]);
  const [inHouseRooms, setInHouseRooms] = useState<InHouseRoomOption[]>([]);
  const [activeOrders, setActiveOrders] = useState<FnbOrder[]>([]);

  const [orderType, setOrderType] = useState<"dine_in" | "takeaway" | "room_service" | "poolside">("dine_in");
  const [selectedTableId, setSelectedTableId] = useState("");
  const [selectedResCode, setSelectedResCode] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestCount, setGuestCount] = useState("2");
  const [orderNotes, setOrderNotes] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [priority, setPriority] = useState<"normal" | "rush" | "vip">("normal");
  const [appendOrderId, setAppendOrderId] = useState<string | null>(null);

  const [catFilter, setCatFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Item Variant & Modifier Modal
  const [configItem, setConfigItem] = useState<FnbMenuItem | null>(null);
  const [cfgVariantId, setCfgVariantId] = useState<string | null>(null);
  const [cfgModifierIds, setCfgModifierIds] = useState<string[]>([]);
  const [cfgQty, setCfgQty] = useState(1);
  const [cfgNotes, setCfgNotes] = useState("");

  // Quick Settlement / Room Charge Modal
  const [settleOrder, setSettleOrder] = useState<FnbOrder | null>(null);
  const [payMethod, setPayMethod] = useState<"Cash" | "Card" | "Bank Transfer" | "Room Charge">("Cash");
  const [payRef, setPayRef] = useState("");
  const [roomResCode, setRoomResCode] = useState("");
  const [settling, setSettling] = useState(false);

  const loadBase = useCallback(async () => {
    if (!propId) return;
    const results = await Promise.allSettled([
      apiFetch<FnbOutlet[]>("/fnb/outlets", { propertyId: propId }),
      apiFetch<InHouseRoomOption[]>("/fnb/room-service/in-house", { propertyId: propId }),
      apiFetch<FnbOrder[]>("/fnb/orders?limit=25", { propertyId: propId }),
    ]);
    const [outR, ihR, ordR] = results;
    if (outR.status === "fulfilled") {
      setOutlets(outR.value);
      if (!selectedOutletId && outR.value.length > 0) setSelectedOutletId(outR.value[0].id);
    }
    if (ihR.status === "fulfilled") setInHouseRooms(ihR.value);
    if (ordR.status === "fulfilled") {
      setActiveOrders(ordR.value.filter((o) => !["COMPLETED", "CANCELLED"].includes(o.orderStatus)));
    }
    const err = collectSettledErrors(results, "Failed to load POS");
    if (err) setError(err);
  }, [propId, selectedOutletId]);

  const loadOutletData = useCallback(async () => {
    if (!propId || !selectedOutletId) return;
    const results = await Promise.allSettled([
      apiFetch<FnbCategory[]>(`/fnb/categories?outlet_id=${encodeURIComponent(selectedOutletId)}`, { propertyId: propId }),
      apiFetch<FnbMenuItem[]>(`/fnb/menu-items?outlet_id=${encodeURIComponent(selectedOutletId)}`, { propertyId: propId }),
      apiFetch<PosTable[]>(`/fnb/tables?outlet_id=${encodeURIComponent(selectedOutletId)}`, { propertyId: propId }),
    ]);
    const [catR, itemR, tblR] = results;
    if (catR.status === "fulfilled") setCategories(catR.value);
    if (itemR.status === "fulfilled") setMenuItems(itemR.value);
    if (tblR.status === "fulfilled") setTables(tblR.value);
    const err = collectSettledErrors(results, "Failed to load outlet menu");
    if (err) setError(err);
  }, [propId, selectedOutletId]);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    void loadOutletData();
  }, [loadOutletData]);

  useFnbRealtime({
    enabled: Boolean(propId),
    propertyId: propId,
    onEvents: () => {
      void loadBase();
      void loadOutletData();
    },
  });

  const activeOutlet = outlets.find((o) => o.id === selectedOutletId) || outlets[0];
  const currency = activeOutlet?.currency || selectedProperty.currencyCode || "USD";
  const taxPct = activeOutlet?.taxRatePct ?? selectedProperty.taxRatePct ?? 0;
  const svcPct = activeOutlet?.serviceChargePct ?? 0;

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((it) => {
      if (catFilter !== "ALL" && it.categoryId !== catFilter) return false;
      if (!q) return true;
      return it.name.toLowerCase().includes(q) || it.sku.toLowerCase().includes(q) || it.categoryName.toLowerCase().includes(q);
    });
  }, [menuItems, catFilter, search]);

  const handleOpenItem = (item: FnbMenuItem) => {
    if (item.availabilityStatus !== "available") return;
    if (item.variants.length === 0 && item.modifierGroups.length === 0) {
      addLineToCart(item, null, "", item.sellingPrice, [], [], 0, 1, "");
      return;
    }
    const defVar = item.variants.find((v) => v.isDefault) || item.variants[0] || null;
    const defMods = item.modifierGroups.flatMap((g) => g.modifiers.filter((m) => m.isDefault).map((m) => m.id));
    setConfigItem(item);
    setCfgVariantId(defVar ? defVar.id : null);
    setCfgModifierIds(defMods);
    setCfgQty(1);
    setCfgNotes("");
  };

  const addLineToCart = (
    menuItem: FnbMenuItem,
    variantId: string | null,
    variantName: string,
    unitPrice: number,
    modifierIds: string[],
    modifierNames: string[],
    modifiersPrice: number,
    qty: number,
    prepNotes: string
  ) => {
    const key = `${menuItem.id}|${variantId || ""}|${[...modifierIds].sort().join(",")}|${prepNotes}`;
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.key === key);
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + qty } : x));
      }
      return [
        ...prev,
        { key, menuItem, variantId, variantName, unitPrice, modifierIds, modifierNames, modifiersPrice, quantity: qty, prepNotes },
      ];
    });
  };

  const handleConfirmConfiguredItem = () => {
    if (!configItem) return;
    const v = configItem.variants.find((x) => x.id === cfgVariantId) || null;
    const unitPrice = v ? v.price : configItem.sellingPrice;
    const allMods = configItem.modifierGroups.flatMap((g) => g.modifiers);
    const chosen = allMods.filter((m) => cfgModifierIds.includes(m.id));
    addLineToCart(
      configItem,
      v ? v.id : null,
      v ? v.name : "",
      unitPrice,
      chosen.map((c) => c.id),
      chosen.map((c) => c.name),
      chosen.reduce((acc, c) => acc + c.priceDelta, 0),
      cfgQty,
      cfgNotes.trim()
    );
    setConfigItem(null);
  };

  const estSubtotal = cart.reduce((sum, l) => sum + (l.unitPrice + l.modifiersPrice) * l.quantity, 0);
  const estSvc = estSubtotal * (svcPct / 100);
  const estTax = (estSubtotal + estSvc) * (taxPct / 100);
  const estTotal = estSubtotal + estSvc + estTax;

  const handleSubmitOrder = async () => {
    if (cart.length === 0 || !selectedOutletId || submitting) return;
    if (orderType === "room_service" && !selectedResCode && !appendOrderId) {
      setError("Select an In-House Checked-In room for Room Service orders.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const idem = createIdempotencyKey();
    try {
      const linesPayload = cart.map((c) => ({
        menuItemId: c.menuItem.id,
        variantId: c.variantId,
        modifierIds: c.modifierIds,
        quantity: c.quantity,
        prepNotes: c.prepNotes,
      }));
      if (appendOrderId) {
        const res = await apiFetch<FnbOrder>(`/fnb/orders/${encodeURIComponent(appendOrderId)}/items`, {
          method: "POST",
          propertyId: propId,
          headers: { "Idempotency-Key": idem },
          body: JSON.stringify({ notes: orderNotes.trim(), idempotencyKey: idem, items: linesPayload }),
        });
        setToast(`Added ${cart.length} line(s) to ${res.orderNumber} (addendum KOT/BOT dispatched)!`);
        setAppendOrderId(null);
      } else {
        const ihMatch = inHouseRooms.find((r) => r.reservationCode === selectedResCode);
        const res = await apiFetch<FnbOrder>("/fnb/orders", {
          method: "POST",
          propertyId: propId,
          headers: { "Idempotency-Key": idem },
          body: JSON.stringify({
            propertyId: propId,
            outletId: selectedOutletId,
            orderType,
            source: orderType === "room_service" ? "room_service" : "waiter_web",
            tableId: orderType === "dine_in" || orderType === "poolside" ? selectedTableId || null : null,
            reservationCode: orderType === "room_service" ? selectedResCode : "",
            roomNumber: orderType === "room_service" && ihMatch ? ihMatch.roomNumber : "",
            guestName: guestName.trim() || (ihMatch ? ihMatch.guestName : ""),
            guestCount: Math.max(1, Number(guestCount) || 1),
            notes: orderNotes.trim(),
            priority,
            promoCode: promoCode.trim() || null,
            idempotencyKey: idem,
            items: linesPayload,
          }),
        });
        setToast(
          `Order ${res.orderNumber} created (${res.tickets.map((t) => `${t.ticketNumber}`).join(" & ")})!`
        );
      }
      setCart([]);
      setOrderNotes("");
      setPromoCode("");
      await Promise.all([loadBase(), loadOutletData()]);
      setTimeout(() => setToast(null), 6000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit F&B order");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSettleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleOrder || settling) return;
    setSettling(true);
    setError(null);
    const idem = createIdempotencyKey();
    try {
      if (payMethod === "Room Charge") {
        await apiFetch(`/fnb/orders/${encodeURIComponent(settleOrder.id)}/charge-room`, {
          method: "POST",
          propertyId: propId,
          headers: { "Idempotency-Key": idem },
          body: JSON.stringify({ reservationCode: roomResCode || settleOrder.reservationCode || null, idempotencyKey: idem }),
        });
        setToast(`Posted ${settleOrder.orderNumber} to Guest Folio!`);
      } else {
        await apiFetch(`/fnb/orders/${encodeURIComponent(settleOrder.id)}/settle`, {
          method: "POST",
          propertyId: propId,
          headers: { "Idempotency-Key": idem },
          body: JSON.stringify({
            idempotencyKey: idem,
            payments: [{ paymentMethod: payMethod, amount: settleOrder.balanceDue, referenceNo: payRef.trim() }],
          }),
        });
        setToast(`Settled ${settleOrder.orderNumber} via ${payMethod}!`);
      }
      setSettleOrder(null);
      setPayRef("");
      await Promise.all([loadBase(), loadOutletData()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Settlement failed");
    } finally {
      setSettling(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Outlet & Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-headline text-title-lg">Waiter POS</h1>
          <select
            value={selectedOutletId}
            onChange={(e) => {
              setSelectedOutletId(e.target.value);
              setSelectedTableId("");
              setCatFilter("ALL");
            }}
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-sm font-semibold"
          >
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.outletType})
              </option>
            ))}
          </select>
          <select
            value={orderType}
            onChange={(e) => setOrderType(e.target.value as typeof orderType)}
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-sm"
          >
            <option value="dine_in">Dine-In</option>
            <option value="room_service">Room Service</option>
            <option value="poolside">Poolside</option>
            <option value="takeaway">Takeaway</option>
          </select>
          {(orderType === "dine_in" || orderType === "poolside") && (
            <select
              value={selectedTableId}
              onChange={(e) => {
                const tid = e.target.value;
                setSelectedTableId(tid);
                const t = tables.find((x) => x.id === tid);
                if (t?.activeOrderId) {
                  setAppendOrderId(t.activeOrderId);
                } else {
                  setAppendOrderId(null);
                }
              }}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-sm"
            >
              <option value="">Walk-Up / Counter</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tableNumber} ({t.status}
                  {t.activeOrderNumber ? ` · ${t.activeOrderNumber}` : ""})
                </option>
              ))}
            </select>
          )}
          {orderType === "room_service" && (
            <select
              value={selectedResCode}
              onChange={(e) => setSelectedResCode(e.target.value)}
              className="rounded-lg border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-sm font-medium"
            >
              <option value="">Select Checked-In Room...</option>
              {inHouseRooms.map((r) => (
                <option key={r.reservationCode} value={r.reservationCode}>
                  Rm {r.roomNumber} · {r.guestName} ({r.folioCode || r.reservationCode})
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="flex gap-2">
          <Link href="/fnb/kot" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950">
            Open KOT Screen
          </Link>
          <Link href="/fnb/bot" className="rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-950">
            Open BOT Screen
          </Link>
        </div>
      </div>

      {toast && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-950">
          ✓ {toast}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-900">
          {error}
        </div>
      )}

      {/* Main Split: Menu Catalog (Left 8 cols) + Order Cart & Active Orders (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Category Pills & Search */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              placeholder="Search dishes, drinks, or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-[200px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => setCatFilter("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
                catFilter === "ALL" ? "bg-light-primary text-light-on-primary border-light-primary" : "bg-white border-light-outline-variant"
              }`}
            >
              All ({menuItems.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(c.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
                  catFilter === c.id ? "bg-light-primary text-light-on-primary border-light-primary" : "bg-white border-light-outline-variant"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Menu Grid */}
          {visibleItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-10 text-center text-sm text-light-on-surface-variant">
              No menu items match this outlet/filter. Add categories and dishes in{" "}
              <Link href="/fnb/menu" className="text-light-primary underline">
                Menu, Outlets &amp; QR
              </Link>
              .
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {visibleItems.map((it) => {
                const unavail = it.availabilityStatus !== "available";
                return (
                  <button
                    key={it.id}
                    type="button"
                    disabled={unavail}
                    onClick={() => handleOpenItem(it)}
                    className={`text-left rounded-xl border p-3.5 flex flex-col justify-between gap-2 transition-all min-h-[120px] ${
                      unavail
                        ? "bg-slate-100 border-slate-200 opacity-55 cursor-not-allowed"
                        : "bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary hover:shadow-sm"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-semibold text-sm leading-snug text-light-on-surface">{it.name}</span>
                        {it.ticketPrefix && (
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                            {it.ticketPrefix}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant mt-0.5">{it.categoryName}</div>
                      {unavail && (
                        <span className="mt-1 inline-block rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800 uppercase">
                          {it.availabilityStatus}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/60">
                      <span className="font-mono text-sm font-bold text-light-primary">
                        {currency} {it.sellingPrice.toFixed(2)}
                      </span>
                      {(it.variants.length > 0 || it.modifierGroups.length > 0) && (
                        <span className="text-[10px] text-light-on-surface-variant">+ Options</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Open / Active Orders Progress Tracker */}
          {activeOrders.length > 0 && (
            <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-3">
              <h2 className="font-headline text-title-md">Active Orders &amp; Combined KOT / BOT Progress</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeOrders.slice(0, 8).map((ord) => (
                  <div key={ord.id} className="rounded-lg border border-light-outline-variant p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-sm">{ord.orderNumber}</span>{" "}
                        <span className="text-xs font-medium text-light-on-surface-variant">
                          · {ord.tableLabel || ord.roomNumber || ord.orderType}
                        </span>
                      </div>
                      <span className="rounded-full bg-indigo-100 text-indigo-900 px-2 py-0.5 text-[11px] font-bold">
                        {ord.orderStatus}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ord.tickets.map((t) => (
                        <span
                          key={t.id}
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                            t.ticketStatus === "READY"
                              ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold"
                              : "bg-slate-50 border-slate-200 text-slate-700"
                          }`}
                        >
                          {t.ticketNumber} ({t.ticketKind}): {t.ticketStatus}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="font-mono font-semibold">
                        Due: {ord.currency} {ord.balanceDue.toFixed(2)} ({ord.paymentStatus})
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAppendOrderId(ord.id)}
                          className="rounded border border-light-outline-variant px-2 py-1 font-semibold hover:bg-light-surface-container-low"
                        >
                          + Add Items
                        </button>
                        {ord.balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSettleOrder(ord);
                              setRoomResCode(ord.reservationCode || inHouseRooms[0]?.reservationCode || "");
                            }}
                            className="rounded bg-light-primary text-light-on-primary px-2.5 py-1 font-semibold"
                          >
                            Settle
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Order Cart Sidebar (4 cols) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-md">
              {appendOrderId ? "Addendum Order Cart" : "Current Order Ticket"}
            </h2>
            {appendOrderId && (
              <button
                type="button"
                onClick={() => setAppendOrderId(null)}
                className="text-xs text-light-error hover:underline"
              >
                New Order Instead
              </button>
            )}
          </div>

          {!appendOrderId && (
            <div className="grid grid-cols-3 gap-2 text-xs">
              <input
                placeholder="Guest name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="col-span-2 rounded border border-light-outline-variant px-2.5 py-1.5"
              />
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
                className="rounded border border-light-outline-variant px-2 py-1.5"
              >
                <option value="normal">Normal</option>
                <option value="rush">Rush</option>
                <option value="vip">VIP</option>
              </select>
            </div>
          )}

          {cart.length === 0 ? (
            <p className="py-10 text-center text-xs text-light-on-surface-variant">
              Tap dishes &amp; drinks on the left to build the order. Items automatically split into Kitchen KOT &amp; Bar BOT tickets on submit.
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant max-h-[340px] overflow-y-auto border-y border-light-outline-variant">
              {cart.map((line) => (
                <div key={line.key} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm">
                      {line.menuItem.name}
                      {line.variantName ? ` (${line.variantName})` : ""}
                    </div>
                    {line.modifierNames.length > 0 && (
                      <div className="text-[11px] text-light-on-surface-variant">
                        + {line.modifierNames.join(", ")}
                      </div>
                    )}
                    {line.prepNotes && (
                      <div className="text-[11px] text-amber-800">Note: {line.prepNotes}</div>
                    )}
                    <div className="font-mono text-[11px] text-light-on-surface-variant mt-0.5">
                      {currency} {(line.unitPrice + line.modifiersPrice).toFixed(2)} ea
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) =>
                          prev
                            .map((x) => (x.key === line.key ? { ...x, quantity: x.quantity - 1 } : x))
                            .filter((x) => x.quantity > 0)
                        )
                      }
                      className="w-7 h-7 rounded border border-light-outline-variant font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold w-5 text-center">{line.quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) =>
                          prev.map((x) => (x.key === line.key ? { ...x, quantity: x.quantity + 1 } : x))
                        )
                      }
                      className="w-7 h-7 rounded border border-light-outline-variant font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <input
            placeholder="Special kitchen/bar instructions..."
            value={orderNotes}
            onChange={(e) => setOrderNotes(e.target.value)}
            className="w-full rounded border border-light-outline-variant px-2.5 py-1.5 text-xs"
          />
          {!appendOrderId && (
            <input
              placeholder="Promo / Happy Hour Code (optional)"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              className="w-full rounded border border-light-outline-variant px-2.5 py-1.5 font-mono text-xs"
            />
          )}

          <div className="space-y-1 text-xs pt-1">
            <div className="flex justify-between text-light-on-surface-variant">
              <span>Subtotal</span>
              <span className="font-mono">{currency} {estSubtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-light-on-surface-variant">
              <span>Service Charge ({svcPct}%)</span>
              <span className="font-mono">{currency} {estSvc.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-light-on-surface-variant">
              <span>Tax ({taxPct}%)</span>
              <span className="font-mono">{currency} {estTax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-base font-bold pt-1.5 border-t border-light-outline-variant">
              <span>Estimated Total</span>
              <span className="font-mono text-light-primary">{currency} {estTotal.toFixed(2)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={handleSubmitOrder}
            className="w-full rounded-xl bg-light-primary text-light-on-primary py-3 font-label text-label-md font-bold disabled:opacity-45"
          >
            {submitting
              ? "Dispatching KOT/BOT..."
              : appendOrderId
              ? "Send Addendum to Kitchen & Bar"
              : "Submit Order & Fire KOT/BOT"}
          </button>
        </aside>
      </div>

      {/* Item Variant & Modifiers Config Modal */}
      {configItem && (
        <Modal
          open={Boolean(configItem)}
          onClose={() => setConfigItem(null)}
          title={configItem.name}
          subtitle={configItem.categoryName}
        >
          <div className="space-y-4">
            {configItem.variants.length > 0 && (
              <div>
                <div className="text-xs font-bold mb-1.5">Portion / Variant</div>
                <div className="flex flex-wrap gap-2">
                  {configItem.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setCfgVariantId(v.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        cfgVariantId === v.id
                          ? "bg-light-primary text-light-on-primary border-light-primary"
                          : "border-light-outline-variant"
                      }`}
                    >
                      {v.name} ({currency} {v.price.toFixed(2)})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {configItem.modifierGroups.map((mg) => (
              <div key={mg.id}>
                <div className="text-xs font-bold mb-1.5">
                  {mg.name}{" "}
                  {mg.isRequired && <span className="text-red-600">* Required</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {mg.modifiers.map((m) => {
                    const active = cfgModifierIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (mg.selectionMode === "single") {
                            const others = mg.modifiers.map((x) => x.id);
                            setCfgModifierIds((prev) => [...prev.filter((id) => !others.includes(id)), m.id]);
                          } else {
                            setCfgModifierIds((prev) =>
                              prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                            );
                          }
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs ${
                          active ? "bg-indigo-600 text-white border-indigo-600" : "border-light-outline-variant"
                        }`}
                      >
                        {m.name} {m.priceDelta > 0 ? `+${currency} ${m.priceDelta.toFixed(2)}` : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-xs">
                <span>Qty</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={cfgQty}
                  onChange={(e) => setCfgQty(Math.max(1, Number(e.target.value) || 1))}
                  className="rounded border border-light-outline-variant px-2.5 py-1.5 font-mono"
                />
              </label>
              <label className="col-span-2 flex flex-col gap-1 text-xs">
                <span>Preparation Note</span>
                <input
                  placeholder="e.g. No onions, extra spicy..."
                  value={cfgNotes}
                  onChange={(e) => setCfgNotes(e.target.value)}
                  className="rounded border border-light-outline-variant px-2.5 py-1.5"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={handleConfirmConfiguredItem}
              className="w-full rounded-lg bg-light-primary text-light-on-primary py-2.5 font-label text-label-md"
            >
              Add to Order Cart
            </button>
          </div>
        </Modal>
      )}

      {/* Quick Settlement / Charge to Room Modal */}
      {settleOrder && (
        <Modal
          open={Boolean(settleOrder)}
          onClose={() => setSettleOrder(null)}
          title={`Settle ${settleOrder.orderNumber}`}
          subtitle={`Outstanding Balance: ${settleOrder.currency} ${settleOrder.balanceDue.toFixed(2)}`}
        >
          <form onSubmit={handleSettleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(["Cash", "Card", "Bank Transfer", "Room Charge"] as const).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPayMethod(pm)}
                  className={`rounded-lg border py-2 px-3 text-xs font-bold ${
                    payMethod === pm ? "bg-light-primary text-light-on-primary border-light-primary" : "border-light-outline-variant"
                  }`}
                >
                  {pm}
                </button>
              ))}
            </div>
            {payMethod === "Room Charge" ? (
              <select
                required
                value={roomResCode}
                onChange={(e) => setRoomResCode(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant px-3 py-2 text-sm"
              >
                <option value="">Select Checked-In Room &amp; Folio...</option>
                {inHouseRooms.map((r) => (
                  <option key={r.reservationCode} value={r.reservationCode}>
                    Room {r.roomNumber} · {r.guestName} ({r.folioCode})
                  </option>
                ))}
              </select>
            ) : (
              <input
                placeholder="POS Approval / Receipt Ref (optional)"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant px-3 py-2 text-sm"
              />
            )}
            <button
              type="submit"
              disabled={settling}
              className="w-full rounded-lg bg-light-primary text-light-on-primary py-2.5 font-label text-label-md"
            >
              {settling ? "Processing..." : `Confirm ${payMethod} (${settleOrder.currency} ${settleOrder.balanceDue.toFixed(2)})`}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
