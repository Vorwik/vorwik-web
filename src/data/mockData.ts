export interface Property {
  id: string;
  name: string;
  roomsCount: number;
  city: string;
}

export const PROPERTIES: Property[] = [
  { id: "alder-house", name: "The Alder House", roomsCount: 130, city: "Zurich" },
  { id: "maison-solis", name: "Maison Solis", roomsCount: 64, city: "Geneva" },
  { id: "chalet-bernina", name: "Chalet Bernina", roomsCount: 42, city: "St. Moritz" },
];

export interface Reservation {
  id: string;
  guestName: string;
  guestsLabel: string;
  email: string;
  phone: string;
  roomNumber: string;
  roomType: string;
  datesShort: string;
  datesFull: string;
  nights: number;
  nightlyRate: number;
  taxAmount: number;
  paidAmount: number;
  channel:
    | "Direct"
    | "Walk-In"
    | "Phone"
    | "Website"
    | "Direct Web"
    | "Booking.com"
    | "Airbnb"
    | "Corporate"
    | "Expedia"
    | string;
  paymentStatus: "Paid" | "Deposit" | "Pending" | "Refunded" | "Master Billed" | "Partial" | string;
  bookingStatus:
    | "Pending"
    | "Awaiting payment"
    | "Confirmed"
    | "Checked In"
    | "Checked Out"
    | "Cancelled"
    | "No-Show"
    | string;
  overviewStatus: string;
  checkInDate?: string;
  checkOutDate?: string;
  specialRequests?: string;
  cancellationReason?: string;
  cancellationPolicyName?: string;
  cancellationFeeAmount?: number;
  refundAmount?: number;
  groupCode?: string;
}

export const INITIAL_RESERVATIONS: Reservation[] = [
  {
    id: "VRV-8842",
    guestName: "Claire Beaumont",
    guestsLabel: "2 Adults",
    email: "claire.beaumont@atelier.ch",
    phone: "+41 79 412 88 10",
    roomNumber: "Suite 401",
    roomType: "Harbor Suite",
    datesShort: "Dec 01 – 04",
    datesFull: "Dec 01 – Dec 04",
    nights: 3,
    nightlyRate: 380,
    taxAmount: 100,
    paidAmount: 1240,
    channel: "Direct",
    paymentStatus: "Paid",
    bookingStatus: "Checked In",
    overviewStatus: "Checked In",
  },
  {
    id: "VRV-8841",
    guestName: "Marcus Vance",
    guestsLabel: "1 Adult",
    email: "m.vance@kestrel.io",
    phone: "+44 7700 900412",
    roomNumber: "RM 208",
    roomType: "Deluxe King",
    datesShort: "Dec 01 – 03",
    datesFull: "Dec 01 – Dec 03",
    nights: 2,
    nightlyRate: 250,
    taxAmount: 40,
    paidAmount: 270,
    channel: "Booking.com",
    paymentStatus: "Deposit",
    bookingStatus: "Confirmed",
    overviewStatus: "Arriving Today",
  },
  {
    id: "VRV-8839",
    guestName: "Henrik Lindqvist",
    guestsLabel: "2 Adults",
    email: "h.lindqvist@nordicbio.se",
    phone: "+46 70 318 44 02",
    roomNumber: "RM 312",
    roomType: "Superior Twin",
    datesShort: "Nov 29 – 01",
    datesFull: "Nov 29 – Dec 01",
    nights: 2,
    nightlyRate: 220,
    taxAmount: 40,
    paidAmount: 0,
    channel: "Corporate",
    paymentStatus: "Pending",
    bookingStatus: "Checked In",
    overviewStatus: "Due Out",
  },
  {
    id: "VRV-8836",
    guestName: "Nadia Al-Mansoor",
    guestsLabel: "2 Adults, 1 Child",
    email: "nadia@almansoor.ae",
    phone: "+971 50 882 19 40",
    roomNumber: "RM 405",
    roomType: "Junior Suite",
    datesShort: "Dec 02 – 06",
    datesFull: "Dec 02 – Dec 06",
    nights: 4,
    nightlyRate: 350,
    taxAmount: 120,
    paidAmount: 1520,
    channel: "Direct",
    paymentStatus: "Paid",
    bookingStatus: "Confirmed",
    overviewStatus: "Confirmed",
  },
  {
    id: "VRV-8831",
    guestName: "Soren Kierk",
    guestsLabel: "1 Adult",
    email: "s.kierk@danishdesign.dk",
    phone: "+45 20 91 44 10",
    roomNumber: "RM 104",
    roomType: "Standard Queen",
    datesShort: "Dec 03 – 05",
    datesFull: "Dec 03 – Dec 05",
    nights: 2,
    nightlyRate: 195,
    taxAmount: 30,
    paidAmount: 0,
    channel: "Expedia",
    paymentStatus: "Refunded",
    bookingStatus: "Cancelled",
    overviewStatus: "Confirmed",
  },
];

