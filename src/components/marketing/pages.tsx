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
          Live Sync · Multi-Property Hotel Operations
        </div>
        <h1>
          Calm, reliable operations
          <br />
          for <span>modern hotels.</span>
        </h1>
        <p className="hero-description">
          Unify reservations, front desk, room readiness, guest folios, housekeeping,
          <br className="hidden sm:block" /> and multi-property analytics in one consistent
          platform.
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
