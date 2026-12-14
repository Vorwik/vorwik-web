export const VORWIK_LEGAL_PROFILE = {
  brandName: "VORWIK",
  productName: "VORWIK Hotel Management System",
  tagline: "Hospitality, Reimagined.",
  website: "https://www.vorwik.com",
  founderName: "Sachini Gunasekara",
  founderEducation: "Computer Science & Engineering Undergraduate, University of Moratuwa, Sri Lanka",
  legalStatus:
    "Independently developed software product operated by an individual software developer in Sri Lanka (early-stage venture, not currently a registered corporate entity).",
  salesEmail: "sachinigunasekara2004@gmail.com",
  supportEmail: "vorwiktechnical@gmail.com",
  securityEmail: "vorwiktechnical@gmail.com",
  whatsappFallback: "+94743679332",
} as const;

export type FeatureAvailabilityStatus = "Available Now" | "Limited Availability" | "Planned";

export interface TransparencyCapability {
  area: string;
  capability: string;
  status: FeatureAvailabilityStatus;
  notes: string;
}

export const PRODUCT_TRANSPARENCY_LIST: readonly TransparencyCapability[] = [
  {
    area: "Core PMS & Reservations",
    capability: "Visual Tape Chart, Reservations Calendar, Day-Use & Group Bookings",
    status: "Available Now",
    notes:
      "Database-enforced booking conflict locking prevents overlapping double-bookings across [check-in, check-out) dates.",
  },
  {
    area: "Front Desk & Housekeeping",
    capability: "Arrivals/Departures, Dirty-Room Check-In Gate, Maintenance OOO, Shift Logbook & Linen Tracker",
    status: "Available Now",
    notes:
      "Separates room occupancy from housekeeping readiness, auto-creates turnover tasks on checkout, and tracks laundry vendor batch counts.",
  },
  {
    area: "Guest Directory & Stay Experience",
    capability: "Guest CRM, Accompanying Guests, WhatsApp Pre-Check-In Link & In-Room QR Concierge",
    status: "Available Now",
    notes:
      "Pre-check-in capture, Digital Stay Summary, and surname/occupancy-verified QR room service dispatch.",
  },
  {
    area: "Billing, Accounting & Night Audit",
    capability: "Multi-Window Split Folios, Legal Tax PDFs, AR Aging, Night Audit, Cash Shifts, Payroll & P&L",
    status: "Available Now",
    notes:
      "Append-only folio ledger with void/reopen audit logs, 5 CSV accounting/police register exports, and monthly P&L calculation (Pro / Collection tiers).",
  },
  {
    area: "Direct Booking Website",
    capability: "Property Microsite Builder & 0% VORWIK-Commission Direct Booking Engine",
    status: "Available Now",
    notes:
      "VORWIK charges 0% booking commission on direct bookings captured on your property URL. Third-party payment processor transaction fees still apply separately if/when you collect online card payments externally.",
  },
  {
    area: "AI Guest Feedback, Dining & Kitchen",
    capability: "Multilingual Guest Pulse (EN / සිංහල / தமிழ்), Buffet QR Voting, Kitchen Stock & Price Alerts",
    status: "Available Now",
    notes:
      "Complaint signals auto-create department recovery tasks; restaurant POS orders post cleanly to guest folios.",
  },
  {
    area: "Staff Access & Identity Model",
    capability: "7-Role RBAC, Invite-Based Staff Email Access & No-Email Frontline Kiosk PIN",
    status: "Available Now",
    notes:
      "Single-use onboarding setup links, strong salted cryptographic password hashing, 6-digit password reset codes, and immutable audit logs.",
  },
  {
    area: "Multi-Property Portfolio",
    capability: "Multi-Property Workspace Switching & Portfolio Analytics",
    status: "Available Now",
    notes: "Included on Collection / Enterprise plans (or when custom property limits are provisioned).",
  },
  {
    area: "OTA Channel Connectivity",
    capability: "Two-Way iCal (.ics) Calendar Sync (Booking.com, Airbnb, Vrbo, Expedia, Google Calendar)",
    status: "Limited Availability",
    notes:
      "Implemented via RFC 5545 iCal feeds with 3-minute just-in-time stale refresh and daily cron. Not a native XML/API partner integration: Booking.com iCal supports up to 20 single-unit room types safely (1 room per Booking.com listing) and relies on OTA polling intervals (~15 min–3 hrs).",
  },
  {
    area: "AI Document & Receipt OCR",
    capability: "AI Passport / National ID OCR Check-In, Menu OCR & Supplier Bill Scanner",
    status: "Limited Availability",
    notes:
      "Implemented via Google Gemini Vision API with built-in local text/manual fallback. Extraction accuracy depends on image clarity and active Google Gemini API quota. Raw ID document photos are never saved.",
  },
  {
    area: "Online Card Checkout",
    capability: "Automated Payment Gateway Collection (e.g., Stripe / Local Card Acquirer)",
    status: "Limited Availability",
    notes:
      "Folios record Cash, Card POS terminal, and Bank Transfer payments manually today; automated online card gateway checkout requires external gateway merchant setup and carries processor fees.",
  },
  {
    area: "Native Two-Way OTA APIs",
    capability: "Direct Booking.com / Agoda / Expedia XML API Connectivity (Channex Partner Bridge)",
    status: "Planned",
    notes:
      "Channel integration webhook foundation is built in the backend; live commercial Channel Manager XML/API certification and pooled multi-unit rate push are planned.",
  },
  {
    area: "Automated Backup Portal & Chain SSO",
    capability: "Self-Serve DB Backup/Restore Portal, SAML/OIDC SSO & Staff 2FA/TOTP",
    status: "Planned",
    notes:
      "Currently relies on underlying managed cloud database storage defaults. Dedicated customer backup/export controls, automated restore testing docs, SSO, and 2FA are planned internally.",
  },
] as const;

