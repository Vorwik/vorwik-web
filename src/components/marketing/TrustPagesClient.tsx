"use client";

import React from "react";
import Link from "next/link";
import { GraduationCap, HeartHandshake, Mail, MapPin, ShieldCheck, Wrench } from "lucide-react";
import { DraftLegalBanner, TrustDocLayout } from "@/components/marketing/TrustDocLayout";
import { VORWIK_LEGAL_PROFILE } from "@/lib/product-transparency";

export function AboutPageClient() {
  return (
    <TrustDocLayout
      label="ABOUT VORWIK"
      title="Practical hotel software, built openly."
      intro="VORWIK is an independently developed hotel property management platform founded in Sri Lanka to give independent hotels transparent pricing, clear operational workflows, and direct founder-level support."
      badgeText="Independent Early-Stage Software Venture · Sri Lanka"
    >
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[#141f1a]">Our Story</h2>
        <p>
          Many independent hotels, boutique resorts, and villas still juggle reservations across spreadsheets, handwritten front-desk logbooks, messaging apps, and disconnected billing tools—or pay hefty OTA commissions and complex enterprise fees for software built for massive chains.
        </p>
        <p>
          <strong>VORWIK Hotel Management System</strong> was created to bridge that gap: bringing reservations, a visual room tape chart, front desk check-in workflows, housekeeping turnover, multi-window guest folios, audit trails, and a direct booking website into one calm, connected cloud workspace.
        </p>
      </section>

      <section id="founder" className="rounded-xl border border-[#cfe2d8] bg-[#f4faf7] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div
            aria-label="Founder initials SG"
            className="h-16 w-16 shrink-0 rounded-2xl bg-[#066839] text-white flex items-center justify-center font-mono text-xl font-semibold tracking-wider shadow-sm"
          >
            SG
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#066839]">
              Founder &amp; Sole Developer
            </p>
            <h2 className="text-xl font-semibold text-[#141f1a]">
              {VORWIK_LEGAL_PROFILE.founderName}
            </h2>
            <p className="text-xs text-[#465850] flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
              <span className="inline-flex items-center gap-1">
                <GraduationCap className="h-3.5 w-3.5 text-[#066839]" />
                {VORWIK_LEGAL_PROFILE.founderEducation}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#066839]" />
                Sri Lanka
              </span>
            </p>
          </div>
        </div>

        <p>
          VORWIK is founded, designed, engineered, and maintained independently by {VORWIK_LEGAL_PROFILE.founderName}, a Computer Science and Engineering undergraduate at the University of Moratuwa, Sri Lanka.
        </p>
        <p>
          Rather than masking an early-stage product behind inflated corporate claims or fabricated testimonials, we believe hotel owners deserve to know exactly who built the software they trust with their daily operations. Early adopters work directly with the person who writes the code—from live product demonstrations and property configuration to rapid troubleshooting and workflow improvements.
        </p>

        <div className="grid sm:grid-cols-2 gap-3 pt-1">
          <div className="rounded-lg border border-[#cfe2d8] bg-white p-3.5">
            <div className="flex items-center gap-2 font-semibold text-[#141f1a] text-xs">
              <Wrench className="h-4 w-4 text-[#066839]" />
              Engineering-First Foundation
            </div>
            <p className="text-xs text-[#465850] mt-1">
              Built with multi-tenant PostgreSQL row-level isolation, conflict-locked room calendars, role-based access controls, and append-only financial audit trails.
            </p>
          </div>
          <div className="rounded-lg border border-[#cfe2d8] bg-white p-3.5">
            <div className="flex items-center gap-2 font-semibold text-[#141f1a] text-xs">
              <HeartHandshake className="h-4 w-4 text-[#066839]" />
              Direct Early-Customer Accountability
            </div>
            <p className="text-xs text-[#465850] mt-1">
              No outsourced call-center runaround. Every onboarding walkthrough, setup question, and feature request is handled directly with clear written expectations.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[#141f1a]">Our Approach</h2>
        <ul className="space-y-2.5 list-disc pl-5">
          <li>
            <strong>Transparent Pricing &amp; Scope:</strong> Clear package tiers (<Link href="/pricing" className="text-[#066839] underline">Starter, Pro, and Collection</Link>) and a reusable <Link href="/quotation-template" className="text-[#066839] underline">Quotation &amp; Service Agreement Template</Link> showing included and excluded features upfront.
          </li>
          <li>
            <strong>Honest Capabilities:</strong> We clearly distinguish capabilities that are live today from features that have limits (such as native OTA availability syncing via RFC 5545 iCal vs XML APIs) or remain on our roadmap. View our full <Link href="/features#transparency" className="text-[#066839] underline">Product Transparency Matrix</Link>.
          </li>
          <li>
            <strong>Practical Hospitality Workflows:</strong> Every module—from dirty-room check-in guards and split guest/corporate folios to no-email housekeeping Kiosk PIN logins—is designed around real hotel shifts.
          </li>
          <li>
            <strong>Responsible Data Handling:</strong> Hotel data stays isolated per organization, raw guest ID photos used in OCR are never persisted, and full <Link href="/security" className="text-[#066839] underline">Trust &amp; Security</Link> documentation is published openly.
          </li>
        </ul>
      </section>

      <section className="rounded-lg border border-[#cfe2d8] bg-[#f4faf7] p-4 text-xs text-[#465850]">
        <strong>Venture Disclosure:</strong> {VORWIK_LEGAL_PROFILE.legalStatus}
      </section>
    </TrustDocLayout>
  );
}

export function PrivacyPageClient() {
  return (
    <TrustDocLayout
      label="LEGAL & PRIVACY"
      title="Privacy Policy"
      intro="How VORWIK collects, uses, stores, and protects hotel operator and guest information across vorwik.com and the VORWIK PMS application."
      badgeText="Preliminary Draft · Last Updated: December 2026"
    >
      <DraftLegalBanner />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">1. Operator Identity</h2>
        <p>
          VORWIK PMS ({VORWIK_LEGAL_PROFILE.website}) is currently developed and operated independently by {VORWIK_LEGAL_PROFILE.founderName} in Sri Lanka. {VORWIK_LEGAL_PROFILE.legalStatus}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">2. Information We Collect</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Enquiry &amp; Hotel Account Information:</strong> Name, work email address, phone/WhatsApp number, hotel/property name, country, room count, login password (stored only as an Argon2id cryptographic hash), staff roles, and billing package selections.
          </li>
          <li>
            <strong>Hotel Operational &amp; Guest Data Entered by Customer Properties:</strong> Reservation dates, room assignments, guest names, contact details, ID/passport numbers, nationality, folio line items, manual payment records, housekeeping/maintenance logs, and guest feedback submissions.
          </li>
          <li>
            <strong>Technical &amp; Usage Telemetry:</strong> Standard server request logs, first-party page-view path metrics (device type, referrer path), rate-limiting IP keys, and immutable system audit logs (`iam.audit_logs`).
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">3. Guest Identity &amp; Passport OCR Processing</h2>
        <p>
          When a hotel staff member scans a guest passport or National ID card using the optional AI OCR tool, the uploaded document image is processed transiently in memory by the OCR handler and never persisted to VORWIK&apos;s database or object storage. Only the structured text fields reviewed and saved by hotel staff (such as full name, ID type, ID number, and nationality) and a non-sensitive scan audit event are recorded.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">4. Purpose of Data Collection</h2>
        <p>
          Information is collected strictly to respond to product demonstration/sales enquiries, provision authorized hotel workspaces, execute core property management workflows (reservations, billing, housekeeping, direct booking, iCal sync), enforce role-based access security, diagnose technical issues, and comply with applicable law. We do not sell customer or guest data to third parties or run third-party advertising networks.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">5. Infrastructure &amp; Sub-Processors</h2>
        <p>VORWIK currently relies on the following technical infrastructure and API services verified in our deployment configuration:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Vercel:</strong> Hosting for the Next.js web application and Python FastAPI serverless microservices.</li>
          <li><strong>Neon Serverless PostgreSQL:</strong> Primary relational database storing tenant-isolated records.</li>
          <li><strong>Redis:</strong> Short-lived API caching, entitlements caching, and abuse rate-limiting.</li>
          <li><strong>Google Gemini API (when enabled):</strong> Transient processing of user-submitted menu scans, supplier bills, feedback classification, and ID OCR extraction.</li>
          <li><strong>Gmail SMTP / Resend:</strong> Transactional onboarding links, password reset PINs, and reservation emails.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">6. Data Retention, Security &amp; Deletion Requests</h2>
        <p>
          Active hotel workspace records are retained for the duration of your subscription and for a reasonable post-termination transition window unless earlier deletion is requested. Hotels can request export or deletion of their organization workspace data by emailing <a href={`mailto:${VORWIK_LEGAL_PROFILE.supportEmail}`} className="text-[#066839] underline">{VORWIK_LEGAL_PROFILE.supportEmail}</a> or <a href={`mailto:${VORWIK_LEGAL_PROFILE.salesEmail}`} className="text-[#066839] underline">{VORWIK_LEGAL_PROFILE.salesEmail}</a> from their verified Owner email address.
        </p>
        <p>
          See <Link href="/security" className="text-[#066839] underline">Trust &amp; Security</Link> for complete technical security disclosures and current limitations (including backup &amp; recovery development status).
        </p>
      </section>

      <section className="space-y-1 text-xs text-[#465850] border-t border-[#cfe2d8] pt-4">
        <p><strong>Privacy &amp; Data Contact:</strong> <a href={`mailto:${VORWIK_LEGAL_PROFILE.supportEmail}`} className="text-[#066839] underline">{VORWIK_LEGAL_PROFILE.supportEmail}</a></p>
      </section>
    </TrustDocLayout>
  );
}

export function TermsPageClient() {
  return (
    <TrustDocLayout
      label="LEGAL & TERMS"
      title="Terms of Service"
      intro="Preliminary terms governing evaluation, onboarding, and commercial subscription use of VORWIK Hotel Management System."
      badgeText="Preliminary Draft · Last Updated: December 2026"
    >
      <DraftLegalBanner />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">1. Service Provider &amp; Scope</h2>
        <p>
          VORWIK PMS (&ldquo;Service&rdquo;) is a cloud-based hotel operations platform provided by {VORWIK_LEGAL_PROFILE.founderName} as an individual independent software developer based in Sri Lanka. By requesting workspace activation, signing a quotation, or accessing an organization account, the subscribing property (&ldquo;Customer&rdquo;) agrees to these preliminary terms as supplemented by the Customer&apos;s written Quotation.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">2. Subscription Packages &amp; Limits</h2>
        <p>
          Access is provisioned under the agreed package (<strong>Starter</strong>, <strong>Pro</strong>, or <strong>Collection / Enterprise</strong>) or custom negotiated limits. Each package enforces configured caps on physical rooms, property count, and enabled modules as documented on <Link href="/pricing" className="text-[#066839] underline">Pricing</Link> and your signed Quotation.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">3. Customer Responsibilities</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>Account &amp; Staff Hygiene:</strong> Customers are responsible for safeguarding staff credentials, setting appropriate RBAC roles, and revoking access when staff leave.</li>
          <li><strong>Lawful Guest Data Collection:</strong> Hotels must obtain any guest consents required by local hospitality and privacy laws before entering guest personal data or passport details.</li>
          <li><strong>OTA iCal Setup Accuracy:</strong> Where iCal synchronization is used (e.g., Booking.com or Airbnb), the Customer is responsible for configuring 1-unit-per-room-type mappings according to OTA rules and verifying collision alerts. Native XML/API OTA channel management is not included unless separately contracted when available.</li>
          <li><strong>Tax &amp; Accounting Compliance:</strong> VORWIK calculates tax formulas and exports CSV/PDF summaries based on rules configured by the Customer; Customers remain responsible for verifying tax rates and statutory filings with their own accountant.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">4. Service Availability &amp; Support Scope</h2>
        <p>
          VORWIK is operated as an early-stage cloud platform without a formal contractual uptime SLA guarantee at this stage. Planned maintenance and bug fixes are communicated directly via email or WhatsApp. Technical support covers platform defects, onboarding guidance, and workspace configuration issues within agreed business hours.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">5. Cancellation, Suspension &amp; Liability</h2>
        <p>
          Either party may cancel future renewals per the <Link href="/refund-policy" className="text-[#066839] underline">Refund &amp; Cancellation Policy</Link>. To the fullest extent permitted under applicable Sri Lankan law, the Service is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis, and the Service Provider&apos;s aggregate liability for claims arising out of the Service is limited to the subscription fees actually paid by the Customer during the three (3) months preceding the claim, excluding indirect or consequential loss of revenue.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">6. Intellectual Property &amp; Changes</h2>
        <p>
          All software source code, UI designs, trademarks, and documentation remain the intellectual property of {VORWIK_LEGAL_PROFILE.founderName}. Customers retain 100% ownership of all hotel operational and guest data entered into their workspace. Reasonable updates to features and terms will be communicated in writing to active Customers.
        </p>
      </section>
    </TrustDocLayout>
  );
}

export function RefundPolicyPageClient() {
  return (
    <TrustDocLayout
      label="BILLING & REFUNDS"
      title="Refund & Cancellation Policy"
      intro="Clear, honest terms covering subscription billing, notice of cancellation, eligibility for refunds, failed payments, and workspace termination."
      badgeText="Preliminary Draft · Last Updated: December 2026"
    >
      <DraftLegalBanner />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">1. Subscription Billing &amp; Payment Fees</h2>
        <p>
          VORWIK subscriptions are billed monthly or annually in advance according to your signed Quotation and agreed payment method (bank transfer or agreed commercial invoice). VORWIK does <strong>not</strong> offer automatic unassisted free trials; instead, we provide personalized live demonstrations before purchase. Where external payment processors or bank wire transfers are used, third-party bank or payment gateway transaction fees remain separate and non-refundable.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">2. How to Cancel</h2>
        <p>
          You may cancel your subscription at any time by sending written notice from your registered Owner email to <a href={`mailto:${VORWIK_LEGAL_PROFILE.salesEmail}`} className="text-[#066839] underline">{VORWIK_LEGAL_PROFILE.salesEmail}</a> or <a href={`mailto:${VORWIK_LEGAL_PROFILE.supportEmail}`} className="text-[#066839] underline">{VORWIK_LEGAL_PROFILE.supportEmail}</a> at least seven (7) days before your next billing renewal date. You will retain access until the end of the current paid period.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">3. Refund Eligibility</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>Onboarding / Setup Fees (if charged):</strong> Non-refundable once property configuration and live onboarding sessions have commenced.</li>
          <li><strong>Monthly Plans:</strong> Fees for the active monthly period are generally non-refundable once the workspace has been provisioned and accessed, except where a critical unresolved platform defect prevents core PMS operation within the first 14 days of initial activation.</li>
          <li><strong>Annual Plans:</strong> If cancelled mid-term due to an unresolved core platform failure attributable to VORWIK, unused full months may be refunded on a pro-rata basis upon written review.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">4. Failed Payments &amp; Service Termination</h2>
        <p>
          If an invoice remains unpaid after its due date, VORWIK will notify the property owner by email/WhatsApp and grant a 7-day grace window before temporarily suspending workspace access. Upon termination or cancellation, active property data can be exported upon request during a 30-day transition window before scheduled deletion.
        </p>
      </section>
    </TrustDocLayout>
  );
}

export function DataPolicyPageClient() {
  return (
    <TrustDocLayout
      label="DATA GOVERNANCE"
      title="Data Processing & Customer Data Policy"
      intro="Clear delineation of data ownership, multi-tenant isolation, operational guest processing, and retention obligations."
      badgeText="Preliminary Draft · Last Updated: December 2026"
    >
      <DraftLegalBanner />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">1. Customer Data Ownership</h2>
        <p>
          The subscribing hotel (&ldquo;Customer&rdquo;) acts as the Data Controller and retains full ownership of all reservation records, guest profiles, financial ledgers, kitchen inventories, staff rosters, and property settings stored in VORWIK. VORWIK acts strictly as a software service processor executing instructions triggered by authorized Customer staff and guest self-service actions.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">2. Multi-Tenant Isolation Architecture</h2>
        <p>
          All operational tables enforce `organization_id` tenant scoping backed by PostgreSQL Row-Level Security (`app.current_org_id`), verified JWT claims, and property-level authorization checks across our 8 Python microservices.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">3. Identity &amp; Sensitive Data Minimization</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Raw payment card primary account numbers (PAN) and CVVs are not stored inside VORWIK operational tables.</li>
          <li>AI Passport / National ID OCR processes uploaded images transiently in memory without storing the raw image file in VORWIK databases or S3 buckets.</li>
          <li>Public `.ics` iCal calendar exports contain date ranges and non-PII summaries only—guest names, emails, and phone numbers are omitted from calendar feeds.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">4. Exports, Deletion &amp; Enquiries</h2>
        <p>
          Authorized Owners can export CSV ledgers and PDF invoices directly from the dashboard at any time. To request full workspace deletion or raise a data protection question, contact <a href={`mailto:${VORWIK_LEGAL_PROFILE.securityEmail}`} className="text-[#066839] underline">{VORWIK_LEGAL_PROFILE.securityEmail}</a>.
        </p>
      </section>
    </TrustDocLayout>
  );
}

export function SecurityDetailCards() {
  return (
    <div className="space-y-8 text-[14px] leading-relaxed text-[#2d3e36]">
      <section className="space-y-2">
        <h2 className="text-xl font-semibold text-[#141f1a]">1. Data Protection</h2>
        <p>
          All browser-to-application and API traffic is served over HTTPS/TLS (`https://www.vorwik.com` and `https://api.vorwik.com`). Passwords are hashed using Argon2id before database storage, session cookies use HttpOnly flags, and VORWIK never stores raw credit card PANs or CVVs inside property folios or reservation records.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold text-[#141f1a]">2. Multi-Tenancy &amp; Tenant Isolation</h2>
        <p>
          VORWIK uses a shared-database, row-isolated multi-tenant PostgreSQL architecture across domain schemas (`iam`, `prop`, `res`, `gst`, `bil`, `ops`, `ana`). Every authenticated API request resolves the caller&apos;s verified `organization_id` from a signed JWT, applies transaction-local PostgreSQL Row-Level Security (`set_config(&apos;app.current_org_id&apos;, ..., true)`), and validates `X-Property-ID` headers against the organization&apos;s allowed property list before returning or modifying data.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold text-[#141f1a]">3. Access Control &amp; Accountability</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>First-Party Auth &amp; Tokens:</strong> Short-lived (15-minute) HS256 JWT access tokens paired with 7-day rotating refresh tokens, 6-digit email PIN password resets, and single-use admin-issued `setup_token` links for initial hotel activation.</li>
          <li><strong>Role-Based Access Control (RBAC):</strong> 7 operational roles (Owner, Administrator, Executive Staff, Manager, Receptionist, Housekeeping, Kitchen / Chef) plus granular Executive privilege toggles and separate `Superadmin` platform isolation.</li>
          <li><strong>Hybrid Frontline IAM:</strong> Office/management staff authenticate by unique email; non-desk staff (e.g., Housekeeping, Kitchen) can clock in via a Hotel Access Code + Staff ID + 4–6 digit Kiosk PIN without requiring individual work emails.</li>
          <li><strong>Immutable Audit Logs:</strong> Sensitive actions—folio voids, cross-folio transfers, booking reinstatements, dirty-room check-in overrides, staff invites, and AI review approvals—write append-only records to `iam.audit_logs`.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold text-[#141f1a]">4. Verified Production Infrastructure</h2>
        <p>Based directly on our active deployment configuration:</p>
        <div className="grid sm:grid-cols-2 gap-3 pt-1">
          {[
            ["Application & API Compute", "Next.js web frontend + 8 Python FastAPI serverless functions deployed on Vercel."],
            ["Primary Database", "Neon Serverless PostgreSQL accessed over SSL (`sslmode=require`) with PgBouncer transaction pooling & GiST exclusion constraints."],
            ["Cache & Rate Limiting", "Redis for entitlement caching and IP/endpoint rate limiting (inquiry forms, logins, booking & QR routes)."],
            ["AI & Email Providers", "Google Gemini API (for OCR & sentiment/menu parsing when active) and Gmail SMTP / Resend for transactional emails."],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-[#cfe2d8] bg-[#f4faf7] p-3.5">
              <div className="font-semibold text-xs text-[#141f1a]">{k}</div>
              <p className="text-xs text-[#465850] mt-1">{v}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-amber-300 bg-amber-50/90 p-5 space-y-2">
        <h2 className="text-lg font-semibold text-amber-950 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-amber-800" />
          5. Backups &amp; Disaster Recovery (Honest Status Disclosure)
        </h2>
        <p className="text-xs text-amber-950 leading-relaxed">
          <strong>Under Internal Development:</strong> Currently, database durability relies on our underlying managed Neon PostgreSQL platform defaults. Dedicated customer-facing backup exports, documented automated off-site snapshot schedules, and formal Point-in-Time Recovery (PITR) restoration testing runbooks are actively planned and under development internally—we do not yet advertise custom backup SLAs or automated restore guarantees.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold text-[#141f1a]">6. Identity Document (Passport / ID OCR) Processing</h2>
        <p>
          In `guest-service` (`/api/v1/guests/ocr-id`), uploaded Passport or National ID photos are processed transiently in memory (sent directly to the configured vision parser or parsed locally) and are <strong>never saved</strong> to VORWIK databases or file storage. Only extracted text details confirmed by staff at check-in (`id_type`, `id_number`, `nationality`) and a scan metadata audit event remain.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#141f1a]">7. Data Retention, Deletion &amp; Security Contact</h2>
        <p>
          Active property records are retained during an active subscription and may be exported via CSV/PDF or requested for deletion upon termination. We do not hold third-party ISO 27001, SOC 2 Type II, or formal GDPR certification audits and make no claim of such certifications.
        </p>
        <div className="rounded-lg border border-[#cfe2d8] bg-[#f4faf7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <div className="font-semibold text-[#141f1a]">Security &amp; Vulnerability Contact</div>
            <p className="text-[#465850] mt-0.5">
              Report security concerns directly to{" "}
              <a href={`mailto:${VORWIK_LEGAL_PROFILE.securityEmail}`} className="text-[#066839] underline font-medium">
                {VORWIK_LEGAL_PROFILE.securityEmail}
              </a>{" "}
              (copy <a href={`mailto:${VORWIK_LEGAL_PROFILE.salesEmail}`} className="text-[#066839] underline">{VORWIK_LEGAL_PROFILE.salesEmail}</a>).
            </p>
          </div>
          <Link href="/contact?type=Security+Enquiry" className="mk-btn mk-btn-quiet text-xs h-9 px-3 shrink-0">
            <Mail className="h-3.5 w-3.5" /> Submit Security Report
          </Link>
        </div>
      </section>
    </div>
  );
}
