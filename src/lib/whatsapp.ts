/**
 * 1-Tap WhatsApp Deep-Link Utilities (Zero WhatsApp API, Zero Approvals, $0/month).
 * Opens the hotel staff's existing WhatsApp Web / Mobile app pre-filled with a clean message.
 */

export function normalizeWhatsAppPhone(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/[^\d]/g, "");
  // Sri Lanka convenience: convert 07XXXXXXXX -> 947XXXXXXXX
  if (digits.length === 10 && digits.startsWith("07")) {
    return `94${digits.slice(1)}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const clean = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export const WHATSAPP_MODAL_EVENT = "vorwik:whatsapp-send";

export interface WhatsAppModalPayload {
  phone: string;
  message: string;
  recipientLabel?: string;
}

export function openWhatsAppLink(
  phone: string | null | undefined,
  message: string,
  recipientLabel?: string
): void {
  if (typeof window === "undefined") return;
  const event = new CustomEvent<WhatsAppModalPayload>(WHATSAPP_MODAL_EVENT, {
    cancelable: true,
    detail: {
      phone: (phone || "").trim(),
      message,
      recipientLabel,
    },
  });
  const handled = !window.dispatchEvent(event);
  if (!handled) {
    window.open(buildWhatsAppUrl(phone, message), "_blank", "noopener,noreferrer");
  }
}

export function buildBookingConfirmationMessage(params: {
  propertyName: string;
  guestName: string;
  reservationCode: string;
  roomType: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  currencyCode: string;
  totalAmount: number;
  checkinUrl?: string;
  mapUrl?: string;
}): string {
  const lines = [
    `Hello ${params.guestName},`,
    `Your stay at *${params.propertyName}* is confirmed!`,
    ``,
    `• Booking Ref: *${params.reservationCode}*`,
    `• Room: ${params.roomType} (${params.roomNumber})`,
    `• Check-In: ${params.checkInDate}`,
    `• Check-Out: ${params.checkOutDate}`,
    `• Total: ${params.currencyCode} ${Math.round(params.totalAmount).toLocaleString()}`,
  ];
  if (params.checkinUrl) {
    lines.push(``, `Skip the front-desk queue — complete 30-second Pre-Arrival Check-In here:`, params.checkinUrl);
  }
  if (params.mapUrl) {
    lines.push(``, `Directions: ${params.mapUrl}`);
  }
  lines.push(``, `We look forward to welcoming you!`);
  return lines.join("\n");
}

export function buildPreCheckinMessage(params: {
  propertyName: string;
  guestName: string;
  checkInDate: string;
  checkinUrl: string;
  mapUrl?: string;
}): string {
  const lines = [
    `Hello ${params.guestName},`,
    `We are excited to welcome you to *${params.propertyName}* on ${params.checkInDate}!`,
    ``,
    `Complete your quick Pre-Arrival Registration & ETA on your phone for a 5-second key handover at reception:`,
    params.checkinUrl,
  ];
  if (params.mapUrl) {
    lines.push(``, `Google Maps: ${params.mapUrl}`);
  }
  return lines.join("\n");
}

export function buildCheckoutReviewMessage(params: {
  propertyName: string;
  guestName: string;
  stayUrl?: string;
  googleReviewUrl?: string;
  returningPromoCode?: string;
  propertySlug?: string;
}): string {
  const lines = [
    `Thank you for staying with *${params.propertyName}*, ${params.guestName}!`,
  ];
  if (params.stayUrl) {
    lines.push(``, `Your digital stay receipt & summary: ${params.stayUrl}`);
  }
  if (params.googleReviewUrl) {
    lines.push(``, `If you enjoyed your stay, a 30-second Google review helps our team immensely:`, params.googleReviewUrl);
  }
  if (params.returningPromoCode && params.propertySlug) {
    lines.push(
      ``,
      `Book direct next time with code *${params.returningPromoCode}* for a returning-guest discount:`,
      `https://vorwik.com/book/${params.propertySlug}?promo=${encodeURIComponent(params.returningPromoCode)}`
    );
  }
  return lines.join("\n");
}

export function buildOwnerDailyBriefMessage(params: {
  propertyName: string;
  businessDate: string;
  currencyCode: string;
  occupiedRooms: number;
  totalRooms: number;
  occupancyPct: number;
  todayRevenue: number;
  arrivalsToday: number;
  departuresToday: number;
  oooRooms: number;
  ytdOtaSaved: number;
  watchdogAlerts?: number;
}): string {
  const lines = [
    `*${params.propertyName} — Daily Owner Brief (${params.businessDate})*`,
    ``,
    `• Occupancy: *${params.occupiedRooms}/${params.totalRooms} rooms (${params.occupancyPct.toFixed(1)}%)*`,
    `• Today's Revenue: *${params.currencyCode} ${Math.round(params.todayRevenue).toLocaleString()}*`,
    `• Arrivals / Departures: ${params.arrivalsToday} / ${params.departuresToday}`,
    `• Rooms Out-of-Order: ${params.oooRooms}`,
    `• YTD OTA Commission Saved: *${params.currencyCode} ${Math.round(params.ytdOtaSaved).toLocaleString()}*`,
  ];
  if (typeof params.watchdogAlerts === "number") {
    lines.push(
      params.watchdogAlerts > 0
        ? `• Watchdog Alerts: *${params.watchdogAlerts} item(s) to review*`
        : `• Watchdog Status: All Clear`
    );
  }
  lines.push(``, `Live dashboard: https://vorwik.com/overview`);
  return lines.join("\n");
}

export function buildEmptyRoomRescueMessage(params: {
  propertyName: string;
  startDate: string;
  endDate: string;
  discountPct: number;
  promoCode: string;
  propertySlug: string;
}): string {
  const url = `https://vorwik.com/book/${params.propertySlug}?promo=${encodeURIComponent(params.promoCode)}`;
  return [
    `Special Flash Offer from *${params.propertyName}*!`,
    ``,
    `Enjoy *${params.discountPct}% OFF* direct stays between ${params.startDate} and ${params.endDate}.`,
    `Use code: *${params.promoCode}* (limited rooms available)`,
    ``,
    `Book directly with 0% booking fees:`,
    url,
  ].join("\n");
}

export function buildPartnerRelayMessage(params: {
  guestName: string;
  roomNumber: string;
  itemName: string;
  pickupCode: string;
  pickupDetails?: string;
  driverLink?: string;
}): string {
  const details = params.pickupDetails?.trim() ? `, ${params.pickupDetails.trim()}` : "";
  const linkPart = params.driverLink?.trim() ? `\nTap to Accept / Mark Done: ${params.driverLink.trim()}` : "";
  return `Pickup: ${params.guestName} (${params.roomNumber}), ${params.itemName}${details}. Say code ${params.pickupCode} to the guest. Reply OK.${linkPart}`;
}
