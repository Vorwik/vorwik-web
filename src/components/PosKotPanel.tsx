"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface PosMenuItem {
  id: string;
  name: string;
  mealSession: string;
  category: string;
  unitPrice: number;
  recipeCount: number;
}

interface PosOrderLine {
  dishId?: string | null;
  dishName: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  notes?: string;
}

interface PosOrder {
  id: string;
  orderCode: string;
  tableLabel: string;
  guestName: string;
  roomNumber: string;
  reservationCode: string;
  folioCode: string;
  status: string;
  paymentMethod: string;
  currency: string;
  subtotal: number;
  serviceCharge: number;
  taxAmount: number;
  totalAmount: number;
  items: PosOrderLine[];
  stockDeducted: boolean;
  notes: string;
  createdAt: string;
}

interface InHouseRoom {
  reservationCode: string;
  roomNumber: string;
  guestName: string;
  folioCode: string;
  folioBalance: number;
}

interface RecipeLink {
  id: string;
  dishId: string;
  dishName: string;
  inventoryItemId: string;
  ingredientName: string;
  qtyPerServing: number;
  unit: string;
  currentStock: number;
}

interface InventoryOption {
  id: string;
  ingredientName: string;
  unit: string;
  currentStock: number;
}

const TABLES = ["Table 1", "Table 2", "Table 3", "Table 4", "Table 5", "Poolside", "Main Bar", "Room Service"];

