import {
  BedDouble,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  Globe2,
  HeartPulse,
  QrCode,
  ScanLine,
  Utensils,
} from "lucide-react";

export interface LandingModule {
  title: string;
  icon: typeof Globe2;
  tag: string;
  heading: string;
  description: string;
  features: string[];
  metric: string;
  metricLabel: string;
  kind:
    | "booking"
    | "arrivals"
    | "pulse"
    | "dining"
    | "kitchen"
    | "rooms"
    | "finance"
    | "concierge"
    | "properties";
  screenSrc: string;
  secondaryMobileSrc?: string;
  screenUrl: string;
  screenAlt: string;
  isMobilePrimary?: boolean;
}

export const heroBrowserTabs = [
  {
    id: "overview",
    label: "Overview",
    iconName: "overview" as const,
    url: "www.vorwik.com / overview",
    src: "/images/screens/overview.png",
    alt: "VORWIK PMS live owner overview dashboard with direct booking ROI, anti-theft watchdog, occupancy, and revenue trends",
  },
  {
    id: "tape-chart",
    label: "Tape Chart",
    iconName: "calendar" as const,
    url: "www.vorwik.com / tape-chart",
    src: "/images/screens/tape-chart.png",
    alt: "VORWIK PMS visual room tape chart showing live room availability and peak pricing",
  },
  {
    id: "front-desk",
    label: "Front Desk",
    iconName: "desk" as const,
    url: "www.vorwik.com / front-desk",
    src: "/images/screens/front-desk.png",
    alt: "VORWIK PMS front desk operations with WhatsApp check-in links, ID scan check-in, and in-room QR concierge",
  },
  {
    id: "housekeeping",
    label: "Housekeeping",
    iconName: "rooms" as const,
    url: "www.vorwik.com / housekeeping",
    src: "/images/screens/housekeeping.png",
    alt: "VORWIK PMS live housekeeping turnover queue, inspections, and AI recovery tasks",
  },
  {
    id: "finance",
    label: "Finance & P&L",
    iconName: "finance" as const,
    url: "www.vorwik.com / expenses",
    src: "/images/screens/finance-pnl.png",
    alt: "VORWIK PMS live monthly hotel P&L, staff payroll, electricity and water utility tracking",
  },
];