export interface FrontDeskItem {
  id: string;
  guestName: string;
  meta: string;
  room: string | null;
  roomType: string;
  readiness: "Inspected" | "Cleaning" | "Unassigned" | "Occupied";
  etaOrTime: string;
  balance: number;
  queue: "arrivals" | "departures" | "in-house";
}

export const INITIAL_FRONT_DESK: FrontDeskItem[] = [
  {
    id: "VRV-8841",
    guestName: "Marcus Vance",
    meta: "Booking.com · 2 Nights",
    room: "RM 208",
    roomType: "Deluxe King",
    readiness: "Inspected",
    etaOrTime: "14:00",
    balance: 270,
    queue: "arrivals",
  },
  {
    id: "VRV-8845",
    guestName: "Amina Okafor",
    meta: "Direct · 4 Nights",
    room: null,
    roomType: "Deluxe King",
    readiness: "Unassigned",
    etaOrTime: "15:30",
    balance: 0,
    queue: "arrivals",
  },
  {
    id: "VRV-8848",
    guestName: "Lukas Weber",
    meta: "Corporate · 1 Night",
    room: "RM 114",
    roomType: "Standard Queen",
    readiness: "Cleaning",
    etaOrTime: "16:00",
    balance: 220,
    queue: "arrivals",
  },
  {
    id: "VRV-8839",
    guestName: "Henrik Lindqvist",
    meta: "Corporate · 2 Nights",
    room: "RM 312",
    roomType: "Superior Twin",
    readiness: "Occupied",
    etaOrTime: "11:00",
    balance: 364.5,
    queue: "departures",
  },
  {
    id: "VRV-8827",
    guestName: "Isabelle Moreau",
    meta: "Direct · 3 Nights",
    room: "RM 204",
    roomType: "Deluxe King",
    readiness: "Occupied",
    etaOrTime: "12:00",
    balance: 0,
    queue: "departures",
  },
  {
    id: "VRV-8842",
    guestName: "Claire Beaumont",
    meta: "Direct · 3 Nights",
    room: "Suite 401",
    roomType: "Harbor Suite",
    readiness: "Occupied",
    etaOrTime: "Dec 04",
    balance: 0,
    queue: "in-house",
  },
];

export type OccupancyStatus = "Available" | "Occupied" | "Reserved" | "Out of Order";
export type HousekeepingStatus = "Inspected" | "Clean" | "Dirty" | "Cleaning" | "Maintenance";

export interface Room {
  id: string;
  number: string;
  type: string;
  floor: number;
  details: string;
  occupancy: OccupancyStatus;
  housekeeping: HousekeepingStatus;
  occupantOrNote: string;
  currentReservation?: {
    id: string;
    guest: string;
    dates: string;
  };
}

