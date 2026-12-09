"use client";

import { ArrowRight, Check } from "lucide-react";
import { MarketingButton } from "@/components/marketing/ui";
import { Dashboard } from "@/components/marketing/dashboard";
import { Site, useDemo, WorkspaceDemo, PageIntro } from "@/components/marketing/site";
import {
  ArchitectureSection,
  ModulesSection,
  PricingSection,
  SecuritySection,
  TrustBar,
  WorkflowSection,
} from "@/components/marketing/sections";

function HomeContent() {
  const demo = useDemo();
  return (
    <main>
      <section className="hero container-shell">
        <div className="eyebrow">
          <span className="status-dot" />
          VORWIK PMS · Cloud Hotel Management &amp; 0% Direct Booking
        </div>
        <h1>
          Calm, reliable operations
          <br />
          for <span>modern hotels.</span>
        </h1>
        <p className="hero-description">
          VORWIK is the all-in-one cloud Hotel PMS uniting reservations, 0% commission direct
          booking websites, front desk, housekeeping, guest folios, staff payroll, and live P&amp;L.
        </p>
        <div className="hero-actions">
          <MarketingButton variant="marketing" onClick={() => demo()}>
            Book a Demo
            <ArrowRight />
          </MarketingButton>
          <WorkspaceDemo />
        </div>
        <p className="hero-note">
          <Check className="w-3 h-3" style={{ color: "var(--primary)" }} />
          Built for boutique hotels. Ready for your next chapter.
        </p>
        <div className="mt-5 flex justify-center">
          <a
            href="https://www.producthunt.com/products/vorwik-pms?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-vorwik-pms"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              alt="VORWIK PMS - Hospitality, Reimagined | Product Hunt"
              width={250}
              height={54}
              src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1350236&theme=dark&t=1796742006875"
            />
          </a>
        </div>
        <div className="preview-wrap">
          <div className="preview-caption">
            <span className="mono">A LITTLE CLARITY FOR YOUR EVERYDAY.</span>
            <span className="flex items-center gap-1.5">
              <span className="status-dot" />
              Your entire hotel, in one view
            </span>
          </div>
          <Dashboard />
        </div>
      </section>
      <TrustBar />
      <ModulesSection onDemo={() => demo()} />
      <WorkflowSection />
      <ArchitectureSection onDemo={() => demo()} />
      <SecuritySection />
      <PricingSection onDemo={demo} />
      <section className="container-shell py-14 flex flex-col items-center gap-4">
        <p className="text-xs font-mono uppercase tracking-wider text-[#5A605C]">
          Live Launch · Support Us on Product Hunt
        </p>
        <div
          style={{
            fontFamily:
              '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
            border: "1px solid rgb(224, 224, 224)",
            borderRadius: "12px",
            padding: "20px",
            width: "100%",
            maxWidth: "500px",
            background: "rgb(255, 255, 255)",
            boxShadow: "rgba(0, 0, 0, 0.05) 0px 2px 8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
            <img
              alt="VORWIK PMS"
              src="https://ph-files.imgix.net/b18a2ab7-6fa3-4853-bd83-2fe4bcf6bced.jpeg?auto=compress,format&codec=mozjpeg&cs=strip&fit=crop&h=80&w=80"
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "8px",
                objectFit: "cover",
                flexShrink: 0,
              }}
            />
            <div style={{ flex: "1 1 0%", minWidth: 0 }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: "18px",
                  fontWeight: 600,
                  color: "rgb(26, 26, 26)",
                  lineHeight: 1.3,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                VORWIK PMS
              </h3>
              <p
                style={{
                  margin: "4px 0px 0px",
                  fontSize: "14px",
                  color: "rgb(102, 102, 102)",
                  lineHeight: 1.4,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                }}
              >
                Hospitality, Reimagined
              </p>
            </div>
          </div>
          <a
            href="https://www.producthunt.com/products/vorwik-pms?embed=true&utm_source=embed&utm_medium=post_embed"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              marginTop: "12px",
              padding: "8px 16px",
              background: "rgb(255, 97, 84)",
              color: "rgb(255, 255, 255)",
              textDecoration: "none",
              borderRadius: "9999px",
              fontSize: "16px",
              fontWeight: 600,
              lineHeight: 1.5,
            }}
          >
            Check it out on Product Hunt →
          </a>
        </div>
      </section>
    </main>
  );
}

export function HomePageClient() {
  return (
    <Site>
      <HomeContent />
    </Site>
  );
}

function FeaturesContent() {
  const demo = useDemo();
  return (
    <main>
      <PageIntro
        label="VORWIK FEATURES"
        title="Hospitality, without the friction."
        text="One connected workspace keeps the front desk, billing, and housekeeping moving together."
      />
      <ModulesSection onDemo={() => demo()} />
      <WorkflowSection />
    </main>
  );
}

export function FeaturesPageClient() {
  return (
    <Site>
      <FeaturesContent />
    </Site>
  );
}

function ModulesContent() {
  const demo = useDemo();
  return (
    <main>
      <PageIntro
        label="VORWIK MODULES"
        title="Every detail. Thoughtfully connected."
        text="Explore the six building blocks of a calmer day at your hotel."
      />
      <ModulesSection onDemo={() => demo()} />
    </main>
  );
}

export function ModulesPageClient() {
  return (
    <Site>
      <ModulesContent />
    </Site>
  );
}

function ArchitectureContent() {
  const demo = useDemo();
  return (
    <main>
      <PageIntro
        label="VORWIK ARCHITECTURE"
        title="A strong foundation for your collection."
        text="Local character, shared clarity. Bring your hotels together without losing what makes each one special."
      />
      <ArchitectureSection onDemo={() => demo()} />
      <TrustBar />
    </main>
  );
}

export function ArchitecturePageClient() {
  return (
    <Site>
      <ArchitectureContent />
    </Site>
  );
}

function PricingContent() {
  const demo = useDemo();
  return (
    <main>
      <PageIntro
        label="VORWIK PRICING"
        title="Priced around your property."
        text="Tell us about your hotel. We’ll help you find the right plan, with a clear monthly or annual quote."
      />
      <PricingSection onDemo={demo} />
    </main>
  );
}

export function PricingPageClient() {
  return (
    <Site>
      <PricingContent />
    </Site>
  );
}

export function SecurityPageClient() {
  return (
    <Site>
      <main>
        <PageIntro
          label="VORWIK SECURITY"
          title="Trust, in every layer."
          text="From a guest’s first reservation to their final invoice, responsible access and clear accountability are part of the foundation."
        />
        <SecuritySection />
        <TrustBar />
      </main>
    </Site>
  );
}