export const modules: LandingModule[] = [
  {
    title: "Direct booking engine",
    icon: Globe2,
    tag: "MORE BOOKINGS. ZERO COMMISSION.",
    heading: "Your hotel. Your guests. Your revenue.",
    description:
      "Give your property a dedicated direct booking website. Turn visitors into guests without giving away 15–20% of every stay to OTAs.",
    features: [
      "Your own hotel showcase website & instant booking engine",
      "Seasonal rates, minimum stays, corporate discounts & promo codes",
      "Two-way OTA iCal sync keeping one unified room calendar",
    ],
    metric: "0%",
    metricLabel: "commission on every direct booking",
    kind: "booking",
    screenSrc: "/images/screens/direct-booking.jpg",
    screenUrl: "www.vorwik.com / book / your-hotel",
    screenAlt: "VORWIK 0% commission direct booking engine with date picker, promo code, and live room totals",
  },
  {
    title: "Front desk & AI check-in",
    icon: CalendarDays,
    tag: "A WARM WELCOME, WITHOUT THE WAIT.",
    heading: "Less paperwork. More hospitality.",
    description:
      "A visual tape chart, connected arrivals queue, and AI passport/National ID scanning keep your front desk moving fast.",
    features: [
      "Visual room calendar, Day-Use stays & 1-click multi-room Group Check-In",
      "AI Passport & National ID OCR auto-fill without storing raw ID photos",
      "WhatsApp pre-check-in links, shift handovers, traces, loan items & lost-and-found",
    ],
    metric: "One",
    metricLabel: "calm workspace for every arrival",
    kind: "arrivals",
    screenSrc: "/images/screens/front-desk.png",
    screenUrl: "www.vorwik.com / front-desk",
    screenAlt: "VORWIK Front Desk Operations screen showing expected arrivals, WhatsApp check-in links, and ID capture",
  },
  {
    title: "Guest pulse & reputation AI",
    icon: HeartPulse,
    tag: "RECOVER THE MOMENT. PROTECT THE STAY.",
    heading: "Catch a concern before it becomes a 1-star review.",
    description:
      "Let guests share how their stay feels in English, සිංහල, or தமிழ். Alert your duty manager while there is still time to fix it.",
    features: [
      "In-stay QR pulse check with instant department recovery tickets",
      "9-aspect AI sentiment analysis & duplicate-safe Google Reviews import",
      "AI-drafted guest replies that always require human manager approval",
    ],
    metric: "3",
    metricLabel: "languages. Every guest heard.",
    kind: "pulse",
    screenSrc: "/images/screens/reputation.png",
    screenUrl: "www.vorwik.com / reputation",
    screenAlt: "VORWIK Reputation Intelligence dashboard with sentiment breakdown, AI insights, and recovery SLA tracking",
  },
  {
    title: "Dining & buffet intelligence",
    icon: Utensils,
    tag: "A BETTER BUFFET, EVERY SERVICE.",
    heading: "Know which dishes guests love in real time.",
    description:
      "Drop a menu photo or PDF so AI populates Breakfast, Lunch, and Dinner items automatically. Guests vote via table-tent QR.",
    features: [
      "AI menu extraction from photos, PDFs, or pasted text",
      "Table QR Favourite votes & a live chef dish popularity leaderboard",
      "Instant “Needs refill” and “Too cold” kitchen alerts",
    ],
    metric: "Live",
    metricLabel: "feedback from table to kitchen",
    kind: "dining",
    screenSrc: "/images/screens/dining-ai.png",
    secondaryMobileSrc: "/images/screens/dining-vote-mobile.png",
    screenUrl: "www.vorwik.com / dining-vote / your-hotel",
    screenAlt: "VORWIK AI Menu Upload and QR Dining Feedback board showing extracted dishes and guest table voting",
  },
  {
    title: "Kitchen, stock & price watch",
    icon: ScanLine,
    tag: "KEEP COSTS UNDER CONTROL.",
    heading: "Every ingredient and supplier bill accounted for.",
    description:
      "Snap supplier receipts or enter cash-market purchases manually. Spot supplier price spikes and food waste before margins disappear.",
    features: [
      "AI invoice & receipt extraction plus fast manual bill entry",
      "Par-level stock tracking & food-waste spoilage cost logs",
      "Supplier price-spike alerts & automatic posting to live hotel P&L",
    ],
    metric: "+25%",
    metricLabel: "supplier price spikes caught automatically",
    kind: "kitchen",
    screenSrc: "/images/screens/kitchen.png",
    screenUrl: "www.vorwik.com / kitchen",
    screenAlt: "VORWIK Kitchen Management and AI Supplier Bill Scanner with line-item extraction and P&L sync",
  },
  {
    title: "Housekeeping & laundry",
    icon: BedDouble,
    tag: "READY ROOMS. ZERO MISSING LINEN.",
    heading: "A perfectly inspected room, every turnover.",
    description:
      "Connect front desk, housekeeping, maintenance, and outside laundry vendors. Never lose track of room readiness or missing towels.",
    features: [
      "Dirty → Cleaning → Clean → Inspected queue with automatic checkout turnover",
      "Maintenance work orders with Out-of-Order (OOO) room blocking",
      "Linen inventory, WhatsApp vendor laundry dispatch & shortage flags",
    ],
    metric: "4",
    metricLabel: "clear steps from checkout to ready",
    kind: "rooms",
    screenSrc: "/images/screens/housekeeping.png",
    screenUrl: "www.vorwik.com / housekeeping",
    screenAlt: "VORWIK Housekeeping and Maintenance board showing inspected rooms, assignments, and guest recovery tickets",
  },
  {
    title: "Billing, payroll & live P&L",
    icon: ChartNoAxesCombined,
    tag: "A CLEARER PICTURE OF YOUR BOTTOM LINE.",
    heading: "From split guest folios to net operating profit.",
    description:
      "Unify guest folios, corporate AR statements, monthly staff payroll, electricity/water utility bills, and end-of-day Night Audit.",
    features: [
      "Split Window 1 (Guest) & Window 2 (Corporate) folios + legal tax invoice PDFs",
      "Corporate AR aging, Night Audit, Cash Shift Drawer & Accountant CSVs",
      "Staff payroll & utility meter tracking feeding live Net Operating Profit",
    ],
    metric: "Live",
    metricLabel: "net profit — no spreadsheet reconciliation",
    kind: "finance",
    screenSrc: "/images/screens/billing.png",
    screenUrl: "www.vorwik.com / billing",
    screenAlt: "VORWIK Commercial Billing, split guest/corporate folio windows, tax breakdown, and legal tax PDF invoices",
  },
  {
    title: "QR concierge & local partners",
    icon: QrCode,
    tag: "ZERO-APP SERVICE & LOCAL TRANSFERS.",
    heading: "Room service, spa & drivers one scan away.",
    description:
      "Guests scan an in-room QR for upgrades or airport rides, while your trusted local drivers manage pickups via zero-login WhatsApp links.",
    features: [
      "In-room QR menu for dining, spa, late checkout & room requests",
      "WhatsApp driver dispatch & zero-login Driver Magic Links",
      "4-digit guest pickup verification codes & weekly partner payouts",
    ],
    metric: "0",
    metricLabel: "apps for guests or drivers to download",
    kind: "concierge",
    screenSrc: "/images/screens/concierge-mobile.png",
    screenUrl: "www.vorwik.com / room / your-hotel / RM-101",
    screenAlt: "VORWIK In-Room Digital Concierge mobile screen with late check-out, breakfast, transfers, and housekeeping",
    isMobilePrimary: true,
  },
  {
    title: "Multi-property & analytics",
    icon: Building2,
    tag: "GROW YOUR COLLECTION, NOT COMPLEXITY.",
    heading: "One login across every hotel and team role.",
    description:
      "Switch properties seamlessly, track real ADR/RevPAR and channel revenue mix, and lock every module behind 7-role RBAC.",
    features: [
      "Cross-property switching with shared guest VIP memory",
      "Live Occupancy, ADR, RevPAR & booking channel attribution analytics",
      "7-role RBAC, 6-digit email PIN verification/password reset & append-only audit trails",
    ],
    metric: "7",
    metricLabel: "roles with strict property isolation",
    kind: "properties",
    screenSrc: "/images/screens/analytics.png",
    screenUrl: "www.vorwik.com / analytics",
    screenAlt: "VORWIK Reports and Performance Analytics with occupancy, ADR/RevPAR, room-type revenue, and channel mix",
  },
];