export const ONBOARDING_STAGES = [
  {
    step: "01",
    title: "Initial Enquiry",
    description:
      "Submit your hotel details via our registration request form, contact page, or direct WhatsApp message with your room count and goals.",
  },
  {
    step: "02",
    title: "Personalized Live Product Demonstration",
    description:
      "Walk through live VORWIK screens together (reservations, front desk, housekeeping, guest folios, QR tools, and iCal sync) tailored to your property workflow.",
  },
  {
    step: "03",
    title: "Hotel Requirements Assessment",
    description:
      "Review room types, tax rules, currency, staff roles, existing spreadsheets/reservations, and whether your OTA setup matches iCal single-unit rules.",
  },
  {
    step: "04",
    title: "Package Selection & Quotation",
    description:
      "Receive a clear written quotation specifying Starter, Pro, or Collection scope, room/property limits, monthly/annual fee, included features, and exclusions.",
  },
  {
    step: "05",
    title: "Agreement & Payment",
    description:
      "Confirm the service terms and complete the agreed onboarding/subscription payment before account provisioning.",
  },
  {
    step: "06",
    title: "Property Configuration",
    description:
      "We provision your organization with a single-use first sign-in link and initial credentials. On first login, configure hotel currency, taxes, room types, rooms, and iCal links.",
  },
  {
    step: "07",
    title: "Staff Onboarding & Training",
    description:
      "Invite managers and receptionists by email or set up no-email Housekeeping/Kitchen staff Kiosk PINs, followed by a practical workflow training session.",
  },
  {
    step: "08",
    title: "Go-Live Support",
    description:
      "Verify live reservations, check-ins, invoice PDFs, and calendar sync together with direct developer-founder support during initial hotel operations.",
  },
] as const;

export const ONBOARDING_CHECKLIST = [
  {
    category: "Hotel Information",
    items: [
      "Property display name, legal/invoice header name, city, country & timezone",
      "Default currency code (USD, LKR, EUR, GBP, etc.), check-in & check-out times",
      "Tax configuration (exclusive vs inclusive %, service charge %, optional VAT/Tax ID)",
    ],
  },
  {
    category: "Room Configuration & Room Types",
    items: [
      "Room types list (name, code, base nightly rate, max adults & children, bed config)",
      "Physical room numbers & floor numbers generated in bulk or individually",
      "Current operational state (Inspected / Clean / Dirty / Out of Order)",
    ],
  },
  {
    category: "Pricing & Rate Plans",
    items: [
      "Seasonal rate plans (weekday/weekend rules, peak % or fixed modifiers)",
      "Promo codes for returning guests or direct website bookings",
      "Rate calendar overrides (minimum stay, CTA, or stop-sell dates)",
    ],
  },
  {
    category: "Staff Accounts & Permissions",
    items: [
      "Owner / Administrator / Manager accounts with verified emails",
      "Receptionist accounts & optional Executive privilege grants",
      "Frontline Housekeeping / Kitchen / Maintenance Kiosk PIN staff codes (no email required)",
    ],
  },
  {
    category: "Existing Reservations & Channels",
    items: [
      "Upcoming confirmed bookings entered or cross-checked before switchover",
      "Individual 1-unit Booking.com / Airbnb iCal export & import .ics URLs connected",
      "Collision check run in Settings -> OTA Channel Manager",
    ],
  },
  {
    category: "Operational Preferences & Go-Live Verification",
    items: [
      "Auto-clean checkout rule enabled & dirty-room check-in gate tested",
      "Sample reservation -> check-in -> charge -> tax PDF invoice -> checkout tested",
      "Front desk shift handover logbook, WhatsApp templates & QR menus verified",
    ],
  },
] as const;
