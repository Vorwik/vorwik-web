"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createIdempotencyKey, getApiBaseUrl } from "@/lib/api";

interface PublicMenuPayload {
  hotelName: string;
  outletId: string | null;
  outletName: string;
  outletType: string;
  tableNumber: string;
  roomNumber: string;
  label: string;
  qrType: string;
  currency: string;
  taxRatePct: number;
  serviceChargePct: number;
  categories: Array<{ id: string; name: string; description: string; imageUrl: string }>;
  menuItems: Array<{
    id: string;
    categoryId: string | null;
    categoryName: string;
    name: string;
    description: string;
    sellingPrice: number;
    dietaryTags: string[];
    allergens: string[];
    variants: Array<{ id: string; name: string; price: number; isDefault: boolean }>;
    modifierGroups: Array<{
      id: string;
      name: string;
      selectionMode: "single" | "multiple";
      isRequired: boolean;
      modifiers: Array<{ id: string; name: string; priceDelta: number; isDefault: boolean }>;
    }>;
  }>;
}

interface TrackerPayload {
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  currency: string;
  totalAmount: number;
  tickets: Array<{ stationName: string; kind: string; status: string }>;
}

export default function GuestQrOrderPage() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || "");
  const baseUrl = getApiBaseUrl();

  const [menuData, setMenuData] = useState<PublicMenuPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCat, setActiveCat] = useState("ALL");

  const [cart, setCart] = useState<
    Array<{
      key: string;
      item: PublicMenuPayload["menuItems"][number];
      variantId: string | null;
      variantName: string;
      unitPrice: number;
      modifierIds: string[];
      modifierNames: string[];
      modPrice: number;
      quantity: number;
      prepNotes: string;
    }>
  >([]);
  const [guestName, setGuestName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tracker, setTracker] = useState<TrackerPayload | null>(null);

  const loadMenu = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${baseUrl}/public/fnb/qr/${encodeURIComponent(token)}`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.detail || "QR menu unavailable");
      }
      setMenuData((await res.json()) as PublicMenuPayload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load menu");
    } finally {
      setLoading(false);
    }
  }, [token, baseUrl]);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  // Poll order status while guest watches tracker
  useEffect(() => {
    if (!tracker || !token) return;
    const id = setInterval(async () => {
      try {
        const res = await fetch(
          `${baseUrl}/public/fnb/qr/${encodeURIComponent(token)}/orders/${encodeURIComponent(tracker.orderNumber)}`
        );
        if (res.ok) setTracker((await res.json()) as TrackerPayload);
      } catch {
        // ignore transient network blip
      }
    }, 5000);
    return () => clearInterval(id);
  }, [tracker, token, baseUrl]);

  const quickAdd = (item: PublicMenuPayload["menuItems"][number]) => {
    const defVar = item.variants.find((v) => v.isDefault) || item.variants[0] || null;
    const price = defVar ? defVar.price : item.sellingPrice;
    const defMods = item.modifierGroups.flatMap((g) => g.modifiers.filter((m) => m.isDefault));
    const key = `${item.id}|${defVar?.id || ""}`;
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.key === key);
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + 1 } : x));
      }
      return [
        ...prev,
        {
          key,
          item,
          variantId: defVar ? defVar.id : null,
          variantName: defVar ? defVar.name : "",
          unitPrice: price,
          modifierIds: defMods.map((m) => m.id),
          modifierNames: defMods.map((m) => m.name),
          modPrice: defMods.reduce((s, m) => s + m.priceDelta, 0),
          quantity: 1,
          prepNotes: "",
        },
      ];
    });
  };

  const subtotal = cart.reduce((s, c) => s + (c.unitPrice + c.modPrice) * c.quantity, 0);

  const handleSubmitQrOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    setError(null);
    const idem = createIdempotencyKey();
    try {
      const res = await fetch(`${baseUrl}/public/fnb/qr/${encodeURIComponent(token)}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idem },
        body: JSON.stringify({
          guestName: guestName.trim() || "Table Guest",
          notes: notes.trim(),
          idempotencyKey: idem,
          items: cart.map((c) => ({
            menuItemId: c.item.id,
            variantId: c.variantId,
            modifierIds: c.modifierIds,
            quantity: c.quantity,
            prepNotes: c.prepNotes,
          })),
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.detail || "Order could not be submitted");
      }
      const created = await res.json();
      setCart([]);
      setNotes("");
      setTracker({
        orderNumber: created.orderNumber,
        orderStatus: created.orderStatus,
        paymentStatus: created.paymentStatus,
        currency: created.currency,
        totalAmount: created.totalAmount,
        tickets: (created.tickets || []).map((t: { stationName: string; ticketKind: string; ticketStatus: string }) => ({
          stationName: t.stationName,
          kind: t.ticketKind,
          status: t.ticketStatus,
        })),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit order");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6 text-sm text-stone-600">
        Loading digital dining menu...
      </div>
    );
  }

  if (error && !menuData) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center space-y-2">
          <div className="text-lg font-bold text-red-900">QR Menu Unavailable</div>
          <p className="text-sm text-stone-600">{error}</p>
        </div>
      </div>
    );
  }

  const curr = menuData?.currency || "USD";
  const filtered = (menuData?.menuItems || []).filter((m) => activeCat === "ALL" || m.categoryId === activeCat);

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-stone-900 pb-28">
      {/* Header */}
      <header className="bg-[#066839] text-white px-4 py-5 shadow-sm">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div>
            <div className="text-xs uppercase tracking-wider opacity-85">{menuData?.hotelName}</div>
            <h1 className="text-xl font-bold">{menuData?.outletName}</h1>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            {menuData?.tableNumber ? `Table ${menuData.tableNumber}` : menuData?.roomNumber ? `Room ${menuData.roomNumber}` : menuData?.label}
          </span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-5">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">{error}</div>
        )}

        {tracker ? (
          <section className="rounded-2xl border-2 border-emerald-500 bg-white p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs uppercase text-emerald-700 font-bold">Order Confirmed</div>
                <div className="font-mono text-2xl font-bold">{tracker.orderNumber}</div>
              </div>
              <span className="rounded-full bg-emerald-100 text-emerald-900 px-3 py-1 text-xs font-bold">
                {tracker.orderStatus}
              </span>
            </div>
            <div className="space-y-1.5">
              {tracker.tickets.map((t, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-xs">
                  <span className="font-semibold">
                    {t.stationName} ({t.kind})
                  </span>
                  <span className="font-mono font-bold text-emerald-800">{t.status}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center pt-2 border-t text-sm font-bold">
              <span>Order Total ({tracker.paymentStatus})</span>
              <span className="font-mono">
                {tracker.currency} {tracker.totalAmount.toFixed(2)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTracker(null)}
              className="w-full rounded-lg border border-stone-300 py-2 text-xs font-semibold"
            >
              Order More Items
            </button>
          </section>
        ) : null}

        {/* Category Chips */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveCat("ALL")}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
              activeCat === "ALL" ? "bg-[#066839] text-white border-[#066839]" : "bg-white border-stone-200"
            }`}
          >
            All Items
          </button>
          {menuData?.categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCat(c.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
                activeCat === c.id ? "bg-[#066839] text-white border-[#066839]" : "bg-white border-stone-200"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Menu List */}
        <div className="space-y-3">
          {filtered.map((item) => (
            <div key={item.id} className="rounded-xl border border-stone-200 bg-white p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-base">{item.name}</div>
                {item.description && <p className="text-xs text-stone-500 mt-0.5">{item.description}</p>}
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {item.dietaryTags.map((d) => (
                    <span key={d} className="rounded bg-emerald-50 text-emerald-800 px-1.5 py-0.5 text-[10px] font-semibold">
                      {d}
                    </span>
                  ))}
                  {item.allergens.length > 0 && (
                    <span className="rounded bg-amber-50 text-amber-800 px-1.5 py-0.5 text-[10px]">
                      Contains: {item.allergens.join(", ")}
                    </span>
                  )}
                </div>
                <div className="font-mono text-sm font-bold text-[#066839] mt-2">
                  {curr} {item.sellingPrice.toFixed(2)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => quickAdd(item)}
                className="shrink-0 rounded-xl bg-[#066839] text-white px-4 py-2 text-xs font-bold"
              >
                + Add
              </button>
            </div>
          ))}
        </div>

        {/* Guest Checkout Card */}
        {cart.length > 0 && (
          <form onSubmit={handleSubmitQrOrder} className="rounded-2xl border border-stone-300 bg-white p-4 space-y-3 shadow-md">
            <div className="font-bold text-sm">Your Order ({cart.reduce((s, c) => s + c.quantity, 0)} items)</div>
            <div className="divide-y divide-stone-100">
              {cart.map((c) => (
                <div key={c.key} className="py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold">{c.item.name}</span>
                    {c.variantName && <span className="text-stone-500"> ({c.variantName})</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCart((p) =>
                          p.map((x) => (x.key === c.key ? { ...x, quantity: x.quantity - 1 } : x)).filter((x) => x.quantity > 0)
                        )
                      }
                      className="w-6 h-6 rounded border font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold">{c.quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCart((p) => p.map((x) => (x.key === c.key ? { ...x, quantity: x.quantity + 1 } : x)))
                      }
                      className="w-6 h-6 rounded border font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <input
              placeholder="Your Name (optional)"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              placeholder="Allergies / Special Request..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#066839] text-white py-3 text-sm font-bold disabled:opacity-50"
            >
              {submitting ? "Sending to Kitchen & Bar..." : `Place Order · Est. ${curr} ${subtotal.toFixed(2)} (+ taxes)`}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
