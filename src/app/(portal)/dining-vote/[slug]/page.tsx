"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { getApiBaseUrl } from "@/lib/api";

type Lang = "en" | "si" | "ta";
type SessionKey = "breakfast" | "lunch" | "dinner";

interface DiningDish {
  id: string;
  name: string;
  mealSession: SessionKey;
  category: string;
  priceLabel: string;
  dietaryTags: string[];
}

interface DiningMenuResponse {
  propertyId: string;
  propertyName: string;
  slug: string;
  dishes: DiningDish[];
}

interface VoteState {
  isFavourite: boolean;
  thumbs: "" | "up" | "down";
  issueTags: string[];
}

const ISSUE_TAGS = ["Needs refill", "Too cold", "Bland", "Too spicy"];

const COPY: Record<
  Lang,
  {
    eyebrow: string;
    heading: string;
    breakfast: string;
    lunch: string;
    dinner: string;
    fav: string;
    adjustPrompt: string;
    cta: string;
    sent: string;
  }
> = {
  en: {
    eyebrow: "TABLE-TENT DINING FEEDBACK",
    heading: "Rate today's dishes for our kitchen team",
    breakfast: "Breakfast Buffet",
    lunch: "Lunch",
    dinner: "Dinner",
    fav: "Favourite",
    adjustPrompt: "What should our chef adjust?",
    cta: "Send to Chef",
    sent: "Sent to kitchen",
  },
  si: {
    eyebrow: "ආහාර ඇගයීම",
    heading: "අද ආහාර වට්ටෝරුව අගයන්න",
    breakfast: "උදේ ආහාර",
    lunch: "දිවා ආහාර",
    dinner: "රාත්‍රී ආහාර",
    fav: "ප්‍රියතම",
    adjustPrompt: "වැඩිදියුණු කළ යුත්තේ කුමක්ද?",
    cta: "අරක්කැමියාට යවන්න",
    sent: "මුළුතැන්ගෙට යැව්වා",
  },
  ta: {
    eyebrow: "உணவு மதிப்பீடு",
    heading: "இன்றைய உணவுகளை மதிப்பிடுங்கள்",
    breakfast: "காலை உணவு",
    lunch: "மதிய உணவு",
    dinner: "இரவு உணவு",
    fav: "பிடித்தது",
    adjustPrompt: "சமையல்காரர் என்ன மாற்ற வேண்டும்?",
    cta: "சமையல்காரருக்கு அனுப்பவும்",
    sent: "சமையலறைக்கு அனுப்பப்பட்டது",
  },
};