export const INITIAL_ROOMS: Room[] = [
  {
    id: "401",
    number: "RM 401",
    type: "Harbor Suite",
    floor: 4,
    details: "King Bed · Balcony · 54 m²",
    occupancy: "Occupied",
    housekeeping: "Inspected",
    occupantOrNote: "C. Beaumont",
    currentReservation: {
      id: "VRV-8842",
      guest: "Claire Beaumont",
      dates: "Dec 01 – Dec 04, 2026",
    },
  },
  {
    id: "208",
    number: "RM 208",
    type: "Deluxe King",
    floor: 2,
    details: "King Bed · Courtyard View · 34 m²",
    occupancy: "Reserved",
    housekeeping: "Inspected",
    occupantOrNote: "M. Vance",
    currentReservation: {
      id: "VRV-8841",
      guest: "Marcus Vance",
      dates: "Dec 01 – Dec 03, 2026",
    },
  },
  {
    id: "114",
    number: "RM 114",
    type: "Standard Queen",
    floor: 1,
    details: "Queen Bed · Garden Level · 26 m²",
    occupancy: "Available",
    housekeeping: "Cleaning",
    occupantOrNote: "Elena R.",
  },
  {
    id: "304",
    number: "RM 304",
    type: "Deluxe King",
    floor: 3,
    details: "King Bed · City View · 34 m²",
    occupancy: "Available",
    housekeeping: "Dirty",
    occupantOrNote: "Unassigned",
  },
  {
    id: "215",
    number: "RM 215",
    type: "Superior Twin",
    floor: 2,
    details: "Twin Beds · Quiet Wing · 30 m²",
    occupancy: "Out of Order",
    housekeeping: "Maintenance",
    occupantOrNote: "HVAC Repair",
  },
  {
    id: "312",
    number: "RM 312",
    type: "Superior Twin",
    floor: 3,
    details: "Twin Beds · Terrace · 30 m²",
    occupancy: "Occupied",
    housekeeping: "Inspected",
    occupantOrNote: "H. Lindqvist",
    currentReservation: {
      id: "VRV-8839",
      guest: "Henrik Lindqvist",
      dates: "Nov 29 – Dec 01, 2026",
    },
  },
];

export interface HousekeepingTask {
  id: string;
  room: string;
  roomType: string;
  taskType: string;
  subtitle: string;
  priority: "High" | "Normal" | "Urgent";
  assignedStaff: string | null;
  status: "Cleaning" | "Dirty" | "Maintenance" | "Awaiting Inspection" | "Inspected";
  category: "cleaning" | "inspections" | "maintenance";
}

export const INITIAL_HOUSEKEEPING_TASKS: HousekeepingTask[] = [
  {
    id: "HK-101",
    room: "RM 114",
    roomType: "Standard Queen",
    taskType: "Checkout Turnover",
    subtitle: "Next arrival 16:00",
    priority: "High",
    assignedStaff: "Elena R.",
    status: "Cleaning",
    category: "cleaning",
  },
  {
    id: "HK-102",
    room: "RM 304",
    roomType: "Deluxe King",
    taskType: "Checkout Turnover",
    subtitle: "Floor 3",
    priority: "Normal",
    assignedStaff: null,
    status: "Dirty",
    category: "cleaning",
  },
  {
    id: "HK-103",
    room: "RM 215",
    roomType: "Superior Twin",
    taskType: "HVAC Thermostatic Fault",
    subtitle: "Ticket #MT-109",
    priority: "Urgent",
    assignedStaff: "Marco T.",
    status: "Maintenance",
    category: "maintenance",
  },
  {
    id: "HK-104",
    room: "RM 408",
    roomType: "Junior Suite",
    taskType: "Supervisor Inspection",
    subtitle: "VIP arrival 17:00",
    priority: "High",
    assignedStaff: "Sofia L.",
    status: "Awaiting Inspection",
    category: "inspections",
  },
];

