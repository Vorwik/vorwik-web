"use client";

import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  CircleUserRound,
  CreditCard,
  Database,
  KeyRound,
  Layers3,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { plans, workflows } from "@/lib/marketing-data";
import { PRODUCT_TRANSPARENCY_LIST } from "@/lib/product-transparency";
import { MarketingButton } from "./ui";

export const hotelImage = "/images/vorwik-hotel.jpg";

export function SectionHeading({
  label,
  title,
  description,
}: {
  label: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="section-heading">
      <div>
        <div className="section-label">{label}</div>
        <h2>{title}</h2>
      </div>
      {description && <p>{description}</p>}
    </div>
  );
}

export function TrustBar() {
  return (
    <section className="trust container-shell">
      <p className="trust-intro">
        Engineered for modern independent hospitality. Strict multi-tenant isolation, conflict-locked inventory, and dedicated founder-led onboarding.
      </p>
      <div className="trust-grid">
        {[
          ["Strict Scoping", "Multi-tenant data isolation"],
          ["Conflict Guard", "Double-booking lock enforcement"],
          ["Append-Only", "Operational audit logs"],
          ["Founder-Led", "Direct onboarding & support"],
        ].map(([value, label]) => (
          <div className="trust-stat" key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

const modules = [
  {
    icon: CalendarDays,
    title: "Reservations & Rates",
    text: "Every booking, every channel. One reliable source of truth for your availability.",
    detail:
      "Zero-overbooking inventory locks · [check-in, check-out) date precision · OTA & Direct channels",
  },
  {
    icon: BedDouble,
    title: "Front Desk Operations",
    text: "From first hello to final farewell. A seamless experience on both sides of the desk.",
    detail:
      "Arrivals & departures · Room readiness verification · Walk-in check-in · Seamless room moves",
  },
  {
    icon: Sparkles,
    title: "Rooms & Housekeeping",
    text: "The right room, ready at the right time. Keep every team beautifully in sync.",
    detail:
      "Separate occupancy & cleaning states · Inspected, Cleaning, Dirty, OOO · Automatic checkout turnover",
  },
  {
    icon: CreditCard,
    title: "Billing & Guest Folios",
    text: "Clear charges. Confident checkout. Every transaction accounted for, down to the last detail.",
    detail:
      "Append-only ledger · Room & F&B charges · Partial payments · VAT & city tax · Downloadable invoices",
  },
  {
    icon: CircleUserRound,
    title: "Guest Directory & CRM",
    text: "Remember the little things. Turn thoughtful service into lasting guest relationships.",
    detail:
      "VIP tiers · Room preferences · Stay history · Staff notes · Cross-property guest recognition",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Reports & Analytics",
    text: "A clear view of your performance. Make informed decisions, without the spreadsheets.",
    detail:
      "Real-time occupancy · ADR & RevPAR · Revenue by room type · Booking channel attribution",
  },
];

export function ModulesSection({ onDemo }: { onDemo: () => void }) {
  const [selected, setSelected] = useState(0);
  return (
    <section className="section">
      <div className="container-shell">
        <SectionHeading
          label="ONE WORKSPACE. EVERY DETAIL."
          title="Everything your hotel needs. Nothing it doesn’t."
          description="Six connected modules. One considered workspace. Less switching between systems, more time for your guests."
        />
        <div className="module-grid" role="tablist" aria-label="PMS modules">
          {modules.map(({ icon: Icon, title, text }, i) => (
            <button
              type="button"
              role="tab"
              aria-selected={selected === i}
              aria-controls="module-detail"
              id={`module-${i}`}
              className={`module-card ${selected === i ? "selected" : ""}`}
              key={title}
              onClick={() => setSelected(i)}
            >
              <span className="module-icon">
                <Icon className="h-4 w-4" />
              </span>
              <ArrowUpRight className="module-arrow h-3.5 w-3.5" />
              <h3>{title}</h3>
              <p>{text}</p>
            </button>
          ))}
        </div>
        <div
          className="module-detail"
          id="module-detail"
          role="tabpanel"
          aria-labelledby={`module-${selected}`}
        >
          <span>
            <CheckCheck className="h-4 w-4 shrink-0 text-[#575F45]" />
            {modules[selected]?.detail}
          </span>
          <MarketingButton variant="link" size="sm" onClick={onDemo}>
            See it in action
            <ArrowRight />
          </MarketingButton>
        </div>
      </div>
    </section>
  );
}

export function WorkflowSection() {
  const [step, setStep] = useState(0);
  return (
    <section className="section workflow">
      <div className="container-shell">
        <div className="workflow-heading">
          <div className="section-label">THE GUEST JOURNEY, CONNECTED</div>
          <h2>One stay. Every team in harmony.</h2>
          <p>From reservation to room turnover, the next step is already in motion.</p>
        </div>
        <div className="steps" role="tablist" aria-label="Stay workflow">
          {workflows.map((s, i) => (
            <button
              type="button"
              className={`step ${step === i ? "active" : ""}`}
              key={s.title}
              role="tab"
              aria-selected={step === i}
              aria-controls="workflow-detail"
              id={`step-${i}`}
              onClick={() => setStep(i)}
            >
              <span className="step-number">0{i + 1}</span>
              <span className="step-title">{s.title}</span>
            </button>
          ))}
        </div>
        <div
          className="workflow-detail"
          role="tabpanel"
          id="workflow-detail"
          aria-labelledby={`step-${step}`}
        >
          {workflows[step]?.text}
        </div>
      </div>
    </section>
  );
}

export function ArchitectureSection({ onDemo }: { onDemo: () => void }) {
  return (
    <section className="section">
      <div className="container-shell architecture-grid">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="hotel-image"
          src={hotelImage}
          alt="A considered Swiss boutique hotel reception with olive panels and a limestone desk"
          loading="lazy"
        />
        <div className="architecture-copy">
          <div className="section-label">DESIGNED FOR YOUR COLLECTION</div>
          <h2>
            One property or many.
            <br />
            Always a personal touch.
          </h2>
          <p>
            Your hotels have their own character. Your operations shouldn’t have to live in separate
            worlds. VORWIK brings every property into one calm, consistent workspace.
          </p>
          <ul className="architecture-list">
            <li>
              <Layers3 />
              One workspace, multiple properties
            </li>
            <li>
              <Users />
              Shared guest recognition, local hospitality
            </li>
            <li>
              <ChartNoAxesCombined />
              Portfolio-wide visibility, property-level precision
            </li>
          </ul>
          <MarketingButton variant="quiet" onClick={onDemo}>
            Explore multi-property
            <ArrowUpRight />
          </MarketingButton>
        </div>
      </div>
    </section>
  );
}

export function SecuritySection() {
  return (
    <section className="section security-band">
      <div className="container-shell">
        <SectionHeading
          label="TRUST IS PART OF THE FOUNDATION"
          title="Your guests’ trust. Our responsibility."
          description="Thoughtful safeguards at every layer, so your team can focus on hospitality with confidence."
        />
        <div className="security-grid">
          {[
            {
              icon: KeyRound,
              title: "The right access, every time",
              text: "Role-based permissions keep every team focused on exactly what they need.",
            },
            {
              icon: Database,
              title: "Isolated by design",
              text: "Strict multi-tenant isolation keeps each property’s data securely separated.",
            },
            {
              icon: ShieldCheck,
              title: "A traceable history",
              text: "Append-only audit trails preserve a clear record of operational and financial actions.",
            },
            {
              icon: LockKeyhole,
              title: "Less sensitive data. Less risk.",
              text: "Zero raw card storage. Payment details stay with your trusted payment provider.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <div className="security-item" key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <div className="roles">
          {[
            "Owner",
            "Administrator",
            "Executive Staff",
            "Manager",
            "Receptionist",
            "Housekeeping",
            "Kitchen / Chef",
          ].map((role) => (
            <span className="role" key={role}>
              {role}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProductTransparencySection() {
  return (
    <section id="transparency" className="section">
      <div className="container-shell">
        <SectionHeading
          label="PRODUCT TRANSPARENCY"
          title="Exact capability status — verified against our codebase."
          description="We distinguish what is live in production today, what operates with documented limits (such as Booking.com iCal vs XML APIs), and what remains planned."
        />
        <div className="rounded-2xl border border-[#cfe2d8] bg-white overflow-x-auto shadow-sm">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-[#ebf5f0] text-[#141f1a]">
              <tr>
                <th className="p-3.5 font-semibold">Area</th>
                <th className="p-3.5 font-semibold">Capability</th>
                <th className="p-3.5 font-semibold">Status</th>
                <th className="p-3.5 font-semibold">Operational Scope &amp; Honest Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3f0ea]">
              {PRODUCT_TRANSPARENCY_LIST.map((row) => (
                <tr key={row.capability} className="align-top">
                  <td className="p-3.5 font-medium text-[#141f1a] whitespace-nowrap">{row.area}</td>
                  <td className="p-3.5 font-semibold text-[#141f1a]">{row.capability}</td>
                  <td className="p-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        row.status === "Available Now"
                          ? "bg-[#ddf5ea] text-[#065f46]"
                          : row.status === "Limited Availability"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-[#465850] leading-relaxed">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function PricingSection({ onDemo }: { onDemo: (plan?: string) => void }) {
  const [annual, setAnnual] = useState(false);
  return (
    <section className="section">
      <div className="container-shell">
        <div className="pricing-header">
          <div className="section-label">ROOM TO GROW</div>
          <h2>The right fit for your hospitality.</h2>
          <p>Considered plans for independent hotels and ambitious collections.</p>
          <div className="billing-toggle" role="group" aria-label="Billing frequency">
            <MarketingButton
              variant="ghost"
              className={!annual ? "active" : ""}
              aria-pressed={!annual}
              onClick={() => setAnnual(false)}
            >
              Monthly
            </MarketingButton>
            <MarketingButton
              variant="ghost"
              className={annual ? "active" : ""}
              aria-pressed={annual}
              onClick={() => setAnnual(true)}
            >
              Annual
            </MarketingButton>
          </div>
        </div>
        <div className="plan-grid">
          {plans.map((plan, i) => (
            <div className={`plan-card ${i === 1 ? "featured" : ""}`} key={plan.name}>
              {i === 1 && <span className="plan-badge">MOST POPULAR</span>}
              <h3 className="plan-name">{plan.name}</h3>
              <p className="plan-desc">{plan.description}</p>
              <div className="plan-price">Let’s talk.</div>
              <p className="plan-billing">
                {annual ? "Annual" : "Monthly"} pricing, tailored to your property.
              </p>
              <MarketingButton
                variant={i === 1 ? "marketing" : "quiet"}
                onClick={() => onDemo(`${plan.name} · ${annual ? "Annual" : "Monthly"}`)}
              >
                Contact for pricing
                <ArrowRight />
              </MarketingButton>
              <ul className="plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="pricing-note">
          No one-size-fits-all pricing. Just the right setup for your hotel.
        </p>
      </div>
    </section>
  );
}
