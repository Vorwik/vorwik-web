"use client";

import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { getApiBaseUrl } from "@/lib/api";
import { sanitizeExternalUrl } from "@/lib/html";

type Lang = "en" | "si" | "ta";

interface FeedbackConfig {
  propertyId: string;
  propertyName: string;
  slug: string;
  location: string;
  tagline: string;
  coverImageUrl: string;
  allowAnonymousQr: boolean;
  piiRetentionDays: number;
  privacyNotice: string;
  googleReviewUrl?: string;
}

const COPY: Record<
  Lang,
  {
    heading: string;
    sub: string;
    ratingLabel: string;
    commentLabel: string;
    commentPlaceholder: string;
    roomLabel: string;
    resLabel: string;
    nameLabel: string;
    emailLabel: string;
    anonLabel: string;
    submit: string;
    submitting: string;
    thanksTitle: string;
    thanksBody: string;
    another: string;
  }
> = {
  en: {
    heading: "Share Your Stay Experience",
    sub: "Your honest feedback goes directly to our hotel team to celebrate great service and fix issues fast.",
    ratingLabel: "Overall Rating",
    commentLabel: "Tell us about your stay (rooms, cleanliness, staff, food, Wi-Fi...)",
    commentPlaceholder: "What did you enjoy, and what could we improve?",
    roomLabel: "Room Number (optional)",
    resLabel: "Booking Ref (optional)",
    nameLabel: "Your Name (optional)",
    emailLabel: "Email for manager follow-up (optional)",
    anonLabel: "Submit anonymously",
    submit: "Submit Feedback",
    submitting: "Submitting...",
    thanksTitle: "Thank You for Your Feedback",
    thanksBody: "Your review has been received by hotel management. Every guest voice helps us deliver a better stay.",
    another: "Submit another response",
  },
  si: {
    heading: "ඔබගේ නවාතැන් අත්දැකීම බෙදාගන්න",
    sub: "ඔබගේ අවංක අදහස් අපගේ සේවාව තවත් උසස් කිරීමට සහ ගැටලු ඉක්මනින් විසඳීමට උපකාරී වේ.",
    ratingLabel: "සමස්ත ඇගයීම",
    commentLabel: "ඔබගේ අත්දැකීම ගැන ලියන්න (කාමරය, පිරිසිදුකම, සේවකයන්, කෑම, Wi-Fi...)",
    commentPlaceholder: "ඔබ කැමති වූ දේ සහ අපට දියුණු කළ හැකි දේ ලියන්න...",
    roomLabel: "කාමර අංකය (විකල්ප)",
    resLabel: "වෙන්කිරීමේ අංකය (විකල්ප)",
    nameLabel: "ඔබගේ නම (විකල්ප)",
    emailLabel: "විද්‍යුත් තැපෑල (විකල්ප)",
    anonLabel: "නිර්නාමිකව යොමු කරන්න",
    submit: "අදහස් යොමු කරන්න",
    submitting: "යොමු කරමින්...",
    thanksTitle: "ඔබගේ අදහස් වලට බොහොම ස්තූතියි",
    thanksBody: "ඔබගේ ප්‍රතිචාරය හෝටල් කළමනාකාරීත්වය වෙත ලැබී ඇත.",
    another: "තවත් ප්‍රතිචාරයක් යොමු කරන්න",
  },
  ta: {
    heading: "உங்கள் தங்குமிட அனுபவத்தைப் பகிரவும்",
    sub: "உங்கள் நேர்மையான கருத்து எங்கள் சேவையை மேம்படுத்தவும் குறைகளை உடனடியாகச் சரிசெய்யவும் உதவுகிறது.",
    ratingLabel: "மொத்த மதிப்பீடு",
    commentLabel: "உங்கள் அனுபவம் குறித்து எழுதுங்கள் (அறை, சுத்தம், ஊழியர்கள், உணவு, Wi-Fi...)",
    commentPlaceholder: "உங்களுக்குப் பிடித்தவை மற்றும் மேம்படுத்த வேண்டியவற்றை எழுதுங்கள்...",
    roomLabel: "அறை எண் (விருப்பம்)",
    resLabel: "முன்பதிவு எண் (விருப்பம்)",
    nameLabel: "உங்கள் பெயர் (விருப்பம்)",
    emailLabel: "மின்னஞ்சல் (விருப்பம்)",
    anonLabel: "பெயரின்றி சமர்ப்பிக்கவும்",
    submit: "கருத்தைச் சமர்ப்பிக்கவும்",
    submitting: "சமர்ப்பிக்கிறது...",
    thanksTitle: "உங்கள் கருத்துக்கு மிக்க நன்றி",
    thanksBody: "உங்கள் கருத்து ஹோட்டல் நிர்வாகத்திடம் நேரடியாகச் சேர்ந்துள்ளது.",
    another: "மற்றொரு கருத்தைச் சமர்ப்பிக்கவும்",
  },
};