export interface Guest {
  id: string;
  initials: string;
  name: string;
  tier?: "VIP" | "Corporate" | "First-Time" | "Returning" | string;
  location: string;
  status: "In-House" | "Upcoming" | "Past Guest" | string;
  email: string;
  phone: string;
  stays: number;
  lastVisit: string;
  lifetimeSpend: number;
  preferences: string[];
  staffNote: string;
  recentStays: { ref: string; date: string; amount: string; paid: boolean }[];
  idType?: string;
  idNumber?: string;
  nationality?: string;
  address?: string;
  dateOfBirth?: string;
  gender?: string;
  companyName?: string;
  emergencyContact?: string;
  vehiclePlate?: string;
  marketingOptIn?: boolean;
  vipFlag?: boolean;
  doNotRent?: boolean;
  dnrReason?: string;
  blacklistedAt?: string | null;
  blacklistedBy?: string;
}

export const INITIAL_GUESTS: Guest[] = [
  {
    id: "G-001",
    initials: "CB",
    name: "Claire Beaumont",
    tier: "VIP",
    location: "Zurich, Switzerland · VIP Tier",
    status: "In-House",
    email: "claire.beaumont@atelier.ch",
    phone: "+41 79 412 88 10",
    stays: 7,
    lastVisit: "Dec 01, 2026",
    lifetimeSpend: 8940,
    preferences: ["High Floor", "Hypoallergenic Pillows", "Quiet Wing"],
    staffNote: "Prefers Suite 401 when available; early espresso service at 07:30.",
    recentStays: [
      { ref: "VRV-8842", date: "Dec 01", amount: "$1,240.00 Paid", paid: true },
      { ref: "VRV-8104", date: "Sep 12", amount: "$1,520.00 Paid", paid: true },
    ],
  },
  {
    id: "G-002",
    initials: "HL",
    name: "Henrik Lindqvist",
    tier: "Corporate",
    location: "Stockholm, Sweden · Corporate",
    status: "In-House",
    email: "h.lindqvist@nordicbio.se",
    phone: "+46 70 318 44 02",
    stays: 4,
    lastVisit: "Nov 29, 2026",
    lifetimeSpend: 3620,
    preferences: ["Workspace Desk", "Late Checkout", "Express Billing"],
    staffNote: "Direct invoice to NordicBio AB when requested; prefers quiet courtyard.",
    recentStays: [
      { ref: "VRV-8839", date: "Nov 29", amount: "$614.50 Open", paid: false },
      { ref: "VRV-7920", date: "Aug 18", amount: "$980.00 Paid", paid: true },
    ],
  },
  {
    id: "G-003",
    initials: "NA",
    name: "Nadia Al-Mansoor",
    tier: "VIP",
    location: "Dubai, UAE · VIP Tier",
    status: "Upcoming",
    email: "nadia@almansoor.ae",
    phone: "+971 50 882 19 40",
    stays: 3,
    lastVisit: "Oct 14, 2026",
    lifetimeSpend: 4180,
    preferences: ["Adjoining Room", "Airport Transfer", "Still Water"],
    staffNote: "Travelling with family on Dec 02 arrival; prepare extra crib in RM 405.",
    recentStays: [
      { ref: "VRV-8836", date: "Dec 02", amount: "$1,520.00 Paid", paid: true },
      { ref: "VRV-8291", date: "Oct 14", amount: "$1,340.00 Paid", paid: true },
    ],
  },
  {
    id: "G-004",
    initials: "MV",
    name: "Marcus Vance",
    tier: "First-Time",
    location: "London, UK · First-Time",
    status: "Upcoming",
    email: "m.vance@kestrel.io",
    phone: "+44 7700 900412",
    stays: 1,
    lastVisit: "Dec 01, 2026",
    lifetimeSpend: 540,
    preferences: ["King Bed", "Early Check-In"],
    staffNote: "Arriving from Zurich Airport at 14:00; 50% deposit received via Booking.com.",
    recentStays: [
      { ref: "VRV-8841", date: "Dec 01", amount: "$270.00 Deposit", paid: false },
    ],
  },
];

