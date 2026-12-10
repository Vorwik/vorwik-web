"use client";

import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { getApiBaseUrl } from "@/lib/api";

type Lang = "en" | "si" | "ta";
type Mood = "happy" | "okay" | "fix";

interface PulseConfig {
  propertyId: string;
  propertyName: string;
  slug: string;
  location: string;
}

const ISSUES = [
  { key: "ac_temp", label: "AC / Temp", icon: "ac_unit" },
  { key: "housekeeping", label: "Housekeeping", icon: "cleaning_services" },
  { key: "wifi", label: "Wi-Fi", icon: "wifi" },
  { key: "food", label: "Food", icon: "restaurant" },
  { key: "noise", label: "Noise", icon: "volume_off" },
  { key: "service", label: "Service", icon: "room_service" },
];

const COPY: Record<
  Lang,
  {
    eyebrow: string;
    heading: string;
    loving: string;
    okay: string;
    fix: string;
    whatFix: string;
    noteLabel: string;
    notePlaceholder: string;
    ctaAlert: string;
    ctaHappy: string;
    reassurance: string;
  }
> = {
  en: {
    eyebrow: "IN-STAY PULSE CHECK",
    heading: "How is your stay going so far?",
    loving: "Loving it",
    okay: "It's okay",
    fix: "Needs fixing",
    whatFix: "What can we fix right now?",
    noteLabel: "Optional note",
    notePlaceholder: "Tell us a quick detail (e.g. AC is warm or need extra towels)...",
    ctaAlert: "Alert Hotel Team Now",
    ctaHappy: "Send Happy Check-In",
    reassurance: "Our duty manager receives this immediately while you're in-house.",
  },
  si: {
    eyebrow: "නවාතැන් සුවදුක් විමසීම",
    heading: "ඔබගේ නවාතැන දැනට කෙසේද?",
    loving: "ඉතා හොඳයි",
    okay: "සාමාන්‍යයි",
    fix: "විසඳිය යුතුයි",
    whatFix: "අපට දැන්ම නිවැරදි කළ හැක්කේ කුමක්ද?",
    noteLabel: "විකල්ප සටහන",
    notePlaceholder: "කෙටි විස්තරයක් ලියන්න...",
    ctaAlert: "හෝටල් කණ්ඩායමට දන්වන්න",
    ctaHappy: "සතුටුදායක බව යවන්න",
    reassurance: "ඔබ හෝටලයේ සිටියදීම අපගේ කළමනාකරුට මෙය ක්ෂණිකව ලැබේ.",
  },
  ta: {
    eyebrow: "தங்குமிட உடனடி கருத்து",
    heading: "உங்கள் தங்குமிடம் இதுவரை எப்படி உள்ளது?",
    loving: "மிக நன்று",
    okay: "பரவாயில்லை",
    fix: "சரிசெய்ய வேண்டும்",
    whatFix: "இப்போது நாங்கள் என்ன சரிசெய்ய வேண்டும்?",
    noteLabel: "விருப்ப குறிப்பு",
    notePlaceholder: "சுருக்கமான விவரத்தை எழுதுங்கள்...",
    ctaAlert: "ஹோட்டல் குழுவுக்கு உடனே தெரிவிக்கவும்",
    ctaHappy: "மகிழ்ச்சியைப் பகிரவும்",
    reassurance: "நீங்கள் தங்கியிருக்கும் போதே எங்கள் மேலாளருக்கு இது உடனடியாகச் சேரும்.",
  },
};

