"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { Site, PageIntro } from "@/components/marketing/site";
import { VORWIK_LEGAL_PROFILE } from "@/lib/product-transparency";
import { buildSalesWhatsappUrl, fetchSalesConfig, type SalesWhatsappConfig } from "@/lib/salesWhatsapp";

export function DraftLegalBanner({ title = "Document Notice" }: { title?: string }) {
  return (
    <div className="mb-6 rounded-lg border border-[#cfe2d8] bg-[#f4faf7] px-4 py-3 text-xs leading-relaxed text-[#465850]">
      <strong className="text-[#141f1a]">{title}:</strong> Published for {VORWIK_LEGAL_PROFILE.productName} ({VORWIK_LEGAL_PROFILE.legalStatus}). Intended for informational review with customers and scheduled for formal legal review in Sri Lanka prior to binding commercial execution.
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
