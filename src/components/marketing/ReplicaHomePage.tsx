"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  ChevronRight,
  CircleCheck,
  ConciergeBell,
  CreditCard,
  Expand,
  Fingerprint,
  Globe2,
  HeartPulse,
  LayoutDashboard,
  Leaf,
  LockKeyhole,
  Menu,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import "@/components/marketing/replica-home.css";
import { VorwikLogo } from "@/components/VorwikLogo";
import {
  buildSalesWhatsappUrl,
  fetchSalesConfig,
  type SalesWhatsappConfig,
} from "@/lib/salesWhatsapp";

const INITIAL_SALES_CONFIG: SalesWhatsappConfig = {
  whatsappNumber: "+94743679332",
  defaultPrompt:
    "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
};
import {
  calculateSavings,
  faqs,
  heroBrowserTabs,
  type LandingModule,
  modules,
  roles,
} from "@/lib/replica-landing-data";

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" aria-label="VORWIK home" className={`brand ${light ? "brand-light" : ""}`}>
      <VorwikLogo size={32} />
      <span>
        VORWIK<span className="brand-pms">PMS</span>
      </span>
    </Link>
  );
}

function HeroTabIcon({ name }: { name: (typeof heroBrowserTabs)[number]["iconName"] }) {
  if (name === "overview") return <LayoutDashboard size={13} />;
  if (name === "calendar") return <CalendarDays size={13} />;
  if (name === "desk") return <ConciergeBell size={13} />;
  if (name === "rooms") return <BedDouble size={13} />;
  return <ChartNoAxesCombined size={13} />;
}

interface LightboxState {
  src: string;
  alt: string;
  url: string;
}

function HeroShowcase({ onZoom }: { onZoom: (item: LightboxState) => void }) {
  const [activeTab, setActiveTab] = useState(0);
  const current = heroBrowserTabs[activeTab] ?? heroBrowserTabs[0]!;

  return (
    <div id="demo" className="hero-product">
      <div className="product-floating-tag">
        <span className="tag-icon">
          <Globe2 size={18} />
        </span>
        <div>
          <strong>Your bookings. Your revenue.</strong>
          <span>0% commission. Always.</span>
        </div>
        <CircleCheck size={20} />
      </div>

      <div className="dashboard-browser">
        <div className="browser-bar">
          <div className="browser-dots">
            <i />
            <i />
            <i />
          </div>
          <div className="address">
            <LockKeyhole size={11} /> {current.url}
          </div>
          <span className="browser-demo">LIVE VORWIK SCREENS</span>
        </div>

        <div className="hero-screen-tabs" role="tablist" aria-label="VORWIK live screen views">
          {heroBrowserTabs.map((tab, idx) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={idx === activeTab}
              className={idx === activeTab ? "active" : ""}
              onClick={() => setActiveTab(idx)}
            >
              <HeroTabIcon name={tab.iconName} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div
          className="screen-stage"
          onClick={() => onZoom({ src: current.src, alt: current.alt, url: current.url })}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onZoom({ src: current.src, alt: current.alt, url: current.url });
            }
          }}
          aria-label={`Inspect ${current.label} screen`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.src} alt={current.alt} className="desktop-screen-img" />
          <span className="screen-zoom-chip">
            <Expand size={12} /> Click to inspect full screen
          </span>
        </div>
      </div>

      {/* Overlapping Mobile Guest Pulse Screen */}
      <div
        className="phone"
        role="button"
        tabIndex={0}
        onClick={() =>
          onZoom({
            src: "/images/screens/pulse-mobile.png",
            alt: "VORWIK In-Stay Guest Pulse Check in English, Sinhala, and Tamil",
            url: "www.vorwik.com / pulse / your-hotel",
          })
        }
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onZoom({
              src: "/images/screens/pulse-mobile.png",
              alt: "VORWIK In-Stay Guest Pulse Check in English, Sinhala, and Tamil",
              url: "www.vorwik.com / pulse / your-hotel",
            });
          }
        }}
        aria-label="Inspect mobile guest pulse screen"
      >
        <div className="phone-top">
          <span>9:41</span>
          <span>5G</span>
        </div>
        <div className="phone-island" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/screens/pulse-mobile.png"
          alt="VORWIK In-Stay Guest Pulse Check on mobile in English, Sinhala, and Tamil"
          className="phone-screen-img"
        />
        <div className="phone-home" />
      </div>

      <div className="product-caption">
        <span className="live-dot" /> Actual VORWIK PMS screens — click any screen tab or preview to zoom.
        <span className="preview-label">Production UI snapshots · www.vorwik.com</span>
      </div>
    </div>
  );
}

