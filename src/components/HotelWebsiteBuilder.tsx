"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useBackend } from "@/components/BackendProvider";
import { apiFetch } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/accommodationTypes";
import { compressImageToDataUrl } from "@/lib/imageCompress";

interface WebsitePhoto {
  id: string;
  url: string;
  caption: string;
}

interface WebsiteReview {
  id: string;
  guestName: string;
  country: string;
  rating: number;
  quote: string;
  source: string;
  date: string;
}

interface WebsiteRoomType {
  id: string;
  code: string;
  name: string;
  baseRate: number;
  imageUrl: string;
}

interface WebsiteProfile {
  slug: string;
  name: string;
  city: string;
  country: string;
  tagline: string;
  about: string;
  theme: "emerald" | "coastal" | "terracotta" | "charcoal" | string;
  amenities: string[];
  instagram: string;
  contactEmail: string;
  whatsappPhone: string;
  googleReviewUrl: string;
  mapUrl: string;
  heroImage: string;
  gallery: WebsitePhoto[];
  reviews: WebsiteReview[];
  roomTypes: WebsiteRoomType[];
}

const AMENITY_PRESETS = [
  "Free High-Speed Wi-Fi",
  "Swimming Pool",
  "Breakfast Included",
  "Beachfront",
  "Air Conditioning",
  "Free Parking",
  "Airport Transfer",
  "Restaurant & Cafe",
  "Spa & Wellness",
  "Ocean View",
  "Tropical Garden",
  "24/7 Front Desk",
  "Family Rooms",
  "Pet Friendly",
];

const THEME_OPTIONS = [
  { id: "terracotta", label: "Warm Terracotta (Casa Maris)", swatch: "#A1392F" },
  { id: "emerald", label: "Forest Emerald", swatch: "#066839" },
  { id: "coastal", label: "Coastal Navy", swatch: "#134074" },
  { id: "charcoal", label: "Luxury Charcoal", swatch: "#1F2421" },
];