export default function PublicFeedbackPage() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = String(params?.slug || "");

  const [lang, setLang] = useState<Lang>("en");
  const [config, setConfig] = useState<FeedbackConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [roomNumber, setRoomNumber] = useState(searchParams?.get("room") || "");
  const [reservationCode, setReservationCode] = useState(searchParams?.get("res") || "");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [idempKey, setIdempKey] = useState(() => `qr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

  const t = COPY[lang];

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    fetch(`${getApiBaseUrl()}/public/feedback/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("not_found");
        return (await res.json()) as FeedbackConfig;
      })
      .then((data) => {
        if (active) {
          setConfig(data);
          setNotFound(false);
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (rating < 1 || rating > 5) {
      setError("Please select a star rating from 1 to 5.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${getApiBaseUrl()}/public/feedback/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempKey,
        },
        body: JSON.stringify({
          rating,
          comment,
          roomNumber,
          reservationCode,
          guestName: isAnonymous ? "" : guestName,
          guestEmail: isAnonymous ? "" : guestEmail,
          isAnonymous,
          idempotencyKey: idempKey,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Could not submit feedback. Please try again.");
      }
      const data = await res.json();
      setSubmittedId(data.feedbackId || "submitted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setRating(0);
    setComment("");
    setSubmittedId(null);
    setError("");
    setIdempKey(`qr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5faf7] flex items-center justify-center p-6">
        <div className="text-sm font-medium text-emerald-900/70">Loading guest feedback form...</div>
      </div>
    );
  }

  if (notFound || !config) {
    return (
      <div className="min-h-screen bg-[#f5faf7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-emerald-900/10 rounded-2xl p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900 mb-2">Feedback Page Not Found</h1>
          <p className="text-sm text-slate-600">
            Please check the QR code or link provided by your hotel front desk.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#eef8f3] via-[#f8fbf9] to-white py-8 px-4">
      <div className="max-w-xl mx-auto">
        <div className="bg-white border border-emerald-900/10 rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-[#0d3b2e] text-white px-6 py-6">
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
                Guest Stay Feedback
              </span>
              <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-xs">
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
                    className={`px-2.5 py-1 rounded-md font-medium transition ${
                      lang === code ? "bg-white text-[#0d3b2e]" : "text-emerald-100 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{config.propertyName}</h1>
            {config.location && <p className="text-sm text-emerald-100/80 mt-0.5">{config.location}</p>}
          </div>

          {submittedId ? (
            <div className="p-8 text-center flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#0D3B2E] text-white flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">check</span>
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-semibold text-slate-900">{t.thanksTitle}</h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">{t.thanksBody}</p>
              </div>

              {sanitizeExternalUrl(config.googleReviewUrl, "") && (
                <>
                  <div className="w-full border-t border-slate-200 my-1" />
                  <div className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 flex flex-col items-center text-center gap-2.5">
                    <div className="flex items-center justify-center gap-2">
                      <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                        <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                        <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                      </svg>
                      <h3 className="text-sm font-semibold text-slate-900">Share publicly on Google (optional)</h3>
                    </div>
                    <p className="text-xs text-slate-600 max-w-sm">
                      Every guest review—positive or constructive—helps future travelers.
                    </p>
                    <a
                      href={sanitizeExternalUrl(config.googleReviewUrl, "")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-white border border-slate-300 hover:border-slate-500 text-sm font-medium text-slate-800 transition"
                    >
                      Open Google Reviews ↗
                    </a>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center justify-center px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                {t.another}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{t.heading}</h2>
                <p className="text-sm text-slate-600 mt-1">{t.sub}</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">{t.ratingLabel} *</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} star`}
                      className={`w-12 h-12 rounded-xl border text-xl font-bold transition ${
                        star <= rating
                          ? "bg-amber-400 border-amber-500 text-white shadow-sm"
                          : "bg-slate-50 border-slate-200 text-slate-400 hover:border-amber-300"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                  {rating > 0 && (
                    <span className="ml-2 text-sm font-semibold text-slate-700">{rating} / 5</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">{t.commentLabel}</label>
                <textarea
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t.commentPlaceholder}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.roomLabel}</label>
                  <input
                    type="text"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="e.g. 204"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{t.resLabel}</label>
                  <input
                    type="text"
                    value={reservationCode}
                    onChange={(e) => setReservationCode(e.target.value)}
                    placeholder="e.g. RES-1042"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              {config.allowAnonymousQr && (
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>{t.anonLabel}</span>
                </label>
              )}

              {!isAnonymous && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">{t.nameLabel}</label>
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Guest name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">{t.emailLabel}</label>
                    <input
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="guest@email.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#0d3b2e] hover:bg-[#145240] text-white font-semibold text-sm transition disabled:opacity-50"
              >
                {submitting ? t.submitting : t.submit}
              </button>

              <p className="text-xs text-slate-500 leading-relaxed border-t border-slate-100 pt-3">
                {config.privacyNotice}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
