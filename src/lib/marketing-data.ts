export const demoRecipient = "sachinigunasekara2004@gmail.com";

export const plans = [
  {
    name: "Boutique",
    properties: 1,
    rooms: 40,
    description: "For one exceptional hotel.",
    features: [
      "1 property · up to 40 rooms",
      "All core PMS modules",
      "Direct reservations & guest folios",
      "Standard support",
    ],
  },
  {
    name: "Collection",
    properties: 5,
    rooms: 150,
    description: "For a thoughtfully growing collection.",
    features: [
      "Up to 5 properties · 150 rooms",
      "Everything in Boutique",
      "OTA channel synchronization",
      "Cross-property analytics",
    ],
  },
  {
    name: "Enterprise Group",
    properties: null,
    rooms: null,
    description: "For hospitality without limits.",
    features: [
      "Unlimited properties & rooms",
      "Everything in Collection",
      "Custom SLA & dedicated support",
      "Tailored implementation",
    ],
  },
] as const;

export const workflows = [
  {
    title: "Book",
    text: "A direct or OTA reservation locks inventory for [check-in, check-out). Your availability stays consistent across every channel.",
  },
  {
    title: "Assign Room",
    text: "Front desk matches guest preferences with available rooms. Occupancy and cleaning states stay separate, so a vacant room is not mistaken for a ready one.",
  },
  {
    title: "Check In",
    text: "Once the room is inspected, front desk checks the guest in. The reservation, room occupancy, and guest folio update together.",
  },
  {
    title: "Settle Folio",
    text: "Room charges, F&B, VAT, and city tax appear on one itemized folio. Record partial payments and prepare a final invoice before checkout.",
  },
  {
    title: "Auto-Clean & Inspect",
    text: "Checkout automatically marks the room dirty and triggers housekeeping turnover. Cleaning, then inspection, returns it to ready-to-sell inventory.",
  },
] as const;

export function canUsePlan(plan: (typeof plans)[number], properties: number, rooms: number) {
  return (
    (plan.properties === null || properties <= plan.properties) &&
    (plan.rooms === null || rooms <= plan.rooms)
  );
}