function ModulePreview({
  mod,
  onZoom,
}: {
  mod: LandingModule;
  onZoom: (item: LightboxState) => void;
}) {
  return (
    <div className="module-screen-frame">
      <div className="module-screen-bar">
        <LockKeyhole size={11} />
        <span>{mod.screenUrl}</span>
        <span className="live-pill">
          <span className="live-dot" /> ACTUAL SCREEN
        </span>
      </div>

      {mod.isMobilePrimary ? (
        <div className="module-mobile-stage">
          <div
            className="module-mobile-shell"
            onClick={() =>
              onZoom({ src: mod.screenSrc, alt: mod.screenAlt, url: mod.screenUrl })
            }
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onZoom({ src: mod.screenSrc, alt: mod.screenAlt, url: mod.screenUrl });
              }
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mod.screenSrc} alt={mod.screenAlt} loading="lazy" />
          </div>
          <div className="module-mobile-notes">
            <div className="module-mobile-note-card">
              <strong>Zero-App Guest Requests</strong>
              <span>
                Guests scan the in-room QR to order breakfast, spa sessions, extra towels, or private airport transfers.
              </span>
            </div>
            <div className="module-mobile-note-card">
              <strong>WhatsApp Driver Dispatch + 4-Digit Code</strong>
              <span>
                Local drivers receive a zero-login magic link and confirm guest pickup using a 4-digit security code.
              </span>
            </div>
            <div className="module-mobile-note-card">
              <strong>Auto-Posted to Split Folios</strong>
              <span>
                Approved requests post directly to Guest Folio Window 2 and track weekly driver payouts cleanly.
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="module-dual-stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mod.screenSrc}
            alt={mod.screenAlt}
            className="module-desktop-img"
            loading="lazy"
            onClick={() =>
              onZoom({ src: mod.screenSrc, alt: mod.screenAlt, url: mod.screenUrl })
            }
          />
          {mod.secondaryMobileSrc && (
            <div
              className="module-mobile-inset"
              title="Click to inspect guest table QR voting screen"
              onClick={() =>
                onZoom({
                  src: mod.secondaryMobileSrc!,
                  alt: "VORWIK Dining Table QR dish voting screen on mobile",
                  url: "www.vorwik.com / dining-vote / your-hotel",
                })
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mod.secondaryMobileSrc}
                alt="Guest table-tent dining voting QR view"
                loading="lazy"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ReplicaHomePage() {
  const [salesConfig, setSalesConfig] = useState<SalesWhatsappConfig>(
    INITIAL_SALES_CONFIG
  );
  const [activeModule, setActiveModule] = useState(0);
  const [activeRole, setActiveRole] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [rooms, setRooms] = useState(30);
  const [rate, setRate] = useState(120);
  const [ota, setOta] = useState(60);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  useEffect(() => {
    void fetchSalesConfig().then(setSalesConfig);
  }, []);

  const currentModule = modules[activeModule] ?? modules[0]!;
  const currentRole = roles[activeRole] ?? roles[0]!;
  const { annualSavings, weeklyHours } = calculateSavings(rooms, rate, ota);

  const whatsappHref = (opts?: Parameters<typeof buildSalesWhatsappUrl>[1]) =>
    buildSalesWhatsappUrl(salesConfig, opts);

  return (
    <div className="vorwik-replica">
      {/* Header */}
      <header className="site-header">
        <div className="nav-container">
          <Brand />
          <nav
            className={menuOpen ? "site-nav open" : "site-nav"}
            aria-label="Main navigation"
          >
            {[
              ["Features", "#features"],
              ["Guest QR & AI", "#guest-ai"],
              ["Operations", "#operations"],
              ["Pricing", "#pricing"],
              ["Security", "#security"],
            ].map(([name, href]) => (
              <a key={name} href={href} onClick={() => setMenuOpen(false)}>
                {name}
              </a>
            ))}
          </nav>

          <div className="nav-actions">
            <Link href="/login" className="sign-in">
              Sign in
            </Link>
            <a
              href={whatsappHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-outline nav-sales"
            >
              <MessageCircle size={15} />
              Talk to sales
            </a>
            <Link href="/signup" className="button button-primary">
              Get Started
              <ArrowUpRight size={15} />
            </Link>
          </div>

          <button
            type="button"
            className="mobile-menu"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="hero">
          <div className="hero-atmosphere" />
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <span className="live-dot" />
              <span>VORWIK PMS</span>
              <i /> Built for boutique hotels, resorts &amp; villas
            </div>

            <h1>
              Great hospitality.
              <br />
              <span>One calm workspace.</span>
            </h1>

            <p className="hero-lead">
              Run your entire hotel in harmony.
              <br className="mobile-break" /> Keep{" "}
              <strong>100% of your direct bookings.</strong>
            </p>

            <p className="hero-description">
              <strong>VORWIK PMS</strong> brings your direct booking engine, AI passport check-in,
              multilingual guest pulse, kitchen bills, payroll, and live hotel P&amp;L
              <br className="desktop-break" /> together in one workspace without enterprise bloat.
            </p>

            <div className="hero-buttons">
              <Link href="/signup" className="button button-primary">
                Get Started <ArrowRight size={16} />
              </Link>
              <a
                href={whatsappHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-outline"
              >
                <MessageCircle size={16} />
                Talk to sales on WhatsApp
              </a>
            </div>

            <div className="hero-trust">
              <span>
                <Check size={14} /> 0% commission direct bookings
              </span>
              <span>
                <Check size={14} /> Verified PIN onboarding
              </span>
              <span>
                <Check size={14} /> Multi-property ready
              </span>
            </div>

            <a className="demo-link" href="#demo">
              See actual VORWIK screens <ArrowDown size={14} />
            </a>
          </div>

          <HeroShowcase onZoom={setLightbox} />
        </section>

        {/* Impact Strip */}
        <section className="impact-section">
          <div className="impact-intro">
            DESIGNED FOR THOUGHTFUL STAYS. ENGINEERED FOR HOTEL MARGINS.
          </div>
          <div className="impact-grid">
            {[
              {
                number: "0%",
                label: "booking commission",
                description: "Every direct booking. Every dollar stays yours.",
                icon: Globe2,
              },
              {
                number: "0",
                label: "overbookings",
                description: "One date-locked calendar across channels.",
                icon: CalendarDays,
              },
              {
                number: "3",
                label: "guest languages",
                description: "English, සිංහල & தமிழ். Everyone heard.",
                icon: MessageCircle,
              },
              {
                number: "7",
                label: "purpose-built roles",
                description: "The right access for every team member.",
                icon: Users,
              },
            ].map(({ number, label, description, icon: Icon }) => (
              <div className="impact-item" key={label}>
                <div>
                  <strong>{number}</strong>
                  <Icon size={22} />
                </div>
                <h3>{label}</h3>
                <p>{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive 9-Module Explorer using Actual Website Screens */}
        <section id="features" className="section features-section">
          <div className="section-heading">
            <span className="eyebrow">
              <span /> ONE PLATFORM. EVERY PART OF YOUR HOTEL.
            </span>
            <h2>
              Everything connected.
              <br />
              <span>Nothing complicated.</span>
            </h2>
            <p>
              Nine operational modules backed by real production screens.
              <br />
              Select any module below to inspect how it works in VORWIK.
            </p>
          </div>

          <div className="feature-explorer">
            <div className="module-tabs" role="tablist" aria-label="Platform modules">
              {modules.map((m, i) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={i === activeModule}
                  aria-controls="module-panel"
                  id={`module-${i}`}
                  className={i === activeModule ? "active" : ""}
                  key={m.title}
                  onClick={() => setActiveModule(i)}
                >
                  <m.icon size={17} />
                  <span>{m.title}</span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>

            <div
              className="module-panel"
              id="module-panel"
              role="tabpanel"
              aria-labelledby={`module-${activeModule}`}
            >
              <div className="module-copy">
                <span className="eyebrow">{currentModule.tag}</span>
                <h3>{currentModule.heading}</h3>
                <p>{currentModule.description}</p>
                <ul>
                  {currentModule.features.map((f) => (
                    <li key={f}>
                      <CircleCheck size={16} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <ModulePreview mod={currentModule} onZoom={setLightbox} />

              <div className="module-metric">
                <strong>{currentModule.metric}</strong>
                <span>{currentModule.metricLabel}</span>
                <a href="#savings">
                  See what you could save <ArrowUpRight size={15} />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Guest Recovery Story with Real Mobile Pulse Screenshot */}
        <section id="guest-ai" className="section guest-section">
          <div className="guest-story-visual">
            <div
              className="guest-phone-frame"
              role="button"
              tabIndex={0}
              onClick={() =>
                setLightbox({
                  src: "/images/screens/pulse-mobile.png",
                  alt: "VORWIK real In-Stay Guest Pulse screen on mobile",
                  url: "www.vorwik.com / pulse / your-hotel",
                })
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setLightbox({
                    src: "/images/screens/pulse-mobile.png",
                    alt: "VORWIK real In-Stay Guest Pulse screen on mobile",
                    url: "www.vorwik.com / pulse / your-hotel",
                  });
                }
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/screens/pulse-mobile.png"
                alt="VORWIK real In-Stay Guest Pulse mobile form"
                loading="lazy"
              />
            </div>

            <div className="recovery-card">
              <span className="recovery-icon">
                <HeartPulse size={19} />
              </span>
              <div>
                <strong>Room 204 needs a hand</strong>
                <p>AC / Temp flagged · Duty manager notified</p>
                <span>
                  <CheckCheck size={13} /> Auto-dispatched to maintenance
                </span>
              </div>
            </div>

            <div className="guest-visual-note">
              <ShieldCheck size={14} /> A private recovery channel while the guest is still in-house.
            </div>
          </div>

          <div className="guest-story-copy">
            <span className="eyebrow">
              <span /> A HUMAN TOUCH. AN AI HEAD START.
            </span>
            <h2>
              Don’t wait for
              <br />
              the one-star review.
            </h2>
            <p>
              In-stay Guest Pulse catches room, AC, or housekeeping issues while
              your guest is still on property — converting negative moments into
              assigned tasks before checkout.
            </p>
            <div className="story-points">
              <div>
                <MessageCircle size={20} />
                <span>
                  <strong>Scan. Share. Zero app download.</strong>
                  <p>
                    Instant guest pulse and feedback in English, සිංහල, and தமிழ்.
                  </p>
                </span>
              </div>
              <div>
                <HeartPulse size={20} />
                <span>
                  <strong>The right department alerted immediately.</strong>
                  <p>
                    Urgent recovery tickets land straight in Housekeeping or Maintenance.
                  </p>
                </span>
              </div>
              <div>
                <Sparkles size={20} />
                <span>
                  <strong>AI helps. Your manager decides.</strong>
                  <p>
                    Nine-aspect AI sentiment and drafted responses always wait for human approval.
                  </p>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveModule(2);
                document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="text-link"
            >
              Inspect Reputation AI dashboard <ArrowRight size={15} />
            </button>
          </div>
        </section>

        {/* Interactive Savings Calculator */}
        <section id="savings" className="section savings-section">
          <div className="savings-card">
            <div className="savings-inputs">
              <span className="eyebrow light-eyebrow">
                <span /> MORE REVENUE. LESS BUSYWORK.
              </span>
              <h2>
                How much are you
                <br />
                giving away to OTAs?
              </h2>
              <p>
                Shifting repeat and direct inquiries to your own 0% booking engine
                protects your real nightly profit.
              </p>

              {[
                {
                  label: "Number of rooms",
                  value: rooms,
                  display: rooms,
                  min: 5,
                  max: 150,
                  set: setRooms,
                  ends: ["5 rooms", "150 rooms"],
                },
                {
                  label: "Average nightly rate",
                  value: rate,
                  display: `$${rate}`,
                  min: 30,
                  max: 500,
                  set: setRate,
                  ends: ["$30", "$500"],
                },
                {
                  label: "Bookings from OTAs",
                  value: ota,
                  display: `${ota}%`,
                  min: 0,
                  max: 100,
                  set: setOta,
                  ends: ["0%", "100%"],
                },
              ].map((input) => (
                <div className="slider-group" key={input.label}>
                  <label htmlFor={input.label}>
                    {input.label}
                    <strong>{input.display}</strong>
                  </label>
                  <input
                    id={input.label}
                    aria-label={input.label}
                    type="range"
                    min={input.min}
                    max={input.max}
                    value={input.value}
                    onChange={(e) => input.set(Number(e.target.value))}
                  />
                  <div>
                    <span>{input.ends[0]}</span>
                    <span>{input.ends[1]}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="savings-results">
              <div className="savings-results-top">
                <TrendingUp size={18} />
                <span>YOUR HOTEL’S POTENTIAL</span>
              </div>
              <p>Estimated annual commission saved</p>
              <output data-testid="annual-savings">
                ${annualSavings.toLocaleString("en-US")}
                <span>/ year</span>
              </output>

              <div className="savings-rule" />

              <div className="hours-result">
                <span>
                  <strong data-testid="weekly-hours">{weeklyHours}</strong> hours
                </span>
                <p>
                  Front-desk admin
                  <br />
                  saved each week
                </p>
                <Sparkles size={22} />
              </div>

              <div className="savings-explanation">
                <CircleCheck size={16} />
                <span>
                  By shifting just <b>30% of OTA bookings</b>
                  <br />
                  to your 0% commission direct engine.
                </span>
              </div>

              <a
                href={whatsappHref({
                  packageName: "Pro",
                  roomsCount: rooms,
                  notes: `Calculator estimate: $${annualSavings.toLocaleString("en-US")}/yr saved (avg $${rate}/night, ${ota}% OTA share).`,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-champagne"
              >
                <MessageCircle size={15} />
                Discuss this for your hotel <ArrowUpRight size={15} />
              </a>

              <small>
                Illustrative estimate: 70% occupancy, 15% OTA commission, 30% direct shift,
                15m admin time per room-night. Actual results vary.
              </small>
            </div>
          </div>
        </section>

        {/* Team Roles */}
        <section id="operations" className="section roles-section">
          <div className="section-heading">
            <span className="eyebrow">
              <span /> THE WHOLE TEAM. ON THE SAME PAGE.
            </span>
            <h2>
              Built for every person
              <br />
              <span>on your property.</span>
            </h2>
            <p>
              From the owner to your trusted local driver — focused screens and the
              exact permissions each role requires.
            </p>
          </div>

          <div className="role-pills" role="tablist" aria-label="Team roles">
            {roles.map((r, i) => (
              <button
                key={r.name}
                type="button"
                role="tab"
                id={`role-${i}`}
                aria-controls="role-panel"
                aria-selected={i === activeRole}
                onClick={() => setActiveRole(i)}
              >
                {r.name}
              </button>
            ))}
          </div>

          <div
            id="role-panel"
            className="role-panel"
            role="tabpanel"
            aria-labelledby={`role-${activeRole}`}
          >
            <div className="role-icon">
              <Users size={28} />
            </div>
            <div>
              <span className="eyebrow">YOUR {currentRole.name.toUpperCase()} WORKSPACE</span>
              <h3>{currentRole.heading}</h3>
            </div>
            <ul>
              {currentRole.permissions.map((p) => (
                <li key={p}>
                  <Check size={16} />
                  {p}
                </li>
              ))}
            </ul>
            <span className="role-access">
              <LockKeyhole size={12} /> Role-based access control
            </span>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="section security-section">
          <div className="security-header">
            <div>
              <span className="eyebrow">
                <span /> TRUST IS PART OF THE EXPERIENCE.
              </span>
              <h2>
                Your property. Your data.
                <br />
                Protected by design.
              </h2>
            </div>
            <p>
              Accountable security behind every reservation, guest folio, and team
              shift handover.
            </p>
          </div>

          <div className="security-grid">
            {[
              {
                icon: Building2,
                title: "Strict tenant isolation",
                copy: "Logical data isolation separates each organization and hotel property cleanly.",
              },
              {
                icon: ShieldCheck,
                title: "Append-only audit trail",
                copy: "Every folio adjustment, booking reinstatement, and AI approval is logged permanently.",
              },
              {
                icon: Fingerprint,
                title: "Invite-gated provisioning",
                copy: "Single-use admin setup links and 6-digit email reset PINs protect onboarding.",
              },
              {
                icon: CreditCard,
                title: "Zero raw card storage",
                copy: "Sensitive payment card numbers never sit inside your hotel operational workspace.",
              },
            ].map(({ icon: Icon, title, copy }) => (
              <div key={title}>
                <Icon size={22} />
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-5 text-xs font-medium">
            <Link href="/security" className="text-link">
              Read full Trust &amp; Security architecture <ArrowRight size={14} />
            </Link>
            <Link href="/onboarding-process" className="text-link">
              View 8-stage Onboarding Process <ArrowRight size={14} />
            </Link>
          </div>
        </section>

        {/* Pricing (Zero Free Trial Claims) */}
        <section id="pricing" className="section pricing-section">
          <div className="section-heading">
            <span className="eyebrow">
              <span /> TAILORED PACKAGES FOR YOUR PROPERTY.
            </span>
            <h2>A clear plan for your hotel.</h2>
            <p>
              Transparent monthly or annual licensing — no OTA commissions, no surprise add-ons.
            </p>
            <div className="pricing-trust">
              <ShieldCheck size={15} /> Talk directly with our team on WhatsApp or review live
              package rates before activation.
            </div>
          </div>

          <div className="pricing-grid">
            {[
              {
                name: "Starter",
                tag: "Essential hotel operations in one clean workspace.",
                features: [
                  "Core PMS & reservation management",
                  "Visual tape chart & front desk arrivals",
                  "Housekeeping & maintenance queues",
                  "Guest folios, receipts & legal tax PDFs",
                ],
                popular: false,
              },
              {
                name: "Pro",
                tag: "Your complete AI & 0% direct-booking platform.",
                features: [
                  "Everything in Starter",
                  "0% commission direct booking website",
                  "AI passport & National ID OCR check-in",
                  "Multilingual Guest Pulse & Reputation AI",
                  "AI menu scanner, buffet voting & Kitchen AI",
                  "Night audit, payroll, utility bills & live P&L",
                  "Linen tracker & local partner concierge",
                ],
                popular: true,
              },
              {
                name: "Collection",
                tag: "Unified oversight for multi-property groups.",
                features: [
                  "Everything in Pro",
                  "Multi-property portfolio analytics",
                  "Custom room & property caps",
                  "Dedicated guided onboarding & staff training",
                  "Cross-property guest VIP recognition",
                ],
                popular: false,
              },
            ].map((plan) => (
              <article
                className={`pricing-card ${plan.popular ? "popular" : ""}`}
                key={plan.name}
              >
                {plan.popular && (
                  <span className="popular-badge">
                    <Sparkles size={12} /> MOST POPULAR
                  </span>
                )}
                <div className="pricing-card-top">
                  <span className="plan-label">
                    {plan.name === "Collection"
                      ? "COLLECTION / ENTERPRISE"
                      : plan.name.toUpperCase()}
                  </span>
                  <h3>{plan.name}</h3>
                  <p>{plan.tag}</p>
                </div>

                <div className="pricing-card-body">
                  <div className="plan-price">
                    Custom or package quote
                    <small>Monthly &amp; annual options available</small>
                  </div>

                  <a
                    href={whatsappHref({ packageName: plan.name })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`button ${plan.popular ? "button-primary" : "button-outline"}`}
                  >
                    <MessageCircle size={15} />
                    Talk to sales on WhatsApp
                  </a>
                  <Link
                    href="/pricing"
                    style={{
                      display: "block",
                      textAlign: "center",
                      fontSize: 12,
                      fontWeight: 500,
                      color: "var(--muted-foreground)",
                      marginTop: 10,
                    }}
                  >
                    View live package rates →
                  </Link>

                  <div className="plan-includes">
                    {plan.popular ? "EVERYTHING INCLUDED IN PRO" : "WHAT’S INCLUDED"}
                  </div>
                  <ul>
                    {plan.features.map((f) => (
                      <li key={f}>
                        <Check size={15} />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <span className="plan-footnote">
                    {plan.name === "Collection"
                      ? "Configured around your hotel group."
                      : "Guided onboarding with zero setup bloat."}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="section faq-section">
          <div>
            <span className="eyebrow">
              <span /> QUESTIONS &amp; ANSWERS.
            </span>
            <h2>
              Good questions.
              <br />
              Clear answers.
            </h2>
            <p>Want to see your own rooms and rates inside VORWIK? Message us directly.</p>
            <a
              href={whatsappHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="text-link"
            >
              <MessageCircle size={15} />
              Chat with sales on WhatsApp <ArrowUpRight size={15} />
            </a>
          </div>

          <div className="faq-list">
            {faqs.map(([question, answer], i) => (
              <details key={question} open={i === 0 ? true : undefined}>
                <summary>
                  {question}
                  <Plus size={17} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Founder & Leadership */}
        <section id="founder" className="section">
          <div className="max-w-5xl mx-auto px-6">
            <div className="rounded-2xl border border-[#cfe2d8] bg-[#f4faf7] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <span className="eyebrow">
                  <span /> FOUNDER &amp; ENGINEERING
                </span>
                <h2 className="text-2xl font-semibold text-[#141f1a]">
                  Built for independent hoteliers by Sachini Gunasekara
                </h2>
                <p className="text-sm text-[#465850] leading-relaxed">
                  <strong>VORWIK PMS</strong> was founded and engineered by{" "}
                  <strong>Sachini Gunasekara</strong> (Computer Science &amp; Engineering,
                  University of Moratuwa, Sri Lanka) to give boutique hotels, resorts, and
                  villas unified reservations, 0% commission direct bookings, and real financial
                  control with responsive founder-led onboarding.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
                <Link href="/about" rel="author" className="button button-primary">
                  About Sachini Gunasekara <ArrowRight size={15} />
                </Link>
                <Link href="/contact" className="button button-outline">
                  Schedule Live Demo <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Product Hunt Launch Strip */}
        <section className="max-w-3xl mx-auto px-6 pb-10 flex flex-col items-center gap-4">
          <a
            href="https://www.producthunt.com/products/vorwik-pms?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-vorwik-pms"
            target="_blank"
            rel="noopener noreferrer"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="VORWIK PMS - Hospitality, Reimagined | Product Hunt"
              width={250}
              height={54}
              src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1350236&theme=dark&t=1796742006875"
            />
          </a>
        </section>

        {/* Closing Banner */}
        <section className="section final-section">
          <div className="final-banner">
            <div className="final-leaf">
              <Leaf size={260} strokeWidth={0.6} />
            </div>
            <span className="eyebrow light-eyebrow">HOSPITALITY, REIMAGINED.</span>
            <h2>
              More happy guests.
              <br />
              Less busywork. Full control.
            </h2>
            <p>
              Replace scattered spreadsheets, keep direct booking margins, and spot guest
              or kitchen issues before they cost you.
            </p>
            <div className="final-buttons">
              <Link href="/signup" className="button button-light">
                Create Account <ArrowRight size={15} />
              </Link>
              <a
                href={whatsappHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-outline-light"
              >
                <MessageCircle size={15} />
                Chat on WhatsApp now <ArrowUpRight size={15} />
              </a>
            </div>
            <div className="final-trust">
              <Check size={14} /> 0% commission direct bookings <span>·</span> Role-based access{" "}
              <span>·</span> Guided onboarding
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="site-footer">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-8 pb-8 border-b border-[var(--border)]">
          <div className="lg:col-span-2">
            <Brand />
            <p className="mt-3 text-xs leading-relaxed text-[var(--muted-foreground)] max-w-xs">
              Hospitality, Reimagined. Independently engineered in Sri Lanka for boutique hotels, resorts, and villas.
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <h4 className="font-semibold text-[var(--foreground)]">Product</h4>
            <div className="flex flex-col gap-1.5 text-[var(--muted-foreground)]">
              <Link href="/features" className="hover:text-[var(--primary)]">Features &amp; Transparency</Link>
              <Link href="/pricing" className="hover:text-[var(--primary)]">Pricing</Link>
              <Link href="/onboarding-process" className="hover:text-[var(--primary)]">Product Demo &amp; Onboarding</Link>
              <Link href="/quotation-template" className="hover:text-[var(--primary)]">Quotation Template</Link>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <h4 className="font-semibold text-[var(--foreground)]">Company</h4>
            <div className="flex flex-col gap-1.5 text-[var(--muted-foreground)]">
              <Link href="/about" className="hover:text-[var(--primary)]">About VORWIK</Link>
              <Link href="/about#founder" className="hover:text-[var(--primary)]">Founder</Link>
              <Link href="/contact" className="hover:text-[var(--primary)]">Contact</Link>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <h4 className="font-semibold text-[var(--foreground)]">Trust</h4>
            <div className="flex flex-col gap-1.5 text-[var(--muted-foreground)]">
              <Link href="/security" className="hover:text-[var(--primary)]">Trust &amp; Security</Link>
              <Link href="/privacy" className="hover:text-[var(--primary)]">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-[var(--primary)]">Terms of Service</Link>
              <Link href="/refund-policy" className="hover:text-[var(--primary)]">Refund Policy</Link>
              <Link href="/data-policy" className="hover:text-[var(--primary)]">Data Policy</Link>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <h4 className="font-semibold text-[var(--foreground)]">Support</h4>
            <div className="flex flex-col gap-1.5 text-[var(--muted-foreground)]">
              <Link href="/contact?type=Technical+Support" className="hover:text-[var(--primary)]">Help &amp; Support</Link>
              <Link href="/contact?type=Product+Demonstration" className="hover:text-[var(--primary)]">Request a Demo</Link>
              <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[var(--primary)]">
                Talk to sales <ArrowUpRight size={12} />
              </a>
              <Link href="/login" className="hover:text-[var(--primary)]">Sign in</Link>
            </div>
          </div>
        </div>
        <div className="footer-bottom pt-5">
          <span>© 2026 VORWIK · Founded by Sachini Gunasekara · Sri Lanka.</span>
          <span>0% VORWIK booking commission · iCal OTA calendar sync · Role-based security</span>
          <a
            href="https://www.producthunt.com/products/vorwik-pms"
            target="_blank"
            rel="noopener noreferrer"
          >
            Product Hunt <ArrowUpRight size={12} />
          </a>
        </div>
      </footer>

      {/* Floating WhatsApp Chat Button */}
      <a
        href={whatsappHref({ roomsCount: rooms })}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with VORWIK on WhatsApp"
        title="Chat on WhatsApp"
        className="fixed bottom-20 md:bottom-6 right-5 md:right-6 z-40 h-14 w-14 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white shadow-[0_8px_24px_rgba(37,211,102,0.42)] flex items-center justify-center transition-transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-[#25D366]/40"
      >
        <svg viewBox="0 0 32 32" className="h-7 w-7 fill-current" aria-hidden="true">
          <path d="M16.004 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.25.59 4.44 1.71 6.37L3.1 28.8l6.58-1.72a12.74 12.74 0 0 0 6.32 1.66h.01c7.06 0 12.79-5.73 12.79-12.8 0-3.42-1.33-6.64-3.75-9.05a12.7 12.7 0 0 0-9.05-3.69Zm7.45 18.23c-.31.88-1.82 1.68-2.51 1.78-.64.1-1.45.14-2.34-.15-.54-.17-1.23-.4-2.12-.78-3.73-1.61-6.17-5.36-6.36-5.61-.19-.25-1.52-2.02-1.52-3.85 0-1.83.96-2.73 1.3-3.1.34-.37.74-.46.99-.46.25 0 .5 0 .71.01.23.01.54-.09.84.64.31.74 1.05 2.57 1.14 2.75.09.19.15.41.03.65-.12.25-.18.4-.37.62-.19.22-.39.49-.56.65-.18.18-.37.38-.16.75.22.37.96 1.59 2.06 2.57 1.42 1.27 2.61 1.66 2.98 1.85.37.19.59.16.81-.09.22-.25.93-1.08 1.17-1.45.25-.37.5-.31.84-.19.34.12 2.17 1.02 2.54 1.21.37.19.62.28.71.43.09.15.09.88-.22 1.76Z" />
        </svg>
      </a>

      {/* Mobile Sticky Conversion Bar */}
      <div className="mobile-bottom">
        <Link href="/signup" className="button button-primary">
          Get Started
        </Link>
        <a
          href={whatsappHref()}
          target="_blank"
          rel="noopener noreferrer"
          className="button button-outline"
        >
          <MessageCircle size={15} />
          WhatsApp sales
        </a>
      </div>

      {/* Click-to-Inspect Lightbox */}
      {lightbox && (
        <div
          className="lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Screen preview"
          onClick={() => setLightbox(null)}
        >
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-bar">
              <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <LockKeyhole size={13} /> {lightbox.url}
              </span>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setLightbox(null)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid var(--border)",
                  background: "var(--card)",
                  cursor: "pointer",
                }}
              >
                <X size={15} /> Close
              </button>
            </div>
            <div className="lightbox-img-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lightbox.src} alt={lightbox.alt} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
