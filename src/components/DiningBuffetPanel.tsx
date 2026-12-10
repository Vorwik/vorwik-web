"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface ParsedDish {
  selected: boolean;
  name: string;
  mealSession: "breakfast" | "lunch" | "dinner";
  category: string;
  priceLabel: string;
  dietaryTags: string[];
  confidence: number;
}

interface PublishedDish {
  id: string;
  name: string;
  mealSession: string;
  category: string;
  priceLabel: string;
  dietaryTags: string[];
}

interface LeaderboardEntry {
  dishId: string;
  name: string;
  mealSession: string;
  category: string;
  totalVotes: number;
  favouriteVotes: number;
  upVotes: number;
  downVotes: number;
  positivePct: number;
}

interface LeaderboardData {
  windowDays: number;
  totalVotes: number;
  topFavourites: LeaderboardEntry[];
  lowestRated: LeaderboardEntry[];
  liveBuffetAlerts: Array<{ id: string; code: string; title: string; status: string; createdAt: string | null }>;
}

export function DiningBuffetPanel({
  propertyUuid,
  propertyName,
  propertySlug,
  onNotify,
}: {
  propertyUuid: string;
  propertyName: string;
  propertySlug: string;
  onNotify: (msg: string) => void;
}) {
  const [dishes, setDishes] = useState<PublishedDish[]>([]);
  const [board, setBoard] = useState<LeaderboardData | null>(null);
  const [parsed, setParsed] = useState<ParsedDish[]>([]);
  const [parsing, setParsing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [parseWarning, setParseWarning] = useState("");
  const [pasteMode, setPasteMode] = useState(false);
  const [rawMenuText, setRawMenuText] = useState("");
  const [defaultSession, setDefaultSession] = useState<"breakfast" | "lunch" | "dinner">("breakfast");
  const [error, setError] = useState("");

  // Modals
  const [manualOpen, setManualOpen] = useState(false);
  const [mName, setMName] = useState("");
  const [mSession, setMSession] = useState<"breakfast" | "lunch" | "dinner">("breakfast");
  const [mCat, setMCat] = useState("Sri Lankan");
  const [mPrice, setMPrice] = useState("Included");

  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");

  const diningUrl =
    typeof window !== "undefined" && propertySlug
      ? `${window.location.origin}/dining-vote/${propertySlug}`
      : propertySlug
        ? `https://www.vorwik.com/dining-vote/${propertySlug}`
        : "";

  const loadData = useCallback(async () => {
    const pq = propertyUuid ? `property_id=${encodeURIComponent(propertyUuid)}` : "";
    try {
      const [dList, lb] = await Promise.all([
        apiFetch<PublishedDish[]>(`/reputation/dining/dishes${pq ? `?${pq}` : ""}`),
        apiFetch<LeaderboardData>(`/reputation/dining/leaderboard?days=7${pq ? `&${pq}` : ""}`),
      ]);
      setDishes(dList);
      setBoard(lb);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dining intelligence.");
    }
  }, [propertyUuid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!diningUrl) return;
    QRCode.toDataURL(diningUrl, { width: 220, margin: 1, color: { dark: "#0D3B2E", light: "#ffffff" } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [diningUrl]);

  async function fileToOptimizedDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Could not read file."));
      reader.readAsDataURL(file);
    });
    // Compress large images (>1.2MB) to stay well under serverless payload limits and speed up Gemini Vision OCR
    if (file.type.startsWith("image/") && file.size > 1_200_000) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = rawDataUrl;
        });
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return { dataUrl: canvas.toDataURL("image/jpeg", 0.82), mimeType: "image/jpeg" };
        }
      } catch {
        // Fallback to raw data URL if canvas resize fails
      }
    }
    return { dataUrl: rawDataUrl, mimeType: file.type || "image/jpeg" };
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setParseWarning("");
    setError("");
    try {
      const { dataUrl, mimeType } = await fileToOptimizedDataUrl(file);
      const res = await apiFetch<{
        provider: string;
        dishes: Array<{
          name: string;
          mealSession: "breakfast" | "lunch" | "dinner";
          category: string;
          priceLabel: string;
          dietaryTags: string[];
          confidence: number;
        }>;
        warning?: string;
      }>("/reputation/dining/parse-menu", {
        method: "POST",
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          defaultSession,
        }),
      });
      setParsed(res.dishes.map((d) => ({ ...d, selected: true })));
      if (res.warning) setParseWarning(res.warning);
      if (res.dishes.length > 0) onNotify(`AI extracted ${res.dishes.length} dish(es) via ${res.provider}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Menu AI scan failed.");
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  }

  async function handleParseText() {
    if (!rawMenuText.trim()) return;
    setParsing(true);
    setParseWarning("");
    setError("");
    try {
      const res = await apiFetch<{
        provider: string;
        dishes: Array<{
          name: string;
          mealSession: "breakfast" | "lunch" | "dinner";
          category: string;
          priceLabel: string;
          dietaryTags: string[];
          confidence: number;
        }>;
        warning?: string;
      }>("/reputation/dining/parse-menu", {
        method: "POST",
        body: JSON.stringify({ rawText: rawMenuText, defaultSession }),
      });
      setParsed(res.dishes.map((d) => ({ ...d, selected: true })));
      if (res.warning) setParseWarning(res.warning);
      if (res.dishes.length > 0) onNotify(`Extracted ${res.dishes.length} dish(es). Review & click Publish.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Menu parsing failed.");
    } finally {
      setParsing(false);
    }
  }

  async function publishSelected() {
    const chosen = parsed.filter((d) => d.selected && d.name.trim());
    if (chosen.length === 0) return;
    setPublishing(true);
    setError("");
    try {
      await apiFetch("/reputation/dining/dishes/bulk", {
        method: "POST",
        body: JSON.stringify({
          propertyId: propertyUuid || undefined,
          dishes: chosen.map((d) => ({
            name: d.name,
            mealSession: d.mealSession,
            category: d.category,
            priceLabel: d.priceLabel,
            dietaryTags: d.dietaryTags,
          })),
        }),
      });
      setParsed([]);
      setRawMenuText("");
      onNotify(`Published ${chosen.length} dish(es) live to Table QR Menu.`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish dishes.");
    } finally {
      setPublishing(false);
    }
  }

  async function addManualDish(e: React.FormEvent) {
    e.preventDefault();
    if (!mName.trim()) return;
    try {
      await apiFetch("/reputation/dining/dishes/bulk", {
        method: "POST",
        body: JSON.stringify({
          propertyId: propertyUuid || undefined,
          dishes: [{ name: mName.trim(), mealSession: mSession, category: mCat, priceLabel: mPrice, dietaryTags: [] }],
        }),
      });
      setManualOpen(false);
      setMName("");
      onNotify("Dish added to live QR menu.");
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add dish.");
    }
  }

  async function resolveBuffetAlert(taskId: string) {
    try {
      await apiFetch(`/reputation/recovery-tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "resolved", resolutionNotes: "Replenished / adjusted at buffet station." }),
      });
      onNotify("Live buffet alert marked resolved.");
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resolve alert.");
    }
  }

  async function removeDish(id: string) {
    try {
      await apiFetch(`/reputation/dining/dishes/${id}`, { method: "DELETE" });
      onNotify("Dish removed from QR menu.");
      loadData();
    } catch {
      /* ignore */
    }
  }

  const selectedCount = parsed.filter((d) => d.selected).length;

  return (
    <div className="space-y-5">
      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Dining &amp; Buffet Intelligence</h2>
          <p className="text-xs text-slate-500">
            Upload your menu photo/PDF so AI extracts dishes automatically, print Table-Tent QR, and track guest favourites.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            + Add Dish Manually
          </button>
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="rounded-lg bg-[#0D3B2E] hover:bg-[#145240] text-white px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
            Print Table QR
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{error}</div>
      )}

      {/* Live Buffet Alert Bars */}
      {board?.liveBuffetAlerts && board.liveBuffetAlerts.length > 0 && (
        <div className="space-y-2">
          {board.liveBuffetAlerts.map((a) => (
            <div
              key={a.id}
              className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-[#92400E] text-sm font-medium">
                <span className="material-symbols-outlined text-[20px]">notifications_active</span>
                <span>{a.title}</span>
              </div>
              <button
                type="button"
                onClick={() => resolveBuffetAlert(a.id)}
                className="rounded-lg bg-white border border-[#FDE68A] hover:border-[#92400E] text-[#92400E] px-3 py-1.5 text-xs font-semibold"
              >
                Mark Resolved
              </button>
            </div>
          ))}
        </div>
      )}

      {/* AI Menu Upload Card */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">document_scanner</span>
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">AI Menu Upload</h3>
              <p className="text-xs text-slate-500">Drop a menu photo/PDF or paste text — AI extracts every dish automatically.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={defaultSession}
              onChange={(e) => setDefaultSession(e.target.value as "breakfast" | "lunch" | "dinner")}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
            >
              <option value="breakfast">Default: Breakfast</option>
              <option value="lunch">Default: Lunch</option>
              <option value="dinner">Default: Dinner</option>
            </select>
            <button
              type="button"
              onClick={() => setPasteMode(!pasteMode)}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {pasteMode ? "Upload Photo/PDF" : "Paste Menu Text"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Dropzone or Text Paste */}
          <div className="lg:col-span-4 flex flex-col gap-2">
            {pasteMode ? (
              <div className="flex flex-col gap-2">
                <textarea
                  rows={5}
                  value={rawMenuText}
                  onChange={(e) => setRawMenuText(e.target.value)}
                  placeholder={"Breakfast\nString Hoppers & Kiri Hodi - Included\nWood-Fired Sourdough & Eggs - $14.00\nFresh Tropical Fruit Platter - Included"}
                  className="w-full rounded-xl border border-slate-300 p-3 text-xs"
                />
                <button
                  type="button"
                  disabled={parsing || !rawMenuText.trim()}
                  onClick={handleParseText}
                  className="rounded-lg bg-[#0D3B2E] text-white py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {parsing ? "Extracting..." : "Extract Dishes with AI"}
                </button>
              </div>
            ) : (
              <label className="flex-1 min-h-[160px] rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] hover:border-[#0D3B2E] p-5 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition">
                <span className="w-10 h-10 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">upload_file</span>
                </span>
                <span className="text-xs font-semibold text-slate-800">
                  {parsing ? "AI is scanning your menu..." : "Drop menu photo or PDF — AI extracts dishes"}
                </span>
                <span className="text-[11px] text-slate-500">JPG, PNG, or PDF up to 15 MB</span>
                <input type="file" accept=".pdf,image/*" onChange={handleFileSelect} className="sr-only" />
              </label>
            )}
            {parseWarning && (
              <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-2.5 text-[11px] text-[#92400E]">
                {parseWarning}
              </div>
            )}
          </div>

          {/* Right Editable Extracted Table */}
          <div className="lg:col-span-8 flex flex-col justify-between gap-3">
            {parsed.length > 0 ? (
              <>
                <div className="rounded-xl border border-slate-200 overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="p-2.5 w-8">✓</th>
                        <th className="p-2.5">Dish Name</th>
                        <th className="p-2.5">Session</th>
                        <th className="p-2.5">Category</th>
                        <th className="p-2.5">Price</th>
                        <th className="p-2.5">AI Conf</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsed.map((d, idx) => (
                        <tr key={idx}>
                          <td className="p-2.5">
                            <input
                              type="checkbox"
                              checked={d.selected}
                              onChange={(e) =>
                                setParsed((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                                )
                              }
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={d.name}
                              onChange={(e) =>
                                setParsed((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                                )
                              }
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={d.mealSession}
                              onChange={(e) =>
                                setParsed((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, mealSession: e.target.value as "breakfast" | "lunch" | "dinner" } : x
                                  )
                                )
                              }
                              className="rounded border border-slate-200 px-1.5 py-1 text-xs"
                            >
                              <option value="breakfast">Breakfast</option>
                              <option value="lunch">Lunch</option>
                              <option value="dinner">Dinner</option>
                            </select>
                          </td>
                          <td className="p-2 text-slate-600">{d.category}</td>
                          <td className="p-2 tabular-nums">{d.priceLabel}</td>
                          <td className="p-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                d.confidence >= 0.85
                                  ? "bg-[#ECFDF5] text-[#065F46]"
                                  : "bg-[#FFFBEB] text-[#92400E]"
                              }`}
                            >
                              {Math.round(d.confidence * 100)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">Edit any dish inline before publishing.</span>
                  <button
                    type="button"
                    disabled={publishing || selectedCount === 0}
                    onClick={publishSelected}
                    className="rounded-lg bg-[#0D3B2E] hover:bg-[#145240] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    {publishing ? "Publishing..." : `Publish ${selectedCount} Dishes to QR Menu`}
                  </button>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Active QR Menu Dishes ({dishes.length})
                  </span>
                  <span className="text-[11px] text-slate-500">Visible on /dining-vote/{propertySlug}</span>
                </div>
                {dishes.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No dishes published yet. Upload a menu photo/PDF on the left or click &ldquo;+ Add Dish Manually&rdquo;.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto">
                    {dishes.map((d) => (
                      <span
                        key={d.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs text-slate-700"
                      >
                        <span className="font-semibold">{d.name}</span>
                        <span className="text-[10px] uppercase text-emerald-700">{d.mealSession}</span>
                        <button
                          type="button"
                          onClick={() => removeDish(d.id)}
                          className="text-slate-400 hover:text-red-600 ml-0.5"
                          title="Remove dish"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Leaderboards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <article className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-[#065F46]">emoji_events</span>
              <h3 className="text-sm font-bold text-slate-900">Top Guest Favourites (7d)</h3>
            </div>
            <span className="rounded-full bg-[#ECFDF5] text-[#065F46] px-2.5 py-0.5 text-xs font-semibold">
              {board?.totalVotes || 0} votes
            </span>
          </div>
          {!board?.topFavourites.length ? (
            <p className="text-xs text-slate-500">Guest dish votes will appear here once diners scan the Table QR.</p>
          ) : (
            <div className="space-y-3">
              {board.topFavourites.map((item) => (
                <div key={item.dishId} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-900">{item.name}</span>
                    <span className="text-[#065F46] tabular-nums">
                      {item.favouriteVotes} ★ · {item.positivePct}% positive
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#ECFDF5] overflow-hidden">
                    <div className="h-full rounded-full bg-[#0D3B2E]" style={{ width: `${Math.max(12, item.positivePct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-[#B91C1C]">warning</span>
              <h3 className="text-sm font-bold text-slate-900">Lowest-Rated / Needs Attention</h3>
            </div>
            <span className="rounded-full bg-[#FEF2F2] text-[#B91C1C] px-2.5 py-0.5 text-xs font-semibold">
              Chef Review
            </span>
          </div>
          {!board?.lowestRated.length ? (
            <p className="text-xs text-slate-500">No negative dish flags in the last 7 days.</p>
          ) : (
            <div className="space-y-3">
              {board.lowestRated.map((item) => (
                <div key={item.dishId} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-900">{item.name}</span>
                    <span className="text-[#B91C1C] tabular-nums">{item.downVotes} negative vote(s)</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#FEF2F2] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#DC2626]"
                      style={{ width: `${Math.min(100, Math.max(18, 100 - item.positivePct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      {/* Modal: Manual Dish */}
      <Modal open={manualOpen} onClose={() => setManualOpen(false)} title="Add Dish Manually">
        <form onSubmit={addManualDish} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dish Name</label>
            <input
              type="text"
              required
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              placeholder="e.g. String Hoppers & Kiri Hodi"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Meal Session</label>
              <select
                value={mSession}
                onChange={(e) => setMSession(e.target.value as "breakfast" | "lunch" | "dinner")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="breakfast">Breakfast Buffet</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                type="text"
                value={mCat}
                onChange={(e) => setMCat(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Price Label</label>
            <input
              type="text"
              value={mPrice}
              onChange={(e) => setMPrice(e.target.value)}
              placeholder="Included or $14.00"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">
            Publish Dish to QR Menu
          </button>
        </form>
      </Modal>

      {/* Modal: Printable Table QR */}
      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="Printable Dining Table QR">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-full rounded-xl bg-[#0D3B2E] text-white p-5 flex flex-col items-center gap-2.5">
            <span className="text-xs font-semibold tracking-wider text-[#A7F3D0] uppercase">
              {propertyName} · DINING
            </span>
            {qrDataUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={qrDataUrl} alt="Dining Table QR" className="w-44 h-44 rounded-lg bg-white p-2" />
            )}
            <span className="text-xs text-white/90">Scan to vote your favourite buffet dish</span>
          </div>
          <div className="w-full flex gap-2">
            <input
              type="text"
              readOnly
              value={diningUrl}
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(diningUrl);
                onNotify("Dining QR link copied.");
              }}
              className="rounded-lg bg-[#0D3B2E] text-white px-3.5 py-2 text-xs font-semibold"
            >
              Copy
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
