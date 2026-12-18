"use client";

import React, { useState } from "react";
import { apiFetch } from "@/lib/api";
import { compressImageToDataUrl } from "@/lib/imageCompress";
import { type PhotoItem, resolveMediaUrl } from "@/lib/accommodationTypes";

interface MultiPhotoManagerProps {
  photos: PhotoItem[];
  roomTypeId?: string;
  roomId?: string;
  propertyId?: string;
  canManage: boolean;
  onChanged: () => Promise<void> | void;
}

export function MultiPhotoManager({
  photos,
  roomTypeId,
  roomId,
  propertyId,
  canManage,
  onChanged,
}: MultiPhotoManagerProps) {
  const [caption, setCaption] = useState("");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error(`Unsupported file type (${file.type || file.name}). Use JPEG, PNG, or WebP.`);
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`${file.name} exceeds 5 MB limit.`);
        }
        const dataUri = await compressImageToDataUrl(file, 1200, 0.8);
        await apiFetch("/accommodations/photos", {
          method: "POST",
          propertyId,
          body: JSON.stringify({
            propertyId,
            roomTypeId,
            roomId,
            dataUri,
            caption: caption.trim() || file.name.replace(/\.[^.]+$/, ""),
            isPrimary: photos.length === 0,
          }),
        });
      }
      setCaption("");
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed uploading photo(s)");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleAddExternalUrl = async () => {
    if (!imageUrlInput.trim()) return;
    setError(null);
    setBusy(true);
    try {
      await apiFetch("/accommodations/photos", {
        method: "POST",
        propertyId,
        body: JSON.stringify({
          propertyId,
          roomTypeId,
          roomId,
          imageUrl: imageUrlInput.trim(),
          caption: caption.trim(),
          isPrimary: photos.length === 0,
        }),
      });
      setImageUrlInput("");
      setCaption("");
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed adding photo URL");
    } finally {
      setBusy(false);
    }
  };

  const handleSetPrimary = async (photo: PhotoItem) => {
    setError(null);
    setBusy(true);
    try {
      await apiFetch(`/accommodations/photos/${photo.id}`, {
        method: "PATCH",
        propertyId,
        body: JSON.stringify({ isPrimary: true }),
      });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed setting cover photo");
    } finally {
      setBusy(false);
    }
  };

  const handleCaptionBlur = async (photo: PhotoItem, nextCaption: string) => {
    if (nextCaption.trim() === (photo.caption || "").trim()) return;
    try {
      await apiFetch(`/accommodations/photos/${photo.id}`, {
        method: "PATCH",
        propertyId,
        body: JSON.stringify({ caption: nextCaption.trim() }),
      });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed updating caption");
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    const ordered = [...photos];
    const [item] = ordered.splice(index, 1);
    ordered.splice(target, 0, item);
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/accommodations/photos/reorder", {
        method: "PUT",
        propertyId,
        body: JSON.stringify({
          propertyId,
          photoIds: ordered.map((p) => p.id),
        }),
      });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed reordering photos");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (photo: PhotoItem) => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/accommodations/photos/${photo.id}`, {
        method: "DELETE",
        propertyId,
      });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed deleting photo");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/50 px-3 py-2 text-xs text-light-on-error-container">
          {error}
        </div>
      )}

      {canManage && (roomTypeId || roomId) && (
        <div className="rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-low p-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional caption (e.g., Ocean terrace, Bunk wing)"
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-xs"
            />
            <div className="flex gap-1.5">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Or paste HTTPS image URL..."
                className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={busy || !imageUrlInput.trim()}
                onClick={handleAddExternalUrl}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-xs font-label hover:bg-light-surface-container-high disabled:opacity-50"
              >
                Add URL
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-xs hover:opacity-95">
              <span>{busy ? "Uploading..." : "+ Upload Photos (JPEG/PNG/WebP)"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={busy}
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <span className="text-[11px] text-light-on-surface-variant">
              Max 5 MB per photo · Automatic WebP compression · {photos.length}/20 uploaded
            </span>
          </div>
        </div>
      )}

      {photos.length === 0 ? (
        <div className="rounded border border-light-outline-variant bg-light-surface-container-low p-4 text-center text-xs text-light-on-surface-variant">
          No unit-specific photos uploaded yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className={`rounded-lg border overflow-hidden bg-light-surface-container-lowest ${
                photo.isPrimary ? "border-light-primary ring-1 ring-light-primary" : "border-light-outline-variant"
              }`}
            >
              <div className="relative h-32 bg-light-surface-container-low">
                <img
                  src={resolveMediaUrl(photo.url)}
                  alt={photo.caption || "Accommodation photo"}
                  className="w-full h-full object-cover"
                />
                {photo.isPrimary && (
                  <span className="absolute top-1.5 left-1.5 rounded bg-light-primary text-light-on-primary px-2 py-0.5 text-[10px] font-bold">
                    Cover Photo
                  </span>
                )}
                {photo.inherited && (
                  <span className="absolute top-1.5 right-1.5 rounded bg-black/60 text-white px-2 py-0.5 text-[10px]">
                    Inherited
                  </span>
                )}
              </div>
              <div className="p-2.5 space-y-2">
                {canManage && !photo.inherited ? (
                  <input
                    type="text"
                    defaultValue={photo.caption}
                    onBlur={(e) => handleCaptionBlur(photo, e.target.value)}
                    placeholder="Caption..."
                    className="w-full rounded border border-light-outline-variant px-2 py-1 text-xs"
                  />
                ) : (
                  <p className="text-xs text-light-on-surface-variant truncate">
                    {photo.caption || "Accommodation image"}
                  </p>
                )}
                {canManage && !photo.inherited && (
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        onClick={() => handleMove(idx, -1)}
                        className="rounded border border-light-outline-variant px-1.5 py-0.5 disabled:opacity-40"
                        title="Move left"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === photos.length - 1}
                        onClick={() => handleMove(idx, 1)}
                        className="rounded border border-light-outline-variant px-1.5 py-0.5 disabled:opacity-40"
                        title="Move right"
                      >
                        →
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {!photo.isPrimary && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSetPrimary(photo)}
                          className="text-light-primary font-label hover:underline"
                        >
                          Set Cover
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(photo)}
                        className="text-light-error font-label hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
