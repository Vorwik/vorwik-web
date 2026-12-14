"use client";

import { ReplicaHomePage } from "@/components/marketing/ReplicaHomePage";
import { Site, useDemo, PageIntro } from "@/components/marketing/site";
import {
  ArchitectureSection,
  ModulesSection,
  PricingSection,
  ProductTransparencySection,
  SecuritySection,
  TrustBar,
  WorkflowSection,
} from "@/components/marketing/sections";
import { SecurityDetailCards } from "@/components/marketing/TrustPagesClient";

export function HomePageClient() {
  return <ReplicaHomePage />;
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
      <ProductTransparencySection />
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
          label="TRUST & SECURITY"
          title="Honest security architecture and operational practices."
          text="Verified technical safeguards, real multi-tenant isolation, transparent third-party infrastructure, and clear disclosures on what is live vs under internal development."
        />
        <SecuritySection />
        <section className="container-shell pb-12">
          <div className="mx-auto max-w-4xl rounded-2xl border border-[#cfe2d8] bg-white p-6 sm:p-10 shadow-sm">
            <SecurityDetailCards />
          </div>
        </section>
        <TrustBar />
      </main>
    </Site>
  );
}