export const roles = [
  {
    name: "Owner",
    heading: "The big picture, without the blind spots.",
    permissions: [
      "Live net operating profit, ADR, RevPAR & occupancy",
      "Anti-theft watchdog, cash shift variance & supplier price alerts",
      "Multi-property switching & full append-only audit trail",
    ],
  },
  {
    name: "General Manager",
    heading: "Keep every department moving in harmony.",
    permissions: [
      "Property operations, tape chart & shift handover logbook",
      "In-stay guest recovery alerts & manager-approved AI replies",
      "Automation queues, promotions & room rate control",
    ],
  },
  {
    name: "Front Desk / Reception",
    heading: "Give every arrival your full attention.",
    permissions: [
      "Reservations, tape chart, day-use & 1-click group check-in",
      "AI passport/ID check-in, split folios & cash shift drawers",
      "Guest traces, loan items, lost-and-found & QR concierge queue",
    ],
  },
  {
    name: "Head Housekeeper",
    heading: "Know exactly which room needs attention next.",
    permissions: [
      "Live Dirty → Cleaning → Clean → Inspected queue",
      "Maintenance work orders & Out-of-Order (OOO) blocking",
      "Linen stock counts & WhatsApp laundry batch dispatch",
    ],
  },
  {
    name: "Executive Chef",
    heading: "A kitchen that listens and stays on margin.",
    permissions: [
      "AI menu upload, buffet feedback & live refill/temp alerts",
      "AI supplier bill scanning, par-level stock & food waste logs",
      "Dish popularity leaderboard & price-spike alerts",
    ],
  },
  {
    name: "Accountant",
    heading: "Every dollar traced down to the invoice.",
    permissions: [
      "Split guest/corporate folios & Corporate AR aging PDFs",
      "End-of-day Night Audit, payroll runs & utility meter bills",
      "Financial audit trail & one-click Revenue/Tax CSV exports",
    ],
  },
  {
    name: "Local Driver Partner",
    heading: "Smooth guest transfers with zero app install.",
    permissions: [
      "Assigned transfer details via zero-login magic link",
      "4-digit guest pickup verification code",
      "Live trip completion & transparent weekly payout tracking",
    ],
  },
];

export const faqs: [string, string][] = [
  [
    "Can guests scan feedback, dining, and concierge QRs without downloading an app?",
    "Yes. Everything opens instantly in their phone browser in English, සිංහල, or தமிழ். Guests can submit in-stay alerts, vote on buffet dishes, or request room service without creating an account.",
  ],
  [
    "How do we get started and choose a plan?",
    "Click Talk to Sales (WhatsApp) or submit an enquiry for a live product demo. After confirming your room count and package quote, we issue your single-use sign-in link and guide your first-login hotel configuration step by step.",
  ],
  [
    "Can we migrate room types, rates, and existing OTA bookings?",
    "Yes. Guided property onboarding configures your room types, floors, seasonal rates, and two-way OTA iCal feeds so your calendar stays aligned from day one.",
  ],
  [
    "Does VORWIK replace separate kitchen, payroll, and housekeeping spreadsheets?",
    "Yes. Kitchen supplier bills, food waste, staff salaries, electricity/water utility bills, and partner payouts roll straight into your live hotel P&L alongside connected housekeeping and linen queues.",
  ],
  [
    "How does staff access stay secure across departments?",
    "Seven role-based permission levels restrict every staff member strictly to what they need, backed by 6-digit email PIN verification, tenant isolation, and an append-only audit log.",
  ],
  [
    "Who is behind VORWIK?",
    "VORWIK is founded and maintained by Sachini Gunasekara, a Computer Science and Engineering undergraduate at the University of Moratuwa in Sri Lanka. Instead of anonymous ticket queues, hoteliers have a real, accountable person standing directly behind the platform—personally overseeing onboarding, staff training, and responsive ongoing support.",
  ],
];

/** Illustrative estimate: 70% occupancy, 15% OTA commission, 30% direct shift, 15m saved/room-night. */
export function calculateSavings(rooms: number, rate: number, otaPercent: number) {
  const annualSavings = Math.round(rooms * 365 * 0.7 * rate * (otaPercent / 100) * 0.3 * 0.15);
  const weeklyHours = Math.round(rooms * 0.7 * 7 * 0.25);
  return { annualSavings, weeklyHours };
}