export function PosKotPanel({
  initialSection = "pos",
  inventory,
  onInventoryChanged,
}: {
  initialSection?: "pos" | "kot";
  inventory: InventoryOption[];
  onInventoryChanged?: () => void;
}) {
  const { selectedProperty } = useAppContext();
  const propQuery = selectedProperty.uuid ? `property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";

  const [section, setSection] = useState<"pos" | "kot" | "recipes">(initialSection);
  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [menu, setMenu] = useState<PosMenuItem[]>([]);
  const [currency, setCurrency] = useState(selectedProperty.currencyCode || "USD");
  const [taxRatePct, setTaxRatePct] = useState(0);
  const [svcPct, setSvcPct] = useState(0);
  const [taxMode, setTaxMode] = useState("exclusive");
  const [orders, setOrders] = useState<PosOrder[]>([]);
  const [inHouse, setInHouse] = useState<InHouseRoom[]>([]);
  const [recipes, setRecipes] = useState<RecipeLink[]>([]);

  const [menuSearch, setMenuSearch] = useState("");
  const [tableLabel, setTableLabel] = useState("Table 1");
  const [orderNotes, setOrderNotes] = useState("");
  const [cart, setCart] = useState<Array<{ dishId: string; dishName: string; unitPrice: number; qty: number }>>([]);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add Priced Dish Modal
  const [dishOpen, setDishOpen] = useState(false);
  const [newDishName, setNewDishName] = useState("");
  const [newDishCategory, setNewDishCategory] = useState("Main");
  const [newDishPrice, setNewDishPrice] = useState("18.00");

  // Charge-to-Room Modal
  const [chargeOrder, setChargeOrder] = useState<PosOrder | null>(null);
  const [selectedResCode, setSelectedResCode] = useState("");

  // Recipe Builder Form
  const [recDishId, setRecDishId] = useState("");
  const [recInvId, setRecInvId] = useState("");
  const [recQty, setRecQty] = useState("0.25");
  const [recUnit, setRecUnit] = useState("kg");

  const loadPosData = useCallback(async () => {
    try {
      const pq = propQuery ? `?${propQuery}` : "";
      const [menuRes, ordRes, ihRes, recRes] = await Promise.all([
        apiFetch<{
          currency: string;
          taxMode: string;
          taxRatePct: number;
          serviceChargePct: number;
          items: PosMenuItem[];
        }>(`/kitchen/pos/menu${pq}`),
        apiFetch<PosOrder[]>(`/kitchen/pos/orders${pq}`),
        apiFetch<InHouseRoom[]>(`/kitchen/pos/in-house${pq}`),
        apiFetch<RecipeLink[]>(`/kitchen/recipes${pq}`),
      ]);
      setMenu(menuRes.items || []);
      setCurrency(menuRes.currency || selectedProperty.currencyCode || "USD");
      setTaxMode(menuRes.taxMode || "exclusive");
      setTaxRatePct(menuRes.taxRatePct || 0);
      setSvcPct(menuRes.serviceChargePct || 0);
      setOrders(ordRes || []);
      setInHouse(ihRes || []);
      setRecipes(recRes || []);
      if (!recDishId && menuRes.items?.length) setRecDishId(menuRes.items[0].id);
      if (!recInvId && inventory.length > 0) {
        setRecInvId(inventory[0].id);
        setRecUnit(inventory[0].unit);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load POS data");
    }
  }, [propQuery, selectedProperty.currencyCode, inventory, recDishId, recInvId]);

  useEffect(() => {
    void loadPosData();
  }, [loadPosData]);

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return menu;
    return menu.filter(
      (m) => m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)
    );
  }, [menu, menuSearch]);

  const addToCart = (item: PosMenuItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.dishId === item.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { dishId: item.id, dishName: item.name, unitPrice: item.unitPrice, qty: 1 }];
    });
  };

  const updateCartQty = (dishId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.dishId === dishId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.unitPrice * c.qty, 0),
    [cart]
  );
  const cartSvc = taxMode === "inclusive" ? 0 : (cartSubtotal * svcPct) / 100;
  const cartTax =
    taxMode === "inclusive"
      ? cartSubtotal - cartSubtotal / (1 + taxRatePct / 100)
      : ((cartSubtotal + cartSvc) * taxRatePct) / 100;
  const cartTotal = taxMode === "inclusive" ? cartSubtotal : cartSubtotal + cartSvc + cartTax;

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        orderCode: string;
        totalAmount: number;
        stockDeductions: Array<{ ingredientName: string; deductedQty: number; unit: string }>;
      }>("/kitchen/pos/orders", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          tableLabel,
          notes: orderNotes.trim(),
          items: cart.map((c) => ({
            dishId: c.dishId,
            dishName: c.dishName,
            qty: c.qty,
            unitPrice: c.unitPrice,
          })),
        }),
      });
      setCart([]);
      setOrderNotes("");
      await loadPosData();
      onInventoryChanged?.();
      const dedMsg =
        res.stockDeductions?.length > 0
          ? ` Auto-deducted ${res.stockDeductions.map((d) => `${d.deductedQty}${d.unit} ${d.ingredientName}`).join(", ")}.`
          : "";
      setNotice(`Sent ${res.orderCode} (${currency} ${res.totalAmount.toFixed(2)}) to Kitchen Display.${dedMsg}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place POS order");
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setError(null);
    try {
      await apiFetch(`/kitchen/pos/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadPosData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    }
  };

  const handleChargeToRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chargeOrder || !selectedResCode) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ folioCode: string; roomNumber: string; chargedAmount: number }>(
        `/kitchen/pos/orders/${chargeOrder.id}/charge-room`,
        {
          method: "POST",
          body: JSON.stringify({ reservationCode: selectedResCode }),
        }
      );
      setChargeOrder(null);
      await loadPosData();
      setNotice(
        `Posted ${currency} ${res.chargedAmount.toFixed(2)} to Room ${res.roomNumber} (${res.folioCode}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not charge room folio");
    } finally {
      setBusy(false);
    }
  };

  const handleSettleDirect = async (order: PosOrder, method: "Cash" | "Card POS" | "Bank Transfer") => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/kitchen/pos/orders/${order.id}/settle`, {
        method: "POST",
        body: JSON.stringify({ paymentMethod: method }),
      });
      await loadPosData();
      setNotice(`Settled ${order.orderCode} via ${method} (${currency} ${order.totalAmount.toFixed(2)}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Settlement failed");
    } finally {
      setBusy(false);
    }
  };

  const handleAddPosDish = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/kitchen/pos/menu", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          name: newDishName.trim(),
          category: newDishCategory.trim() || "Main",
          unitPrice: Number(newDishPrice) || 15,
        }),
      });
      setNewDishName("");
      setDishOpen(false);
      await loadPosData();
      setNotice("Added dish to POS menu.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add dish");
    } finally {
      setBusy(false);
    }
  };

  const handleAddRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recDishId || !recInvId) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/kitchen/recipes", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          dishId: recDishId,
          inventoryItemId: recInvId,
          qtyPerServing: Number(recQty) || 0.2,
          unit: recUnit,
        }),
      });
      await loadPosData();
      setNotice("Saved dish ingredient recipe link (auto-deducts on POS order).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save recipe");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRecipe = async (id: string) => {
    setError(null);
    try {
      await apiFetch(`/kitchen/recipes/${id}`, { method: "DELETE" });
      await loadPosData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const activeChecks = orders.filter((o) => !["billed", "settled", "voided"].includes(o.status));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1">
          {(
            [
              ["pos", `Table & Bar POS (${menu.length} items)`],
              ["kot", `Kitchen Display KOT (${activeChecks.length} active)`],
              ["recipes", `Dish Recipes & Auto-Stock (${recipes.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                section === id ? "bg-[#0D3B2E] text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setDishOpen(true)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          + Add Priced Menu Item
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-2.5 text-sm font-medium text-[#065F46]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {section === "pos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Menu Tiles */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {TABLES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTableLabel(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    tableLabel === t
                      ? "bg-[#0D3B2E] text-white border-[#0D3B2E]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder="Search dishes, drinks, or category..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />

            {filteredMenu.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No POS dishes yet. Click &ldquo;+ Add Priced Menu Item&rdquo; or scan your menu in Reputation → Dining &amp; Buffet AI.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                {filteredMenu.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addToCart(item)}
                    className="text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-300 p-3 transition"
                  >
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                      {item.category}
                    </div>
                    <div className="text-xs font-bold text-slate-900 mt-0.5 line-clamp-2">{item.name}</div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#0D3B2E]">
                        {currency} {item.unitPrice.toFixed(2)}
                      </span>
                      {item.recipeCount > 0 && (
                        <span className="text-[10px] bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded font-medium">
                          Recipe
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Running Cart & Active Unbilled Checks */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900">New Order · {tableLabel}</h3>
                <span className="text-xs text-slate-500">{cart.reduce((a, c) => a + c.qty, 0)} item(s)</span>
              </div>

              {cart.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">Tap menu items on the left to build order.</p>
              ) : (
                <div className="space-y-2 max-h-[220px] overflow-y-auto">
                  {cart.map((c) => (
                    <div key={c.dishId} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900 truncate">{c.dishName}</div>
                        <div className="text-slate-500 font-mono">
                          {currency} {c.unitPrice.toFixed(2)} each
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.dishId, -1)}
                          className="w-6 h-6 rounded border border-slate-300 font-bold"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-mono font-bold">{c.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.dishId, 1)}
                          className="w-6 h-6 rounded border border-slate-300 font-bold"
                        >
                          +
                        </button>
                      </div>
                      <div className="w-20 text-right font-mono font-semibold">
                        {currency} {(c.unitPrice * c.qty).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <input
                placeholder="Kitchen notes (e.g. No peanuts, extra spicy)"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />

              <div className="border-t border-slate-100 pt-2 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono">{currency} {cartSubtotal.toFixed(2)}</span>
                </div>
                {cartSvc > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Service ({svcPct}%)</span>
                    <span className="font-mono">{currency} {cartSvc.toFixed(2)}</span>
                  </div>
                )}
                {cartTax > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({taxRatePct}% {taxMode})</span>
                    <span className="font-mono">{currency} {cartTax.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-slate-900 pt-1">
                  <span>Total</span>
                  <span className="font-mono">{currency} {cartTotal.toFixed(2)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy || cart.length === 0}
                onClick={handlePlaceOrder}
                className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-xs font-bold hover:opacity-95 disabled:opacity-40"
              >
                {busy ? "Sending..." : "Fire Order to Kitchen (KOT) & Deduct Stock"}
              </button>
            </div>

            {/* Active Unsettled Checks */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Open Table Checks ({activeChecks.length})
              </h3>
              {activeChecks.length === 0 ? (
                <p className="text-xs text-slate-500">All POS checks are billed or settled.</p>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto">
                  {activeChecks.map((ord) => (
                    <div key={ord.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-mono text-xs font-bold text-[#0D3B2E]">{ord.orderCode}</span>
                          <span className="text-xs font-semibold text-slate-800 ml-2">{ord.tableLabel}</span>
                          <span className="ml-2 rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-semibold uppercase">
                            {ord.status}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold">
                          {ord.currency} {ord.totalAmount.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setChargeOrder(ord);
                            setSelectedResCode(inHouse[0]?.reservationCode || "");
                          }}
                          className="rounded-lg bg-[#0D3B2E] text-white px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Charge to Room Folio
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSettleDirect(ord, "Cash")}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          Cash
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSettleDirect(ord, "Card POS")}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          Card POS
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {section === "kot" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.slice(0, 18).map((ord) => (
            <div key={ord.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-sm font-bold text-slate-900">{ord.orderCode}</div>
                  <div className="text-xs text-slate-600">
                    {ord.tableLabel}
                    {ord.roomNumber ? ` · Room ${ord.roomNumber} (${ord.folioCode})` : ""}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                    ord.status === "ready"
                      ? "bg-emerald-100 text-emerald-900"
                      : ord.status === "preparing"
                        ? "bg-amber-100 text-amber-900"
                        : ord.status === "billed" || ord.status === "settled"
                          ? "bg-slate-200 text-slate-800"
                          : "bg-blue-100 text-blue-900"
                  }`}
                >
                  {ord.status}
                </span>
              </div>

              <div className="border-y border-slate-100 py-2 space-y-1 text-xs">
                {ord.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      <strong>{it.qty}×</strong> {it.dishName}
                    </span>
                    <span className="font-mono text-slate-600">
                      {ord.currency} {it.lineTotal.toFixed(2)}
                    </span>
                  </div>
                ))}
                {ord.notes && <div className="text-[11px] text-amber-800 pt-1">Note: {ord.notes}</div>}
              </div>

              {!["billed", "settled", "voided"].includes(ord.status) ? (
                <div className="flex flex-wrap gap-1.5">
                  {ord.status === "open" && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(ord.id, "preparing")}
                      className="rounded-lg bg-amber-600 text-white px-3 py-1 text-xs font-semibold"
                    >
                      Start Preparing
                    </button>
                  )}
                  {(ord.status === "open" || ord.status === "preparing") && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(ord.id, "ready")}
                      className="rounded-lg bg-emerald-700 text-white px-3 py-1 text-xs font-semibold"
                    >
                      Mark Ready
                    </button>
                  )}
                  {ord.status === "ready" && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(ord.id, "served")}
                      className="rounded-lg bg-slate-800 text-white px-3 py-1 text-xs font-semibold"
                    >
                      Served
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStatusChange(ord.id, "voided")}
                    className="rounded-lg border border-red-200 text-red-700 px-2.5 py-1 text-xs"
                  >
                    Void
                  </button>
                </div>
              ) : (
                <div className="text-[11px] font-medium text-slate-600">
                  {ord.paymentMethod || ord.status} · {ord.currency} {ord.totalAmount.toFixed(2)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {section === "recipes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAddRecipe} className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Link Dish to Kitchen Stock Ingredient</h3>
            <p className="text-xs text-slate-500">
              When a dish is ordered in POS, VORWIK automatically deducts these exact ingredient quantities from Kitchen Inventory.
            </p>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 mb-1">Menu Dish</span>
              <select
                value={recDishId}
                onChange={(e) => setRecDishId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {menu.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.category})
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 mb-1">Kitchen Inventory Item</span>
              <select
                value={recInvId}
                onChange={(e) => {
                  const val = e.target.value;
                  setRecInvId(val);
                  const found = inventory.find((i) => i.id === val);
                  if (found) setRecUnit(found.unit);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.ingredientName} ({i.currentStock} {i.unit} in stock)
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">Qty Per Serving</span>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={recQty}
                  onChange={(e) => setRecQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">Unit</span>
                <input
                  required
                  value={recUnit}
                  onChange={(e) => setRecUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy || !recDishId || !recInvId}
              className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-xs font-bold disabled:opacity-50"
            >
              Save Recipe Link
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Active Dish Ingredient Mappings</h3>
            {recipes.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No dish recipes linked yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recipes.map((r) => (
                  <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{r.dishName}</span>
                      <span className="text-slate-500 mx-1.5">→</span>
                      <span className="font-semibold text-[#0D3B2E]">
                        -{r.qtyPerServing} {r.unit} {r.ingredientName}
                      </span>
                      <span className="text-slate-400 ml-2">(Stock: {r.currentStock} {r.unit})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRecipe(r.id)}
                      className="text-red-600 hover:underline font-medium"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Charge Order to In-House Room Folio */}
      <Modal
        open={Boolean(chargeOrder)}
        onClose={() => setChargeOrder(null)}
        title={`Charge ${chargeOrder?.orderCode ?? ""} to Guest Room Folio`}
      >
        <form onSubmit={handleChargeToRoom} className="space-y-4">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs">
            Posting <strong>{chargeOrder?.currency} {chargeOrder?.totalAmount.toFixed(2)}</strong> ({chargeOrder?.tableLabel}) directly onto Folio Window 1.
          </div>
          {inHouse.length === 0 ? (
            <p className="text-xs text-red-700">No Checked-In guests currently in-house. Settle by Cash or Card POS instead.</p>
          ) : (
            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 mb-1">Select In-House Room &amp; Guest</span>
              <select
                required
                value={selectedResCode}
                onChange={(e) => setSelectedResCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {inHouse.map((ih) => (
                  <option key={ih.reservationCode} value={ih.reservationCode}>
                    Room {ih.roomNumber} — {ih.guestName} ({ih.folioCode || ih.reservationCode})
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setChargeOrder(null)} className="px-4 py-2 text-xs rounded-lg border border-slate-300">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || inHouse.length === 0}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-[#0D3B2E] text-white disabled:opacity-50"
            >
              Post Charge to Room Folio
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add Priced Dish */}
      <Modal open={dishOpen} onClose={() => setDishOpen(false)} title="Add Priced Menu Item for POS">
        <form onSubmit={handleAddPosDish} className="space-y-3">
          <input
            required
            placeholder="Dish / Drink Name (e.g. Ceylon Prawn Curry)"
            value={newDishName}
            onChange={(e) => setNewDishName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="Category (Main, Drinks, Dessert)"
              value={newDishCategory}
              onChange={(e) => setNewDishCategory(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="0.1"
              step="0.01"
              required
              value={newDishPrice}
              onChange={(e) => setNewDishPrice(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-xs font-bold">
            Save Dish to POS Menu
          </button>
        </form>
      </Modal>
    </div>
  );
}
