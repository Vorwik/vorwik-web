"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import {
  collectSettledErrors,
  type FnbCategory,
  type FnbMenuItem,
  type FnbModifierGroup,
  type FnbOutlet,
  type FnbStation,
} from "@/lib/fnbRealtime";

interface QrTokenRow {
  id: string;
  token: string;
  outletId: string | null;
  outletName: string;
  tableNumber: string;
  roomNumber: string;
  label: string;
  qrType: string;
  scanCount: number;
}

export default function FnbMenuOutletsQrPage() {
  const { selectedProperty } = useAppContext();
  const propId = selectedProperty.uuid;
  const currency = selectedProperty.currencyCode || "USD";

  const [tab, setTab] = useState<"menu" | "outlets" | "stations" | "modifiers" | "qr">("menu");
  const [outlets, setOutlets] = useState<FnbOutlet[]>([]);
  const [stations, setStations] = useState<FnbStation[]>([]);
  const [categories, setCategories] = useState<FnbCategory[]>([]);
  const [items, setItems] = useState<FnbMenuItem[]>([]);
  const [modGroups, setModGroups] = useState<FnbModifierGroup[]>([]);
  const [qrTokens, setQrTokens] = useState<QrTokenRow[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [outCode, setOutCode] = useState("");
  const [outName, setOutName] = useState("");
  const [outType, setOutType] = useState("restaurant");

  const [stCode, setStCode] = useState("");
  const [stName, setStName] = useState("");
  const [stOutletId, setStOutletId] = useState("");
  const [stType, setStType] = useState("kitchen");
  const [stPrefix, setStPrefix] = useState("KOT");

  const [catName, setCatName] = useState("");
  const [catOutletId, setCatOutletId] = useState("");
  const [catStationId, setCatStationId] = useState("");

  const [miName, setMiName] = useState("");
  const [miOutletId, setMiOutletId] = useState("");
  const [miCatId, setMiCatId] = useState("");
  const [miStationId, setMiStationId] = useState("");
  const [miPrice, setMiPrice] = useState("15.00");
  const [miType, setMiType] = useState("food");

  const [mgName, setMgName] = useState("");
  const [mgModsCsv, setMgModsCsv] = useState("Extra Cheese:2.5, No Onions:0, Extra Spicy:0");

  const [qrOutletId, setQrOutletId] = useState("");
  const [qrType, setQrType] = useState<"table" | "room" | "takeaway">("room");
  const [qrRoom, setQrRoom] = useState("101");
  const [qrLabel, setQrLabel] = useState("Room 101 In-Room QR");

  const loadAll = useCallback(async () => {
    if (!propId) return;
    const results = await Promise.allSettled([
      apiFetch<FnbOutlet[]>("/fnb/outlets", { propertyId: propId }),
      apiFetch<FnbStation[]>("/fnb/stations", { propertyId: propId }),
      apiFetch<FnbCategory[]>("/fnb/categories", { propertyId: propId }),
      apiFetch<FnbMenuItem[]>("/fnb/menu-items", { propertyId: propId }),
      apiFetch<FnbModifierGroup[]>("/fnb/modifier-groups", { propertyId: propId }),
      apiFetch<QrTokenRow[]>("/fnb/qr-tokens", { propertyId: propId }),
    ]);
    const [outsR, stsR, catsR, misR, mgsR, qrsR] = results;
    if (outsR.status === "fulfilled") {
      const outs = outsR.value;
      setOutlets(outs);
      if (!miOutletId && outs.length > 0) setMiOutletId(outs[0].id);
      if (!stOutletId && outs.length > 0) setStOutletId(outs[0].id);
      if (!qrOutletId && outs.length > 0) setQrOutletId(outs[0].id);
    }
    if (stsR.status === "fulfilled") setStations(stsR.value);
    if (catsR.status === "fulfilled") setCategories(catsR.value);
    if (misR.status === "fulfilled") setItems(misR.value);
    if (mgsR.status === "fulfilled") setModGroups(mgsR.value);
    if (qrsR.status === "fulfilled") setQrTokens(qrsR.value);
    setError(collectSettledErrors(results, "Failed to load F&B catalog"));
  }, [propId, miOutletId, stOutletId, qrOutletId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleToggleAvail = async (item: FnbMenuItem, nextStatus: FnbMenuItem["availabilityStatus"]) => {
    try {
      await apiFetch(`/fnb/menu-items/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        propertyId: propId,
        body: JSON.stringify({ availabilityStatus: nextStatus }),
      });
      notify(`Updated ${item.name} -> ${nextStatus}`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-sm">Outlets, Menu, Preparation Stations &amp; QR Setup</h1>
          <p className="text-body-md text-light-on-surface-variant">
            Configure multi-outlet menus, variants, modifiers, 4-level KOT/BOT routing stations, and Guest QR ordering tokens.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["menu", `Menu & Categories (${items.length})`],
              ["outlets", `Outlets (${outlets.length})`],
              ["stations", `KOT/BOT Stations (${stations.length})`],
              ["modifiers", `Modifiers (${modGroups.length})`],
              ["qr", `QR Tokens (${qrTokens.length})`],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                tab === k ? "bg-light-primary text-white border-light-primary" : "bg-white border-light-outline-variant"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {toast && <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-950">✓ {toast}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900">{error}</div>}

      {tab === "menu" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch("/fnb/categories", {
                    method: "POST",
                    propertyId: propId,
                    body: JSON.stringify({
                      outletId: catOutletId || outlets[0]?.id || null,
                      defaultStationId: catStationId || null,
                      name: catName.trim(),
                    }),
                  });
                  setCatName("");
                  notify("Category created.");
                  await loadAll();
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Failed");
                }
              }}
              className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-2.5 text-xs"
            >
              <div className="font-bold text-sm">Add Menu Category</div>
              <input
                required
                placeholder="Category name (e.g. Burgers, Cocktails)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full rounded border border-light-outline-variant px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <select value={catOutletId} onChange={(e) => setCatOutletId(e.target.value)} className="rounded border px-2 py-1.5">
                  <option value="">Default Outlet</option>
                  {outlets.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
                <select value={catStationId} onChange={(e) => setCatStationId(e.target.value)} className="rounded border px-2 py-1.5">
                  <option value="">Auto Station</option>
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.ticketPrefix})</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">
                + Create Category
              </button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch("/fnb/menu-items", {
                    method: "POST",
                    propertyId: propId,
                    body: JSON.stringify({
                      outletId: miOutletId || outlets[0]?.id || null,
                      categoryId: miCatId || categories[0]?.id || null,
                      stationId: miStationId || null,
                      name: miName.trim(),
                      basePrice: Number(miPrice) || 0,
                      sellingPrice: Number(miPrice) || 0,
                      itemType: miType,
                    }),
                  });
                  setMiName("");
                  notify("Menu item added.");
                  await loadAll();
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Failed");
                }
              }}
              className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-2.5 text-xs"
            >
              <div className="font-bold text-sm">Add Menu Item / Drink</div>
              <input
                required
                placeholder="Item name (e.g. Chicken Burger, Iced Coffee)"
                value={miName}
                onChange={(e) => setMiName(e.target.value)}
                className="w-full rounded border border-light-outline-variant px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <select value={miOutletId} onChange={(e) => setMiOutletId(e.target.value)} className="rounded border px-2 py-1.5">
                  {outlets.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
                <select value={miCatId} onChange={(e) => setMiCatId(e.target.value)} className="rounded border px-2 py-1.5">
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <select value={miStationId} onChange={(e) => setMiStationId(e.target.value)} className="rounded border px-2 py-1.5">
                  <option value="">Inherit Station</option>
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.ticketPrefix})</option>
                  ))}
                </select>
                <select value={miType} onChange={(e) => setMiType(e.target.value)} className="rounded border px-2 py-1.5">
                  <option value="food">Food (KOT)</option>
                  <option value="beverage">Beverage (BOT)</option>
                  <option value="liquor">Liquor / Cocktail (BOT)</option>
                  <option value="pastry">Pastry / Dessert</option>
                </select>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder={`Selling Price (${currency})`}
                value={miPrice}
                onChange={(e) => setMiPrice(e.target.value)}
                className="w-full rounded border border-light-outline-variant px-2.5 py-1.5 font-mono"
              />
              <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">
                + Create Menu Item
              </button>
            </form>
          </div>

          <div className="xl:col-span-7 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-2">
            <h2 className="font-headline text-title-md">Menu Catalog ({items.length})</h2>
            <div className="divide-y divide-light-outline-variant">
              {items.map((it) => (
                <div key={it.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-sm">
                      {it.name}{" "}
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono">
                        {it.ticketPrefix || "AUTO"} · {it.stationName || "Outlet Default"}
                      </span>
                    </div>
                    <div className="text-light-on-surface-variant">
                      {it.categoryName} · {currency} {it.sellingPrice.toFixed(2)}
                    </div>
                  </div>
                  <select
                    value={it.availabilityStatus}
                    onChange={(e) => void handleToggleAvail(it, e.target.value as FnbMenuItem["availabilityStatus"])}
                    className="rounded border border-light-outline-variant px-2 py-1 font-semibold"
                  >
                    <option value="available">Available</option>
                    <option value="sold_out">Sold Out (86&apos;d)</option>
                    <option value="temp_unavailable">Temporarily Unavailable</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "outlets" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/fnb/outlets", {
                  method: "POST",
                  propertyId: propId,
                  body: JSON.stringify({ code: outCode.trim(), name: outName.trim(), outletType: outType }),
                });
                setOutCode("");
                setOutName("");
                notify("Outlet created.");
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
              }
            }}
            className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-3 text-xs"
          >
            <div className="font-bold text-sm">Create F&amp;B Outlet</div>
            <input required placeholder="Code (e.g. ROOF-BAR)" value={outCode} onChange={(e) => setOutCode(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
            <input required placeholder="Name (e.g. Rooftop Restaurant)" value={outName} onChange={(e) => setOutName(e.target.value)} className="w-full rounded border px-3 py-2" />
            <select value={outType} onChange={(e) => setOutType(e.target.value)} className="w-full rounded border px-3 py-2">
              <option value="restaurant">Restaurant</option>
              <option value="bar">Bar</option>
              <option value="pool_bar">Pool Bar</option>
              <option value="cafe">Café</option>
              <option value="room_service">Room Service</option>
              <option value="banquet">Banquet &amp; Events</option>
              <option value="buffet">Buffet</option>
            </select>
            <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">+ Add Outlet</button>
          </form>
          <div className="space-y-2">
            {outlets.map((o) => (
              <div key={o.id} className="rounded-xl border border-light-outline-variant bg-white p-4 text-xs">
                <div className="font-bold text-sm">{o.name} ({o.code})</div>
                <div className="text-light-on-surface-variant">{o.outletType} · Tax {o.taxRatePct}% · Svc {o.serviceChargePct}%</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "stations" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/fnb/stations", {
                  method: "POST",
                  propertyId: propId,
                  body: JSON.stringify({
                    outletId: stOutletId || null,
                    code: stCode.trim(),
                    name: stName.trim(),
                    stationType: stType,
                    ticketPrefix: stPrefix.trim(),
                  }),
                });
                setStCode("");
                setStName("");
                notify("Preparation station created.");
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
              }
            }}
            className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-3 text-xs"
          >
            <div className="font-bold text-sm">Add Configurable Preparation Station</div>
            <input required placeholder="Code (e.g. GRILL-01, COFFEE-01)" value={stCode} onChange={(e) => setStCode(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
            <input required placeholder="Station Name (e.g. Grill Station, Pool Bar)" value={stName} onChange={(e) => setStName(e.target.value)} className="w-full rounded border px-3 py-2" />
            <div className="grid grid-cols-2 gap-2">
              <select value={stType} onChange={(e) => { setStType(e.target.value); setStPrefix(["bar", "coffee"].includes(e.target.value) ? "BOT" : "KOT"); }} className="rounded border px-2 py-2">
                <option value="kitchen">Main Kitchen</option>
                <option value="cold_kitchen">Cold Kitchen</option>
                <option value="grill">Grill Station</option>
                <option value="dessert">Dessert / Bakery</option>
                <option value="bar">Bar</option>
                <option value="coffee">Coffee Bar</option>
              </select>
              <input value={stPrefix} onChange={(e) => setStPrefix(e.target.value.toUpperCase())} placeholder="Prefix KOT/BOT" className="rounded border px-2 py-2 font-mono" />
            </div>
            <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">+ Add Preparation Station</button>
          </form>
          <div className="space-y-2">
            {stations.map((s) => (
              <div key={s.id} className="rounded-xl border border-light-outline-variant bg-white p-4 text-xs flex justify-between">
                <div>
                  <div className="font-bold text-sm">{s.name} ({s.code})</div>
                  <div className="text-light-on-surface-variant">{s.stationType} · Prefix: {s.ticketPrefix} · {s.outletName}</div>
                </div>
                <span className="font-mono font-bold">{s.activeTickets} active</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "modifiers" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const mods = mgModsCsv
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .map((s) => {
                  const [n, p] = s.split(":");
                  return { name: (n || "").trim(), priceDelta: Number(p) || 0 };
                });
              try {
                await apiFetch("/fnb/modifier-groups", {
                  method: "POST",
                  propertyId: propId,
                  body: JSON.stringify({ name: mgName.trim(), modifiers: mods }),
                });
                setMgName("");
                notify("Modifier group created.");
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
              }
            }}
            className="rounded-xl border border-light-outline-variant bg-white p-4 space-y-3 text-xs"
          >
            <div className="font-bold text-sm">Create Modifier / Add-On Group</div>
            <input required placeholder="Group name (e.g. Burger Add-ons, Milk Choice)" value={mgName} onChange={(e) => setMgName(e.target.value)} className="w-full rounded border px-3 py-2" />
            <input placeholder="Options name:price comma-separated" value={mgModsCsv} onChange={(e) => setMgModsCsv(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
            <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">+ Save Modifier Group</button>
          </form>
          <div className="space-y-2">
            {modGroups.map((g) => (
              <div key={g.id} className="rounded-xl border bg-white p-4 text-xs">
                <div className="font-bold text-sm">{g.name}</div>
                <div className="text-light-on-surface-variant mt-1">
                  {g.modifiers.map((m) => `${m.name} (+${currency} ${m.priceDelta})`).join(" · ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "qr" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/fnb/qr-tokens", {
                  method: "POST",
                  propertyId: propId,
                  body: JSON.stringify({
                    outletId: qrOutletId || outlets[0]?.id,
                    qrType,
                    roomNumber: qrType === "room" ? qrRoom.trim() : "",
                    label: qrLabel.trim(),
                  }),
                });
                notify("QR token generated.");
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
              }
            }}
            className="rounded-xl border bg-white p-4 space-y-3 text-xs"
          >
            <div className="font-bold text-sm">Generate Guest QR Ordering Token</div>
            <select value={qrOutletId} onChange={(e) => setQrOutletId(e.target.value)} className="w-full rounded border px-3 py-2">
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
            <select value={qrType} onChange={(e) => setQrType(e.target.value as typeof qrType)} className="w-full rounded border px-3 py-2">
              <option value="table">Table Ordering</option>
              <option value="room">In-Room Dining QR</option>
              <option value="takeaway">Counter Takeaway QR</option>
            </select>
            {qrType === "room" && (
              <input placeholder="Room Number" value={qrRoom} onChange={(e) => setQrRoom(e.target.value)} className="w-full rounded border px-3 py-2" />
            )}
            <input required placeholder="Display Label" value={qrLabel} onChange={(e) => setQrLabel(e.target.value)} className="w-full rounded border px-3 py-2" />
            <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">+ Generate QR Code</button>
          </form>
          <div className="space-y-2">
            {qrTokens.map((q) => (
              <div key={q.id} className="rounded-xl border bg-white p-3.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-sm">{q.label}</div>
                  <div className="text-light-on-surface-variant font-mono">
                    /fnb/qr/{q.token} · {q.outletName} · Scans: {q.scanCount}
                  </div>
                </div>
                <Link href={`/fnb/qr/${encodeURIComponent(q.token)}`} target="_blank" className="rounded bg-emerald-50 border border-emerald-300 text-emerald-900 px-3 py-1.5 font-bold">
                  Open QR Menu ↗
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
