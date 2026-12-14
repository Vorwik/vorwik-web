"use client";

import React, { useState } from "react";
import { useBackend } from "@/components/BackendProvider";
import { dispatchUpgradeBanner, PlanTierBadge } from "@/components/PlanUpgradeBanner";
import { apiFetch, isPlanUpgradeError } from "@/lib/api";

export interface PassportOcrResult {
  provider: string;
  model: string;
  fullName: string;
  idType: "Passport" | "National ID" | "Driving License";
  idNumber: string;
  nationality: string;
  dateOfBirth: string;
  expiryDate: string;
  address: string;
  confidence: number;
  needsVerify: boolean;
  warning?: string;
}

export function PassportOcrButton({
  onExtracted,
}: {
  onExtracted: (result: PassportOcrResult) => void;
}) {
  const { hasFeature, isSuperadmin } = useBackend();
  const ocrEnabled = isSuperadmin || hasFeature("ai_passport_ocr");
  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [isWarning, setIsWarning] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setStatusMsg("");
    setIsWarning(false);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read image."));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<PassportOcrResult>("/guests/ocr-id", {
        method: "POST",
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type || "image/jpeg",
        }),
      });
      onExtracted(res);
      if (res.warning) {
        setStatusMsg(res.warning);
        setIsWarning(true);
      } else {
        setStatusMsg(
          `AI filled ID details (${Math.round((res.confidence || 0.9) * 100)}% confidence) — verify before saving. Photo not stored.`
        );
        setIsWarning(Boolean(res.needsVerify));
      }
    } catch (err) {
      if (isPlanUpgradeError(err)) return;
      setStatusMsg(err instanceof Error ? err.message : "OCR scan failed.");
      setIsWarning(true);
    } finally {
      setScanning(false);
      e.target.value = "";
    }
  }

  if (!ocrEnabled) {
    return (
      <button
        type="button"
        onClick={() =>
          dispatchUpgradeBanner({
            featureLabel: "AI Passport & National ID OCR Check-In",
            tier: "pro",
            description:
              "Snap or upload any passport or national ID card to auto-fill guest registration details in seconds without storing sensitive ID images.",
          })
        }
        className="w-full rounded-xl border border-dashed border-[#0D3B2E]/35 bg-[#ECFDF5]/60 hover:bg-[#ECFDF5] px-4 py-2.5 flex items-center justify-between gap-3 transition text-left"
      >
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[20px] text-[#0D3B2E]">badge</span>
          <div>
            <div className="text-xs font-bold text-[#0D3B2E] flex items-center gap-2">
              <span>✨ Scan Passport or National ID (AI Auto-Fill)</span>
              <PlanTierBadge tier="pro" />
            </div>
            <div className="text-[11px] text-[#065F46]/80">
              Available on VORWIK Pro — click to preview Pro features.
            </div>
          </div>
        </div>
        <span className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1 text-xs font-semibold shrink-0">
          Get Pro →
        </span>
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <label className="w-full rounded-xl border border-dashed border-[#0D3B2E]/40 bg-[#ECFDF5]/60 hover:bg-[#ECFDF5] px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[20px] text-[#0D3B2E]">badge</span>
          <div className="text-left">
            <div className="text-xs font-bold text-[#0D3B2E]">
              {scanning ? "Reading Passport / NIC with AI..." : "✨ Scan Passport or National ID (AI Auto-Fill)"}
            </div>
            <div className="text-[11px] text-[#065F46]/80">
              Privacy-first: extracts fields in memory and never stores raw ID photos.
            </div>
          </div>
        </div>
        <span className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1 text-xs font-semibold shrink-0">
          {scanning ? "Scanning..." : "Upload / Snap"}
        </span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={scanning}
          onChange={handleFile}
          className="sr-only"
        />
      </label>
      {statusMsg && (
        <div
          className={`rounded-lg px-3 py-2 text-xs ${
            isWarning
              ? "bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]"
              : "bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]"
          }`}
        >
          {statusMsg}
        </div>
      )}
    </div>
  );
}