export default function DiningVotePage() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = String(params?.slug || "");
  const roomNumber = searchParams?.get("room") || "";

  const [lang, setLang] = useState<Lang>("en");
  const [sessionTab, setSessionTab] = useState<SessionKey>("breakfast");
  const [menu, setMenu] = useState<DiningMenuResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [votes, setVotes] = useState<Record<string, VoteState>>({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const t = COPY[lang];

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    fetch(`${getApiBaseUrl()}/public/dining/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("not_found");
        return (await res.json()) as DiningMenuResponse;
      })
      .then((d) => {
        setMenu(d);
        setNotFound(false);
        // Default to first session that has dishes
        const sessions: SessionKey[] = ["breakfast", "lunch", "dinner"];
        const firstWithDishes = sessions.find((s) => d.dishes.some((x) => x.mealSession === s));
        if (firstWithDishes) setSessionTab(firstWithDishes);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  const visibleDishes = useMemo(
    () => (menu?.dishes || []).filter((d) => d.mealSession === sessionTab),
    [menu, sessionTab]
  );

  const ratedEntries = useMemo(
    () =>
      Object.entries(votes).filter(
        ([, v]) => v.isFavourite || v.thumbs !== "" || v.issueTags.length > 0
      ),
    [votes]
  );

  function updateDishVote(dishId: string, updater: (prev: VoteState) => VoteState) {
    setSent(false);
    setVotes((prev) => {
      const cur = prev[dishId] || { isFavourite: false, thumbs: "", issueTags: [] };
      return { ...prev, [dishId]: updater(cur) };
    });
  }

  async function handleSend() {
    if (ratedEntries.length === 0) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`${getApiBaseUrl()}/public/dining/${encodeURIComponent(slug)}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mealSession: sessionTab,
          roomNumber,
          language: lang,
          votes: ratedEntries.map(([dishId, v]) => ({
            dishId,
            isFavourite: v.isFavourite,
            thumbs: v.thumbs,
            issueTags: v.issueTags,
          })),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.detail || "Could not submit dish votes.");
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5FAF7] flex items-center justify-center p-6 text-sm text-[#065F46]">
        Loading dining menu...
      </div>
    );
  }

  if (notFound || !menu) {
    return (
      <div className="min-h-screen bg-[#F5FAF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <h1 className="text-lg font-semibold text-slate-900">Dining Menu Not Found</h1>
          <p className="text-sm text-slate-500 mt-1">Please scan the dining table QR code provided by the hotel.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5FAF7] text-[#0F172A] flex flex-col">
      {/* Forest Emerald Sticky Header */}
      <header className="sticky top-0 z-20 w-full bg-[#0D3B2E] text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#145240] border border-[#A7F3D0]/30 flex items-center justify-center font-semibold text-sm shrink-0">
              V
            </span>
            <span className="font-semibold text-base sm:text-lg truncate">
              {menu.propertyName} · Dining
            </span>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full bg-[#145240]/80 p-0.5">
            {(
              [
                ["en", "EN"],
                ["si", "සිංහල"],
                ["ta", "தமிழ்"],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  lang === code ? "bg-white text-[#0D3B2E]" : "text-white/90 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-32 flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <div>
            <span className="text-xs font-semibold tracking-wider text-[#065F46]">{t.eyebrow}</span>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#0F172A] mt-0.5">{t.heading}</h1>
          </div>

          <div role="tablist" className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                ["breakfast", t.breakfast],
                ["lunch", t.lunch],
                ["dinner", t.dinner],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={sessionTab === k}
                onClick={() => setSessionTab(k)}
                className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium shrink-0 transition ${
                  sessionTab === k
                    ? "bg-[#0D3B2E] text-white"
                    : "bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs text-[#B91C1C]">
            {error}
          </div>
        )}

        {visibleDishes.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-10 text-center text-sm text-[#64748B]">
            No dishes published for this meal session yet. Try another meal tab above.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
            {visibleDishes.map((dish) => {
              const v = votes[dish.id] || { isFavourite: false, thumbs: "", issueTags: [] };
              const isDown = v.thumbs === "down";
              return (
                <article
                  key={dish.id}
                  className={`rounded-2xl bg-white p-4 flex flex-col gap-3 transition ${
                    isDown ? "border border-[#FECACA]" : "border border-[#E2E8F0]"
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-semibold text-[15px] text-[#0F172A]">{dish.name}</h2>
                      {dish.priceLabel && dish.priceLabel !== "Included" && (
                        <span className="text-xs font-medium text-[#64748B] tabular-nums shrink-0">
                          {dish.priceLabel}
                        </span>
                      )}
                    </div>
                    <span className="self-start rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-0.5 text-xs text-[#64748B]">
                      {dish.category}
                      {dish.dietaryTags.length > 0 ? ` · ${dish.dietaryTags.join(" · ")}` : ""}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateDishVote(dish.id, (cur) => ({ ...cur, isFavourite: !cur.isFavourite }))
                      }
                      className={`rounded-full px-3 py-1.5 flex items-center gap-1.5 text-xs font-medium transition ${
                        v.isFavourite
                          ? "bg-[#FFFBEB] border border-[#92400E]/40 text-[#92400E]"
                          : "bg-white border border-[#FDE68A] text-[#92400E] hover:bg-[#FFFBEB]"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">emoji_events</span>
                      <span>{t.fav}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Thumbs up ${dish.name}`}
                        onClick={() =>
                          updateDishVote(dish.id, (cur) => ({
                            ...cur,
                            thumbs: cur.thumbs === "up" ? "" : "up",
                            issueTags: [],
                          }))
                        }
                        className={`rounded-lg px-3 py-1.5 flex items-center transition ${
                          v.thumbs === "up"
                            ? "bg-[#ECFDF5] border border-[#0D3B2E] text-[#065F46]"
                            : "bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:border-slate-400"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]">thumb_up</span>
                      </button>

                      <button
                        type="button"
                        aria-label={`Thumbs down ${dish.name}`}
                        onClick={() =>
                          updateDishVote(dish.id, (cur) => ({
                            ...cur,
                            thumbs: cur.thumbs === "down" ? "" : "down",
                          }))
                        }
                        className={`rounded-lg px-3 py-1.5 flex items-center transition ${
                          isDown
                            ? "bg-[#FEF2F2] border border-[#DC2626] text-[#B91C1C]"
                            : "bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:border-slate-400"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]">thumb_down</span>
                      </button>
                    </div>
                  </div>

                  {isDown && (
                    <div className="pt-2.5 border-t border-[#E2E8F0] flex flex-col gap-2">
                      <span className="text-xs text-[#64748B]">{t.adjustPrompt}</span>
                      <div className="flex flex-wrap gap-1.5">
                        {ISSUE_TAGS.map((tag) => {
                          const active = v.issueTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                updateDishVote(dish.id, (cur) => ({
                                  ...cur,
                                  issueTags: cur.issueTags.includes(tag)
                                    ? cur.issueTags.filter((x) => x !== tag)
                                    : [...cur.issueTags, tag],
                                }))
                              }
                              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                                active
                                  ? "bg-[#FEF2F2] border border-[#DC2626] text-[#B91C1C]"
                                  : "bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]"
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Fixed Bottom White Bar */}
      <footer className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E8F0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#0F172A] tabular-nums">
              {ratedEntries.length} {ratedEntries.length === 1 ? "dish" : "dishes"} rated
            </span>
            {sent && (
              <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] px-2.5 py-0.5 text-xs font-medium">
                {t.sent}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={submitting || ratedEntries.length === 0}
            onClick={handleSend}
            className="rounded-lg bg-[#0D3B2E] hover:bg-[#145240] text-white py-2.5 px-5 text-sm font-semibold transition disabled:opacity-50"
          >
            {submitting ? "Sending..." : t.cta}
          </button>
        </div>
      </footer>
    </div>
  );
}
