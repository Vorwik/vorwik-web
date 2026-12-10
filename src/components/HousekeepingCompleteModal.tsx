"use client";

import React, { useState } from "react";
import { Modal } from "@/components/Modal";

const DEFAULT_AMENITIES = [
  "Bottled Water (500ml)",
  "Bath Amenities Kit",
  "Coffee & Tea Pods",
  "Fresh Towels Set",
  "Minibar Soda / Juice",
];

export interface AmenityUsedPayload {
  itemName: string;
  qtyUsed: number;
  chargedToFolio: boolean;
}

export function HousekeepingCompleteModal({
  open,
  taskLabel,
  onClose,
  onConfirm,
}: {
  open: boolean;
  taskLabel: string;
  onClose: () => void;
  onConfirm: (payload: { photoBase64: string | null; amenitiesUsed: AmenityUsedPayload[] }) => Promise<void>;
}) {
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setPhotoBase64(canvas.toDataURL("image/jpeg", 0.72));
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const amenitiesUsed = Object.entries(counts)
        .filter(([, q]) => q > 0)
        .map(([itemName, qtyUsed]) => ({
          itemName,
          qtyUsed,
          chargedToFolio: itemName.toLowerCase().includes("minibar"),
        }));
      await onConfirm({ photoBase64, amenitiesUsed });
      setPhotoBase64(null);
      setCounts({});
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Complete & Inspect · ${taskLabel}`}
      subtitle="Attach optional room-ready photo proof and log restocked floor amenities"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <span className="block font-label text-label-sm text-light-on-surface">
            Room-Ready Photo Proof (Optional)
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoChange}
            className="block w-full text-xs text-light-on-surface-variant file:mr-3 file:rounded file:border file:border-light-outline-variant file:bg-light-surface-container-low file:px-3 file:py-1.5 file:text-xs file:font-label"
          />
          {photoBase64 && (
            <img
              src={photoBase64}
              alt="Room proof"
              className="mt-2 h-28 w-auto rounded border border-light-outline-variant object-cover"
            />
          )}
        </div>

        <div className="space-y-2">
          <span className="block font-label text-label-sm text-light-on-surface">
            Amenity &amp; Minibar Restock Audit (Optional)
          </span>
          <div className="divide-y divide-light-outline-variant rounded border border-light-outline-variant bg-light-surface-container-low">
            {DEFAULT_AMENITIES.map((item) => {
              const q = counts[item] || 0;
              return (
                <div key={item} className="px-3 py-2 flex items-center justify-between text-xs">
                  <span>{item}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCounts((p) => ({ ...p, [item]: Math.max(0, (p[item] || 0) - 1) }))}
                      className="w-6 h-6 rounded border border-light-outline-variant bg-white font-bold"
                    >
                      -
                    </button>
                    <span className="w-5 text-center font-mono font-bold">{q}</span>
                    <button
                      type="button"
                      onClick={() => setCounts((p) => ({ ...p, [item]: (p[item] || 0) + 1 }))}
                      className="w-6 h-6 rounded border border-light-outline-variant bg-white font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-50"
          >
            {busy ? "Completing..." : "Mark Inspected & Ready"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
