"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, ShieldAlert } from "lucide-react";
import { Site, PageIntro } from "@/components/marketing/site";
import { VORWIK_LEGAL_PROFILE } from "@/lib/product-transparency";
import { buildSalesWhatsappUrl, fetchSalesConfig, type SalesWhatsappConfig } from "@/lib/salesWhatsapp";

export function DraftLegalBanner({ title = "Preliminary Draft Notice" }: { title?: string }) {
  return (
    <div className="mb-8 rounded-lg border border-amber-300 bg-amber-50/90 px-5 py-4 text-xs leading-relaxed text-amber-950">
      <div className="flex items-center gap-2 font-semibold text-amber-900">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>{title}</span>
      </div>
      <p className="mt-1.5">
        This document is a preliminary operational policy draft prepared for an early-stage independent software venture ({VORWIK_LEGAL_PROFILE.legalStatus}). It requires formal review by a qualified Sri Lankan legal professional before being treated as a final binding legal contract.
      </p>
    </div>
  );
}

export function TrustDocLayout({
  label,
  title,
  intro,
  badgeText,
  children,
}: {
  label: string;
  title: string;
  intro: string;
  badgeText?: string;
  children: React.ReactNode;
}) {
  const [salesCfg, setSalesCfg] = useState<SalesWhatsappConfig>({
    whatsappNumber: VORWIK_LEGAL_PROFILE.whatsappFallback,
    defaultPrompt:
      "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
  });
  useEffect(() => {
    void fetchSalesConfig().then(setSalesCfg);
  }, []);
  const waHref = buildSalesWhatsappUrl(salesCfg, {
    packageName: "General / Onboarding Enquiry",
  });

  return (
    <Site>
      <main>
        <PageIntro label={label} title={title} text={intro} />
        <section className="container-shell pb-16">
          <div className="mx-auto max-w-4xl">
            {badgeText && (
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#cfe2d8] bg-[#ebf5f0] px-3.5 py-1 font-mono text-[11px] font-medium text-[#065f46]">
                {badgeText}
              </div>
            )}

            <div className="rounded-2xl border border-[#cfe2d8] bg-white p-6 sm:p-10 shadow-sm space-y-8 text-[14px] leading-relaxed text-[#2d3e36]">
              {children}
            </div>

            <div className="mt-8 rounded-2xl border border-[#cfe2d8] bg-[#ebf5f0] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#141f1a]">
                  Questions before you decide?
                </h2>
                <p className="text-xs text-[#465850] mt-1">
                  Speak directly with founder {VORWIK_LEGAL_PROFILE.founderName} via our contact form or WhatsApp.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Link
                  href="/contact"
                  className="mk-btn mk-btn-marketing text-xs h-10 px-4"
                >
                  Contact Us <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mk-btn mk-btn-quiet text-xs h-10 px-4"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Sales
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </Site>
  );
}
