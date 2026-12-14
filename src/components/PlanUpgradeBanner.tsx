"use client";

import React, { useEffect, useState } from "react";
import { buildSalesWhatsappUrl, fetchSalesConfig, type SalesWhatsappConfig } from "@/lib/salesWhatsapp";

export type PlanTier = "pro" | "enterprise";

export interface UpgradeBannerEventDetail {
  featureLabel: string;
  tier?: PlanTier;
  description?: string;
  bullets?: string[];
}

const UPGRADE_EVENT_NAME = "vorwik:open-upgrade-banner";

export function dispatchUpgradeBanner(detail: UpgradeBannerEventDetail) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<UpgradeBannerEventDetail>(UPGRADE_EVENT_NAME, { detail }));
  }
}

export function onUpgradeBannerEvent(
  handler: (detail: UpgradeBannerEventDetail) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (ev: Event) => {
    const custom = ev as CustomEvent<UpgradeBannerEventDetail>;
    if (custom.detail) handler(custom.detail);
  };
  window.addEventListener(UPGRADE_EVENT_NAME, listener);
  return () => window.removeEventListener(UPGRADE_EVENT_NAME, listener);
}

export function PlanTierBadge({
  tier,
  className = "",
}: {
  tier: PlanTier;
  className?: string;
}) {
  if (tier === "enterprise") {
    return (
      <span
        className={`inline-flex items-center rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/40 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 ${className}`.trim()}
      >
        ENTERPRISE
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-full bg-[#DCFCE7] text-[#066839] border border-[#16A34A]/30 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 ${className}`.trim()}
    >
      PRO
    </span>
  );
}

const DEFAULT_PRO_BULLETS = [
  "0% commission direct booking engine & boutique hotel website",
  "AI passport/ID check-in, Guest Pulse & Reputation AI (EN/SI/TA)",
  "AI menu scanner, buffet voting, Kitchen AI & live hotel P&L",
  "Night audit, split folios, linen tracker & local partner concierge",
];

const DEFAULT_ENTERPRISE_BULLETS = [
  "Multi-property portfolio analytics & unified cross-hotel switching",
  "Custom room, property & team capacity caps tailored to your group",
  "Dedicated guided onboarding & on-property staff training",
  "Cross-property guest VIP recognition across all locations",
];

export function EmeraldUpgradeAdBanner({
  tier = "pro",
  featureName,
  propertyName,
  currentPlan = "Starter",
  description,
  bullets,
  onRequestUpgrade,
  compact = false,
}: {
  tier?: PlanTier;
  featureName: string;
  propertyName?: string;
  currentPlan?: string;
  description?: string;
  bullets?: string[];
  onRequestUpgrade?: () => void;
  compact?: boolean;
}) {
  const [salesCfg, setSalesCfg] = useState<SalesWhatsappConfig>({
    whatsappNumber: "+94743679332",
    defaultPrompt:
      "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
  });

  useEffect(() => {
    void fetchSalesConfig().then(setSalesCfg);
  }, []);

  const isEnt = tier === "enterprise";
  const packageLabel = isEnt ? "Collection" : "Pro";
  const displayBullets =
    bullets && bullets.length > 0
      ? bullets
      : isEnt
      ? DEFAULT_ENTERPRISE_BULLETS
      : DEFAULT_PRO_BULLETS;

  const whatsappHref = buildSalesWhatsappUrl(salesCfg, {
    packageName: packageLabel,
    hotelName: propertyName || "my hotel",
    notes: `Interested in unlocking: ${featureName}`,
  });

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0D3B2E] via-[#114837] to-[#066839] text-white shadow-lg ${
        compact ? "p-5 sm:p-6" : "p-7 sm:p-9 max-w-3xl mx-auto my-6"
      }`}
    >
      {/* Subtle emerald glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-emerald-300/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-12 h-56 w-56 rounded-full bg-amber-300/10 blur-3xl"
      />

      <div className="relative z-10 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider ${
              isEnt
                ? "bg-[#FEF3C7] text-[#92400E]"
                : "bg-[#ECFDF5] text-[#065F46]"
            }`}
          >
            {isEnt ? "VORWIK COLLECTION · ENTERPRISE" : "GET VORWIK PRO"}
          </span>
          <span className="rounded-full bg-white/10 border border-white/20 px-3 py-1 font-mono text-[11px] text-emerald-100">
            Current plan: {currentPlan}
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className={`${compact ? "text-xl" : "text-2xl sm:text-3xl"} font-semibold tracking-tight text-white`}>
            Unlock {featureName}
            {propertyName ? ` for ${propertyName}` : ""}
          </h2>
          <p className="text-sm text-emerald-100/90 max-w-2xl leading-relaxed">
            {description ||
              (isEnt
                ? "Upgrade to Collection / Enterprise to manage multiple hotels from one unified login with cross-property analytics, VIP guest memory, and custom property caps."
                : "Upgrade to VORWIK Pro to turn on AI automation, 0% commission direct bookings, multilingual guest recovery, kitchen cost intelligence, and live hotel P&L.")}
          </p>
        </div>

        <ul className={`grid grid-cols-1 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-2"} gap-2 pt-1`}>
          {displayBullets.map((b) => (
            <li key={b} className="flex items-start gap-2 text-xs sm:text-[13px] text-emerald-50">
              <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-400/25 text-emerald-200 text-[10px] font-bold">
                ✓
              </span>
              <span>{b}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-white text-[#0D3B2E] px-5 py-2.5 text-sm font-semibold shadow-sm hover:bg-emerald-50 transition-colors"
          >
            <span>Get {packageLabel} on WhatsApp</span>
            <span aria-hidden="true">→</span>
          </a>
          {onRequestUpgrade && (
            <button
              type="button"
              onClick={onRequestUpgrade}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 text-white px-4 py-2.5 text-sm font-medium hover:bg-white/20 transition-colors"
            >
              Request Activation Form
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