export interface FolioCharge {
  label: string;
  amount: number;
  isCredit?: boolean;
}

export interface Folio {
  id: string;
  reservationId: string;
  guestName: string;
  roomLabel: string;
  stayDates: string;
  total: number;
  balance: number;
  status: "Open" | "Settled" | "Deposit";
  charges: FolioCharge[];
}

export const INITIAL_FOLIOS: Folio[] = [
  {
    id: "FOL-4012",
    reservationId: "VRV-8839",
    guestName: "Henrik Lindqvist",
    roomLabel: "RM 312",
    stayDates: "Nov 29 – Dec 01, 2026",
    total: 614.5,
    balance: 364.5,
    status: "Open",
    charges: [
      { label: "Room Rate (2 × $240.00)", amount: 480.0 },
      { label: "F&B — Dining & Espresso Bar", amount: 76.0 },
      { label: "Laundry & Pressing Service", amount: 24.0 },
      { label: "VAT & City Hospitality Tax", amount: 34.5 },
      { label: "Deposit Applied (Visa ••4812)", amount: -250.0, isCredit: true },
    ],
  },
  {
    id: "FOL-4011",
    reservationId: "VRV-8842",
    guestName: "Claire Beaumont",
    roomLabel: "Suite 401",
    stayDates: "Dec 01 – Dec 04, 2026",
    total: 1240.0,
    balance: 0.0,
    status: "Settled",
    charges: [
      { label: "Room Rate (3 × $380.00)", amount: 1140.0 },
      { label: "VAT & City Hospitality Tax", amount: 100.0 },
      { label: "Card Payment (Amex ••9021)", amount: -1240.0, isCredit: true },
    ],
  },
  {
    id: "FOL-4009",
    reservationId: "VRV-8841",
    guestName: "Marcus Vance",
    roomLabel: "RM 208",
    stayDates: "Dec 01 – Dec 03, 2026",
    total: 540.0,
    balance: 270.0,
    status: "Deposit",
    charges: [
      { label: "Room Rate (2 × $250.00)", amount: 500.0 },
      { label: "VAT & City Hospitality Tax", amount: 40.0 },
      { label: "Deposit Applied (MC ••3319)", amount: -270.0, isCredit: true },
    ],
  },
];

export type StaffRole =
  | "Owner"
  | "Administrator"
  | "Manager"
  | "Receptionist"
  | "Housekeeping"
  | "Accountant";

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  properties: string;
  lastActive: string;
  status: "Active" | "Invited";
}

export const INITIAL_STAFF: StaffMember[] = [
  {
    id: "ST-01",
    name: "Henrik Vorvik",
    email: "henrik@vorvik.ch",
    role: "Owner",
    properties: "All Properties (3)",
    lastActive: "Just now",
    status: "Active",
  },
  {
    id: "ST-02",
    name: "Elena Rostova",
    email: "elena.r@alderhouse.ch",
    role: "Manager",
    properties: "The Alder House",
    lastActive: "2m ago",
    status: "Active",
  },
  {
    id: "ST-03",
    name: "Sofia Lind",
    email: "sofia.l@alderhouse.ch",
    role: "Receptionist",
    properties: "The Alder House",
    lastActive: "12m ago",
    status: "Active",
  },
  {
    id: "ST-04",
    name: "Marco Totti",
    email: "marco.t@alderhouse.ch",
    role: "Housekeeping",
    properties: "The Alder House",
    lastActive: "28m ago",
    status: "Active",
  },
  {
    id: "ST-05",
    name: "Daniel Chen",
    email: "d.chen@vorvik.ch",
    role: "Accountant",
    properties: "All Properties (3)",
    lastActive: "1h ago",
    status: "Active",
  },
];