export function HotelWebsiteBuilder() {
  const { status: syncStatus, activeProperty } = useBackend();
  const slug = activeProperty?.slug || activeProperty?.id || "";

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tagline, setTagline] = useState("");
  const [about, setAbout] = useState("");
  const [theme, setTheme] = useState("emerald");
  const [amenities, setAmenities] = useState<string[]>([]);
  const [instagram, setInstagram] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [heroImage, setHeroImage] = useState("");
  const [heroUrlInput, setHeroUrlInput] = useState("");
  const [gallery, setGallery] = useState<WebsitePhoto[]>([]);
  const [galleryCaption, setGalleryCaption] = useState("");
  const [galleryUrlInput, setGalleryUrlInput] = useState("");
  const [reviews, setReviews] = useState<WebsiteReview[]>([]);
  const [roomTypes, setRoomTypes] = useState<WebsiteRoomType[]>([]);
  const [roomTypeImages, setRoomTypeImages] = useState<Record<string, string>>({});

  // Add review form
  const [revName, setRevName] = useState("");
  const [revCountry, setRevCountry] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revSource, setRevSource] = useState("Google");
  const [revQuote, setRevQuote] = useState("");

  const loadWebsite = useCallback(async () => {
    if (syncStatus !== "live" || !slug) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<WebsiteProfile>(`/properties/${slug}/website`);
      setTagline(data.tagline || "");
      setAbout(data.about || "");
      setTheme(data.theme || "emerald");
      setAmenities(data.amenities || []);
      setInstagram(data.instagram || "");
      setContactEmail(data.contactEmail || "");
      setHeroImage(data.heroImage || "");
      setGallery(data.gallery || []);
      setReviews(data.reviews || []);
      setRoomTypes(data.roomTypes || []);
      const map: Record<string, string> = {};
      for (const rt of data.roomTypes || []) {
        map[rt.id] = rt.imageUrl || "";
      }
      setRoomTypeImages(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load hotel website settings");
    } finally {
      setLoading(false);
    }
  }, [syncStatus, slug]);

  useEffect(() => {
    loadWebsite();
  }, [loadWebsite]);

  const toggleAmenity = (label: string) => {
    setAmenities((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label]
    );
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1400, 0.8);
      setHeroImage(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed");
    }
    e.target.value = "";
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (gallery.length >= 8) {
      setError("You can upload up to 8 gallery photos.");
      return;
    }
    setError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1200, 0.78);
      setGallery((prev) => [
        ...prev,
        {
          id: `ph-${Date.now()}`,
          url: compressed,
          caption: galleryCaption.trim() || file.name.replace(/\.[^.]+$/, ""),
        },
      ]);
      setGalleryCaption("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed");
    }
    e.target.value = "";
  };

  const handleAddGalleryUrl = () => {
    if (!galleryUrlInput.trim() || gallery.length >= 8) return;
    setGallery((prev) => [
      ...prev,
      {
        id: `ph-${Date.now()}`,
        url: galleryUrlInput.trim(),
        caption: galleryCaption.trim() || "Property View",
      },
    ]);
    setGalleryUrlInput("");
    setGalleryCaption("");
  };

  const handleRoomPhotoUpload = async (rtId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1100, 0.78);
      setRoomTypeImages((prev) => ({ ...prev, [rtId]: compressed }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Room photo upload failed");
    }
    e.target.value = "";
  };

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (revName.trim().length < 2 || revQuote.trim().length < 5) return;
    setReviews((prev) => [
      {
        id: `rev-${Date.now()}`,
        guestName: revName.trim(),
        country: revCountry.trim(),
        rating: revRating,
        quote: revQuote.trim(),
        source: revSource,
        date: new Date().toISOString().slice(0, 7),
      },
      ...prev,
    ]);
    setRevName("");
    setRevCountry("");
    setRevRating(5);
    setRevQuote("");
  };

  const handlePublish = async () => {
    if (!slug) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      await apiFetch(`/properties/${slug}/website`, {
        method: "PUT",
        body: JSON.stringify({
          tagline,
          about,
          theme,
          amenities,
          instagram,
          contactEmail,
          heroImage,
          gallery,
          reviews,
          roomTypeImages,
        }),
      });
      setSavedMsg("Your boutique hotel website is LIVE and updated!");
      setTimeout(() => setSavedMsg(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish website");
    } finally {
      setSaving(false);
    }
  };

  const websiteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/hotel/${slug}`
      : `https://vorwik.com/hotel/${slug}`;

  return (
    <div className="space-y-6">
      {/* Live Website Banner */}
      <section className="rounded-lg border border-light-primary/40 bg-light-primary-container/25 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-block rounded-full bg-light-primary text-light-on-primary px-2.5 py-0.5 font-label text-[11px]">
            Personal Boutique Website + 0% Booking Engine
          </span>
          <h2 className="font-headline text-title-md text-light-on-surface">
            Your Live Hotel Website
          </h2>
          <p className="font-mono text-mono-sm text-light-primary break-all">{websiteUrl}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={`/hotel/${slug}`}
            target="_blank"
            className="rounded border border-light-primary text-light-primary bg-light-surface-container-lowest px-4 py-2 font-label text-label-sm hover:bg-light-primary-container/30"
          >
            Preview Live Website ↗
          </Link>
          <button
            type="button"
            disabled={saving || loading}
            onClick={handlePublish}
            className="rounded bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Publishing..." : "Save & Publish Website"}
          </button>
        </div>
      </section>

      {savedMsg && (
        <div className="rounded-md border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {savedMsg}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {/* Brand Story, Theme & Amenities */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
        <h3 className="font-headline text-headline-md text-light-on-surface">
          1. Story, Theme &amp; Highlights
        </h3>

        <div className="space-y-2">
          <span className="font-label text-label-sm text-light-on-surface-variant">Website Color Theme</span>
          <div className="flex flex-wrap gap-2">
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-label text-label-sm ${
                  theme === t.id
                    ? "border-light-primary bg-light-primary-container/50 text-light-on-surface"
                    : "border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant"
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: t.swatch }} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="font-label text-label-sm text-light-on-surface-variant">Hero Tagline</span>
            <input
              placeholder="e.g. Boutique coastal sanctuary steps from Galle Fort"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="font-label text-label-sm text-light-on-surface-variant">About Our Property</span>
            <textarea
              rows={3}
              placeholder="Tell guests what makes your hotel special — architecture, cuisine, views, hospitality..."
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Public Reservations Email</span>
            <input
              type="email"
              placeholder="stay@yourhotel.com"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Instagram Link (Optional)</span>
            <input
              type="url"
              placeholder="https://instagram.com/yourhotel"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
            />
          </label>
        </div>

        <div className="space-y-2 pt-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">Property Amenities</span>
          <div className="flex flex-wrap gap-2">
            {AMENITY_PRESETS.map((am) => {
              const active = amenities.includes(am);
              return (
                <button
                  key={am}
                  type="button"
                  onClick={() => toggleAmenity(am)}
                  className={`rounded-full border px-3 py-1 text-xs font-label ${
                    active
                      ? "bg-light-primary text-light-on-primary border-light-primary"
                      : "bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant"
                  }`}
                >
                  {active ? `✓ ${am}` : `+ ${am}`}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Hero Photo & Photo Gallery Uploads */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-5">
        <div>
          <h3 className="font-headline text-headline-md text-light-on-surface">
            2. Cover Photo &amp; Photo Gallery (Up to 8 Photos)
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Upload photos directly from your computer/phone (auto-optimized to HD WebP) or paste an image URL.
          </p>
        </div>

        {/* Hero Photo */}
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-md">Main Hero Cover Photo</span>
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-xs hover:opacity-95">
                Upload Cover Photo
                <input type="file" accept="image/*" onChange={handleHeroUpload} className="hidden" />
              </label>
              {heroImage && (
                <button
                  type="button"
                  onClick={() => setHeroImage("")}
                  className="rounded border border-light-error/40 text-light-error px-3 py-1.5 font-label text-xs"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <input
              placeholder="Or paste cover photo URL (https://...)"
              value={heroUrlInput}
              onChange={(e) => setHeroUrlInput(e.target.value)}
              className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (heroUrlInput.trim()) {
                  setHeroImage(heroUrlInput.trim());
                  setHeroUrlInput("");
                }
              }}
              className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-xs"
            >
              Use URL
            </button>
          </div>
          {heroImage && (
            <img
              src={heroImage}
              alt="Hotel hero preview"
              className="w-full h-48 object-cover rounded-lg border border-light-outline-variant"
            />
          )}
        </div>

        {/* Gallery Uploader */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
            <input
              placeholder="Photo caption (e.g. Infinity Pool at Sunset)"
              value={galleryCaption}
              onChange={(e) => setGalleryCaption(e.target.value)}
              className="md:col-span-4 rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
            />
            <label className="md:col-span-3 cursor-pointer text-center rounded bg-light-primary text-light-on-primary px-3 py-2 font-label text-label-sm hover:opacity-95">
              + Upload Photo ({gallery.length}/8)
              <input type="file" accept="image/*" onChange={handleGalleryUpload} className="hidden" />
            </label>
            <input
              placeholder="Or paste photo URL..."
              value={galleryUrlInput}
              onChange={(e) => setGalleryUrlInput(e.target.value)}
              className="md:col-span-3 rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
            />
            <button
              type="button"
              onClick={handleAddGalleryUrl}
              className="md:col-span-2 rounded border border-light-outline-variant px-3 py-2 font-label text-label-sm"
            >
              Add URL
            </button>
          </div>

          {gallery.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {gallery.map((ph) => (
                <div key={ph.id} className="rounded-lg border border-light-outline-variant overflow-hidden bg-light-surface-container-low">
                  <img src={ph.url} alt={ph.caption} className="w-full h-28 object-cover" />
                  <div className="p-2 flex items-center justify-between gap-1 text-xs">
                    <span className="truncate text-light-on-surface-variant">{ph.caption}</span>
                    <button
                      type="button"
                      onClick={() => setGallery((prev) => prev.filter((x) => x.id !== ph.id))}
                      className="text-light-error font-semibold shrink-0"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Per-Room-Type Photos */}
        {roomTypes.length > 0 && (
          <div className="pt-3 border-t border-light-outline-variant space-y-3">
            <h4 className="font-label text-label-md text-light-on-surface">
              Room Category Photos (Displayed in Live Booking Engine)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {roomTypes.map((rt) => (
                <div
                  key={rt.id}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm truncate">{rt.name}</span>
                    <label className="cursor-pointer rounded border border-light-primary text-light-primary px-2.5 py-1 text-[11px] font-label">
                      {roomTypeImages[rt.id] ? "Change Photo" : "Upload Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleRoomPhotoUpload(rt.id, e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {roomTypeImages[rt.id] ? (
                    <img
                      src={resolveMediaUrl(roomTypeImages[rt.id])}
                      alt={rt.name}
                      className="w-full h-24 object-cover rounded border border-light-outline-variant"
                    />
                  ) : (
                    <div className="h-24 rounded border border-dashed border-light-outline-variant flex items-center justify-center text-xs text-light-on-surface-variant">
                      No room photo yet
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Featured Guest Reviews */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
        <div>
          <h3 className="font-headline text-headline-md text-light-on-surface">
            3. Featured Guest Reviews ({reviews.length})
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Showcase your best Google, Booking.com, TripAdvisor, or direct guest reviews right on your booking page to boost direct conversions.
          </p>
        </div>

        <form
          onSubmit={handleAddReview}
          className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <input
            required
            placeholder="Guest Name (e.g. Sarah & Tom)"
            value={revName}
            onChange={(e) => setRevName(e.target.value)}
            className="sm:col-span-4 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
          />
          <input
            placeholder="Country (e.g. UK, Germany, Sri Lanka)"
            value={revCountry}
            onChange={(e) => setRevCountry(e.target.value)}
            className="sm:col-span-3 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
          />
          <select
            value={revRating}
            onChange={(e) => setRevRating(Number(e.target.value))}
            className="sm:col-span-2 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-2 text-body-sm"
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {"★".repeat(n)} ({n}.0)
              </option>
            ))}
          </select>
          <select
            value={revSource}
            onChange={(e) => setRevSource(e.target.value)}
            className="sm:col-span-3 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-2 text-body-sm"
          >
            <option value="Google">Google Reviews</option>
            <option value="Booking.com">Booking.com</option>
            <option value="TripAdvisor">TripAdvisor</option>
            <option value="Direct Stay">Verified Direct Stay</option>
          </select>
          <textarea
            required
            rows={2}
            placeholder="Paste guest review quote..."
            value={revQuote}
            onChange={(e) => setRevQuote(e.target.value)}
            className="sm:col-span-9 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
          />
          <button
            type="submit"
            className="sm:col-span-3 rounded bg-light-primary text-light-on-primary py-2 px-4 font-label text-label-sm self-end"
          >
            + Add Review
          </button>
        </form>

        {reviews.length === 0 ? (
          <p className="text-body-sm text-light-on-surface-variant">
            No reviews added yet. Add 2–3 real guest reviews above, then click <strong>Save &amp; Publish Website</strong>.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-amber-500 text-sm">{"★".repeat(rev.rating)}</div>
                  <button
                    type="button"
                    onClick={() => setReviews((prev) => prev.filter((x) => x.id !== rev.id))}
                    className="text-xs text-light-error hover:underline"
                  >
                    Remove
                  </button>
                </div>
                <p className="text-body-sm text-light-on-surface">&ldquo;{rev.quote}&rdquo;</p>
                <p className="text-xs text-light-on-surface-variant">
                  <strong>{rev.guestName}</strong>
                  {rev.country ? ` · ${rev.country}` : ""} · {rev.source}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={handlePublish}
            className="rounded bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-md hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Publishing..." : "Save & Publish Hotel Website"}
          </button>
        </div>
      </section>
    </div>
  );
}
