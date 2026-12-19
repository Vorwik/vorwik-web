"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { collectSettledErrors, type FnbMenuItem } from "@/lib/fnbRealtime";

interface IngredientRow {
  id: string;
  sku: string;
  ingredientName: string;
  category: string;
  unit: string;
  purchaseUnit: string;
  currentStock: number;
  minParLevel: number;
  lastUnitCost: number;
  storageLocation: string;
  alertStatus: "healthy" | "low" | "out_of_stock";
}

interface RecipeRow {
  id: string;
  menuItemId: string;
  menuItemName: string;
  sellingPrice: number;
  ingredientName: string;
  qtyPerUnit: number;
  unit: string;
  currentStock: number;
  estimatedLineCost: number;
}

interface MovementRow {
  id: string;
  ingredientName: string;
  movementType: string;
  quantityDelta: number;
  unit: string;
  stockBefore: number;
  stockAfter: number;
  reason: string;
  createdAt: string | null;
}

interface PurchaseOrderRow {
  id: string;
  poNumber: string;
  supplierName: string;
  status: string;
  totalCost: number;
}

export default function FnbInventoryPage() {
  const { selectedProperty } = useAppContext();
  const propId = selectedProperty.uuid;
  const currency = selectedProperty.currencyCode || "USD";

  const [tab, setTab] = useState<"ingredients" | "recipes" | "adjust" | "purchases" | "movements">("ingredients");
  const [ingredients, setIngredients] = useState<IngredientRow[]>([]);
  const [recipes, setRecipes] = useState<RecipeRow[]>([]);
  const [menuItems, setMenuItems] = useState<FnbMenuItem[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [pos, setPos] = useState<PurchaseOrderRow[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [ingName, setIngName] = useState("");
  const [ingUnit, setIngUnit] = useState("kg");
  const [ingStock, setIngStock] = useState("10");
  const [ingPar, setIngPar] = useState("3");
  const [ingCost, setIngCost] = useState("8.50");

  const [recMenuId, setRecMenuId] = useState("");
  const [recIngId, setRecIngId] = useState("");
  const [recQty, setRecQty] = useState("150");
  const [recUnit, setRecUnit] = useState("g");

  const [adjIngId, setAdjIngId] = useState("");
  const [adjType, setAdjType] = useState<"purchase" | "waste" | "adjustment" | "transfer">("waste");
  const [adjDelta, setAdjDelta] = useState("-1");
  const [adjReason, setAdjReason] = useState("");

  const [poSupName, setPoSupName] = useState("");
  const [poIngId, setPoIngId] = useState("");
  const [poQty, setPoQty] = useState("10");
  const [poCost, setPoCost] = useState("8.00");

  const loadAll = useCallback(async () => {
    if (!propId) return;
    const results = await Promise.allSettled([
      apiFetch<IngredientRow[]>("/fnb/ingredients", { propertyId: propId }),
      apiFetch<RecipeRow[]>("/fnb/recipes", { propertyId: propId }),
      apiFetch<FnbMenuItem[]>("/fnb/menu-items", { propertyId: propId }),
      apiFetch<MovementRow[]>("/fnb/stock-movements", { propertyId: propId }),
      apiFetch<PurchaseOrderRow[]>("/fnb/purchase-orders", { propertyId: propId }),
    ]);
    const [ingsR, recsR, misR, movsR, poR] = results;
    if (ingsR.status === "fulfilled") {
      const ings = ingsR.value;
      setIngredients(ings);
      if (!recIngId && ings.length) setRecIngId(ings[0].id);
      if (!adjIngId && ings.length) setAdjIngId(ings[0].id);
      if (!poIngId && ings.length) setPoIngId(ings[0].id);
    }
    if (recsR.status === "fulfilled") setRecipes(recsR.value);
    if (misR.status === "fulfilled") {
      const mis = misR.value;
      setMenuItems(mis);
      if (!recMenuId && mis.length) setRecMenuId(mis[0].id);
    }
    if (movsR.status === "fulfilled") setMovements(movsR.value);
    if (poR.status === "fulfilled") setPos(poR.value);
    setError(collectSettledErrors(results, "Failed to load inventory"));
  }, [propId, recMenuId, recIngId, adjIngId, poIngId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-sm">F&amp;B Inventory, Recipes &amp; Stock Control</h1>
          <p className="text-body-md text-light-on-surface-variant">
            Shared ingredient inventory synced with Kitchen AI, automated unit-converted recipe stock deductions, purchase receiving &amp; waste tracking.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["ingredients", `Ingredients (${ingredients.length})`],
              ["recipes", `Recipes (${recipes.length})`],
              ["adjust", "Waste & Adjustments"],
              ["purchases", `Purchase Orders (${pos.length})`],
              ["movements", "Stock Movements"],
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

      {tab === "ingredients" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/fnb/ingredients", {
                  method: "POST",
                  propertyId: propId,
                  body: JSON.stringify({
                    ingredientName: ingName.trim(),
                    unit: ingUnit,
                    currentStock: Number(ingStock) || 0,
                    minParLevel: Number(ingPar) || 0,
                    lastUnitCost: Number(ingCost) || 0,
                  }),
                });
                setIngName("");
                notify("Ingredient saved.");
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
              }
            }}
            className="lg:col-span-4 rounded-xl border bg-white p-4 space-y-3 text-xs h-fit"
          >
            <div className="font-bold text-sm">Add / Update Ingredient</div>
            <input required placeholder="Ingredient name (e.g. Chicken Breast)" value={ingName} onChange={(e) => setIngName(e.target.value)} className="w-full rounded border px-3 py-2" />
            <div className="grid grid-cols-2 gap-2">
              <select value={ingUnit} onChange={(e) => setIngUnit(e.target.value)} className="rounded border px-2 py-2">
                <option value="kg">kg</option>
                <option value="g">g</option>
                <option value="l">l</option>
                <option value="ml">ml</option>
                <option value="unit">unit</option>
              </select>
              <input type="number" step="0.01" placeholder="Opening Stock" value={ingStock} onChange={(e) => setIngStock(e.target.value)} className="rounded border px-2 py-2 font-mono" />
              <input type="number" step="0.01" placeholder="Min Par" value={ingPar} onChange={(e) => setIngPar(e.target.value)} className="rounded border px-2 py-2 font-mono" />
              <input type="number" step="0.01" placeholder="Unit Cost" value={ingCost} onChange={(e) => setIngCost(e.target.value)} className="rounded border px-2 py-2 font-mono" />
            </div>
            <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">+ Save Ingredient</button>
          </form>

          <div className="lg:col-span-8 rounded-xl border bg-white divide-y divide-light-outline-variant">
            {ingredients.map((i) => (
              <div key={i.id} className="p-3.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-sm">{i.ingredientName}</div>
                  <div className="text-light-on-surface-variant">
                    {i.storageLocation} · Par {i.minParLevel} {i.unit} · Cost {currency} {i.lastUnitCost.toFixed(2)}/{i.unit}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-sm">{i.currentStock.toFixed(3)} {i.unit}</div>
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${i.alertStatus === "healthy" ? "bg-emerald-50 text-emerald-800" : "bg-red-100 text-red-900"}`}>
                    {i.alertStatus}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "recipes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/fnb/recipes", {
                  method: "POST",
                  propertyId: propId,
                  body: JSON.stringify({
                    menuItemId: recMenuId,
                    inventoryItemId: recIngId,
                    qtyPerUnit: Number(recQty) || 0.1,
                    unit: recUnit,
                  }),
                });
                notify("Recipe link saved — automatic stock deduction active.");
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
              }
            }}
            className="lg:col-span-4 rounded-xl border bg-white p-4 space-y-3 text-xs h-fit"
          >
            <div className="font-bold text-sm">Link Dish / Drink Recipe</div>
            <select value={recMenuId} onChange={(e) => setRecMenuId(e.target.value)} className="w-full rounded border px-2 py-2">
              {menuItems.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <select value={recIngId} onChange={(e) => setRecIngId(e.target.value)} className="w-full rounded border px-2 py-2">
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>{i.ingredientName} ({i.unit})</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" step="0.001" value={recQty} onChange={(e) => setRecQty(e.target.value)} className="rounded border px-2 py-2 font-mono" />
              <select value={recUnit} onChange={(e) => setRecUnit(e.target.value)} className="rounded border px-2 py-2">
                <option value="g">g</option>
                <option value="kg">kg</option>
                <option value="ml">ml</option>
                <option value="l">l</option>
                <option value="unit">unit</option>
              </select>
            </div>
            <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">+ Link Ingredient to Recipe</button>
          </form>

          <div className="lg:col-span-8 rounded-xl border bg-white divide-y divide-light-outline-variant">
            {recipes.map((r) => (
              <div key={r.id} className="p-3.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-sm">{r.menuItemName} → {r.ingredientName}</div>
                  <div className="text-light-on-surface-variant">
                    Uses {r.qtyPerUnit} {r.unit} per serving · Est. cost {currency} {r.estimatedLineCost.toFixed(2)} (Sell: {currency} {r.sellingPrice.toFixed(2)})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/fnb/recipes/${r.id}`, { method: "DELETE", propertyId: propId });
                    await loadAll();
                  }}
                  className="text-red-600 hover:underline font-semibold"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "adjust" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiFetch("/fnb/inventory/adjust", {
                method: "POST",
                propertyId: propId,
                body: JSON.stringify({
                  inventoryItemId: adjIngId,
                  movementType: adjType,
                  quantityDelta: Number(adjDelta),
                  reason: adjReason.trim(),
                }),
              });
              setAdjReason("");
              notify("Recorded inventory movement.");
              await loadAll();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Failed");
            }
          }}
          className="max-w-lg rounded-xl border bg-white p-5 space-y-3 text-xs"
        >
          <div className="font-bold text-sm">Record Waste, Spoilage, Transfer or Stock Adjustment</div>
          <select value={adjIngId} onChange={(e) => setAdjIngId(e.target.value)} className="w-full rounded border px-3 py-2">
            {ingredients.map((i) => (
              <option key={i.id} value={i.id}>{i.ingredientName} ({i.currentStock} {i.unit})</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select value={adjType} onChange={(e) => setAdjType(e.target.value as typeof adjType)} className="rounded border px-2 py-2">
              <option value="waste">Waste / Spoilage</option>
              <option value="adjustment">Audit Adjustment</option>
              <option value="purchase">Direct Restock</option>
              <option value="transfer">Location Transfer</option>
            </select>
            <input type="number" step="0.01" placeholder="Delta (+/-)" value={adjDelta} onChange={(e) => setAdjDelta(e.target.value)} className="rounded border px-2 py-2 font-mono" />
          </div>
          <input required minLength={2} placeholder="Reason *" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} className="w-full rounded border px-3 py-2" />
          <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">Submit Stock Movement</button>
        </form>
      )}

      {tab === "purchases" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/fnb/purchase-orders", {
                  method: "POST",
                  propertyId: propId,
                  body: JSON.stringify({
                    supplierName: poSupName.trim(),
                    items: [{ inventoryItemId: poIngId, quantity: Number(poQty) || 1, unit: "kg", unitCost: Number(poCost) || 0 }],
                  }),
                });
                setPoSupName("");
                notify("Purchase Order created.");
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
              }
            }}
            className="rounded-xl border bg-white p-4 space-y-3 text-xs h-fit"
          >
            <div className="font-bold text-sm">Create Purchase Order</div>
            <input required placeholder="Supplier name" value={poSupName} onChange={(e) => setPoSupName(e.target.value)} className="w-full rounded border px-3 py-2" />
            <select value={poIngId} onChange={(e) => setPoIngId(e.target.value)} className="w-full rounded border px-3 py-2">
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>{i.ingredientName}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" step="0.01" value={poQty} onChange={(e) => setPoQty(e.target.value)} placeholder="Qty" className="rounded border px-2 py-2 font-mono" />
              <input type="number" step="0.01" value={poCost} onChange={(e) => setPoCost(e.target.value)} placeholder="Unit Cost" className="rounded border px-2 py-2 font-mono" />
            </div>
            <button type="submit" className="w-full rounded bg-light-primary text-white py-2 font-bold">+ Issue Purchase Order</button>
          </form>

          <div className="space-y-2">
            {pos.map((po) => (
              <div key={po.id} className="rounded-xl border bg-white p-4 flex items-center justify-between text-xs">
                <div>
                  <div className="font-mono font-bold text-sm">{po.poNumber} · {po.supplierName}</div>
                  <div>Total: {currency} {po.totalCost.toFixed(2)} · Status: {po.status}</div>
                </div>
                {po.status !== "received" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/fnb/purchase-orders/${po.id}/receive`, { method: "POST", propertyId: propId });
                      notify(`Received stock from ${po.poNumber}.`);
                      await loadAll();
                    }}
                    className="rounded bg-emerald-600 text-white px-3 py-1.5 font-bold"
                  >
                    Receive into Stock
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "movements" && (
        <div className="rounded-xl border bg-white divide-y divide-light-outline-variant">
          {movements.map((m) => (
            <div key={m.id} className="p-3 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold">{m.ingredientName} · <span className="uppercase font-mono">{m.movementType}</span></div>
                <div className="text-light-on-surface-variant">{m.reason}</div>
              </div>
              <div className="text-right font-mono">
                <div className={m.quantityDelta < 0 ? "text-red-700 font-bold" : "text-emerald-700 font-bold"}>
                  {m.quantityDelta > 0 ? "+" : ""}{m.quantityDelta.toFixed(3)} {m.unit}
                </div>
                <div className="text-[11px] text-light-on-surface-variant">After: {m.stockAfter.toFixed(3)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