export default function GuestPulsePage() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = String(params?.slug || "");

  const [lang, setLang] = useState<Lang>("en");
  const [config, setConfig] = useState<PulseConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [roomNumber, setRoomNumber] = useState(searchParams?.get("room") || "");
  const [mood, setMood] = useState<Mood>("fix");
  const [selectedIssues, setSelectedIssues] = useState<string[]>(["AC / Temp"]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentResult, setSentResult] = useState<{ taskCode?: string; mood: Mood } | null>(null);
  const [error, setError] = useState("");

  const t = COPY[lang];

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    fetch(`${getApiBaseUrl()}/public/pulse/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("not_found");
        return (await res.json()) as PulseConfig;
      })
      .then((d) => {
        setConfig(d);
        setNotFound(false);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  function toggleIssue(label: string) {
    setSelectedIssues((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`${getApiBaseUrl()}/public/pulse/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mood,
          issues: mood === "happy" ? [] : selectedIssues,
          note,
          roomNumber,
          language: lang,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.detail || "Could not send pulse check.");
      }
      const data = await res.json();
      setSentResult({ taskCode: data.taskCode || "", mood });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5FAF7] flex items-center justify-center p-6 text-sm text-[#065F46]">
        Loading pulse check...
      </div>
    );
  }

  if (notFound || !config) {
    return (
      <div className="min-h-screen bg-[#F5FAF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <h1 className="text-lg font-semibold text-slate-900">Property Not Found</h1>
          <p className="text-sm text-slate-500 mt-1">Please scan the QR code inside your room.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5FAF7] text-[#0F172A] flex flex-col">
      {/* Deep Forest Emerald Top Header */}
      <header className="w-full bg-[#0D3B2E] text-white">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#145240] border border-[#A7F3D0]/30 flex items-center justify-center font-semibold text-sm shrink-0">
              V
            </span>
            <span className="font-semibold text-base sm:text-lg truncate">{config.propertyName}</span>
            {roomNumber && (
              <span className="rounded-full bg-[#145240] border border-[#A7F3D0]/30 px-2.5 py-0.5 text-xs font-medium tabular-nums shrink-0">
                Room {roomNumber}
              </span>
            )}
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

      {/* Main Centered Pulse Card */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-between gap-6">
        <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 flex flex-col gap-5 shadow-xs">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold tracking-wider text-[#065F46]">{t.eyebrow}</span>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#0F172A]">{t.heading}</h1>
          </div>

          {/* 3 Tappable Mood Cards */}
          <div role="radiogroup" className="grid grid-cols-3 gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={() => setMood("happy")}
              className={`rounded-xl bg-[#ECFDF5] p-3.5 sm:p-4 flex flex-col items-center justify-center gap-2 text-[#065F46] transition ${
                mood === "happy" ? "border-2 border-[#0D3B2E] shadow-xs" : "border border-[#A7F3D0]"
              }`}
            >
              <span className="material-symbols-outlined text-[30px]">sentiment_very_satisfied</span>
              <span className="text-xs sm:text-sm font-semibold text-center">{t.loving}</span>
            </button>

            <button
              type="button"
              onClick={() => setMood("okay")}
              className={`rounded-xl bg-[#FFFBEB] p-3.5 sm:p-4 flex flex-col items-center justify-center gap-2 text-[#92400E] transition ${
                mood === "okay" ? "border-2 border-[#92400E] shadow-xs" : "border border-[#FDE68A]"
              }`}
            >
              <span className="material-symbols-outlined text-[30px]">sentiment_neutral</span>
              <span className="text-xs sm:text-sm font-semibold text-center">{t.okay}</span>
            </button>

            <button
              type="button"
              onClick={() => setMood("fix")}
              className={`rounded-xl bg-[#FEF2F2] p-3.5 sm:p-4 flex flex-col items-center justify-center gap-2 text-[#B91C1C] transition ${
                mood === "fix" ? "border-2 border-[#DC2626] shadow-xs" : "border border-[#FECACA]"
              }`}
            >
              <span className="material-symbols-outlined text-[30px]">sentiment_dissatisfied</span>
              <span className="text-xs sm:text-sm font-semibold text-center">{t.fix}</span>
            </button>
          </div>

          {/* Expanded Service Recovery Panel */}
          {mood !== "happy" && (
            <div className="pt-4 border-t border-[#E2E8F0] flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-semibold text-[#0F172A]">{t.whatFix}</h2>
                <span className="rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-2.5 py-0.5 text-xs font-medium">
                  Priority
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ISSUES.map((item) => {
                  const active = selectedIssues.includes(item.label);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleIssue(item.label)}
                      className={`rounded-lg px-3 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-medium transition ${
                        active
                          ? "bg-[#ECFDF5] border border-[#0D3B2E] text-[#0D3B2E]"
                          : "bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] hover:border-slate-400"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Room Number</label>
                  <input
                    type="text"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="e.g. 204"
                    className="w-full rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#0D3B2E] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#64748B] mb-1">{t.noteLabel}</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t.notePlaceholder}
                    className="w-full rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#0D3B2E] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="w-full rounded-lg bg-[#0D3B2E] hover:bg-[#145240] text-white py-3 px-4 text-sm font-semibold transition disabled:opacity-50"
          >
            {submitting ? "Sending..." : mood === "happy" ? t.ctaHappy : t.ctaAlert}
          </button>

          {sentResult && (
            <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 flex items-center gap-2.5 text-[#065F46] text-sm">
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <span>
                {sentResult.mood === "happy"
                  ? "Thank you! So glad you are enjoying your stay."
                  : `Duty manager alerted${roomNumber ? ` for Room ${roomNumber}` : ""}${sentResult.taskCode ? ` (${sentResult.taskCode})` : ""}. Someone will assist shortly.`}
              </span>
            </div>
          )}
        </section>

        <footer className="text-center flex flex-col items-center gap-1 pb-4">
          <p className="text-xs sm:text-sm text-[#64748B] flex items-center justify-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-[#065F46]">verified_user</span>
            <span>{t.reassurance}</span>
          </p>
          <span className="text-xs text-[#64748B]">VORWIK Hospitality</span>
        </footer>
      </main>
    </div>
  );
}
