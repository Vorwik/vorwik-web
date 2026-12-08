/**
 * Local Peak & Hospitality Holiday Pricing Radar (2026-2027).
 * Deterministic calendar covering Sri Lanka Poya Days, Avurudu, Esala Perahera,
 * December Peak + Global Hospitality Peak Dates (zero external APIs).
 */

export interface PeakHolidayEvent {
  date: string; // YYYY-MM-DD
  endDate?: string; // inclusive YYYY-MM-DD for multi-day peak windows
  name: string;
  region: "LK" | "GLOBAL";
  suggestedUpliftPct: number;
  tag: string;
}

const PEAK_EVENTS: PeakHolidayEvent[] = [
  // 2026 Sri Lanka & Global Hospitality Peaks
  { date: "2026-01-03", name: "Duruthu Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-02-01", name: "Navam Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-02-04", name: "Sri Lanka Independence Day", region: "LK", suggestedUpliftPct: 20, tag: "Holiday" },
  { date: "2026-02-14", name: "Valentine's Weekend Peak", region: "GLOBAL", suggestedUpliftPct: 25, tag: "Peak" },
  { date: "2026-03-02", name: "Medin Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-04-01", name: "Bak Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-04-03", endDate: "2026-04-05", name: "Easter Long Weekend", region: "GLOBAL", suggestedUpliftPct: 25, tag: "Peak" },
  { date: "2026-04-12", endDate: "2026-04-16", name: "Sinhala & Tamil New Year (Avurudu)", region: "LK", suggestedUpliftPct: 35, tag: "Avurudu" },
  { date: "2026-05-01", endDate: "2026-05-03", name: "Vesak Full Moon Poya & May Day", region: "LK", suggestedUpliftPct: 30, tag: "Vesak" },
  { date: "2026-05-30", name: "Adhi Poson Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-06-29", name: "Poson Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-07-29", name: "Esala Full Moon Poya", region: "LK", suggestedUpliftPct: 25, tag: "Poya" },
  { date: "2026-08-18", endDate: "2026-08-28", name: "Kandy Esala Perahera Season", region: "LK", suggestedUpliftPct: 35, tag: "Perahera" },
  { date: "2026-09-26", name: "Binara Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-10-25", name: "Vap Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-11-08", name: "Deepavali Festival", region: "LK", suggestedUpliftPct: 20, tag: "Festival" },
  { date: "2026-11-24", name: "Il Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2026-12-20", endDate: "2027-01-05", name: "Christmas & New Year Peak Season", region: "GLOBAL", suggestedUpliftPct: 40, tag: "Peak" },
  { date: "2026-12-23", name: "Unduvap Full Moon Poya", region: "LK", suggestedUpliftPct: 30, tag: "Poya" },

  // 2027 Sri Lanka & Global Hospitality Peaks
  { date: "2027-01-22", name: "Duruthu Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2027-02-04", name: "Sri Lanka Independence Day", region: "LK", suggestedUpliftPct: 20, tag: "Holiday" },
  { date: "2027-02-14", name: "Valentine's Peak", region: "GLOBAL", suggestedUpliftPct: 25, tag: "Peak" },
  { date: "2027-02-20", name: "Navam Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2027-03-22", name: "Medin Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2027-03-26", endDate: "2027-03-28", name: "Easter Long Weekend", region: "GLOBAL", suggestedUpliftPct: 25, tag: "Peak" },
  { date: "2027-04-13", endDate: "2027-04-16", name: "Sinhala & Tamil New Year (Avurudu)", region: "LK", suggestedUpliftPct: 35, tag: "Avurudu" },
  { date: "2027-04-20", name: "Bak Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2027-05-20", endDate: "2027-05-21", name: "Vesak Full Moon Poya", region: "LK", suggestedUpliftPct: 30, tag: "Vesak" },
  { date: "2027-06-18", name: "Poson Full Moon Poya", region: "LK", suggestedUpliftPct: 20, tag: "Poya" },
  { date: "2027-07-18", name: "Esala Full Moon Poya", region: "LK", suggestedUpliftPct: 25, tag: "Poya" },
  { date: "2027-08-08", endDate: "2027-08-18", name: "Kandy Esala Perahera Season", region: "LK", suggestedUpliftPct: 35, tag: "Perahera" },
  { date: "2027-12-20", endDate: "2027-12-31", name: "Christmas & New Year Peak Season", region: "GLOBAL", suggestedUpliftPct: 40, tag: "Peak" },
];

function isSriLankaContext(country?: string, currencyCode?: string): boolean {
  const c = (country || "").toLowerCase();
  const cur = (currencyCode || "").toUpperCase();
  return !c || c.includes("sri lanka") || c === "lk" || cur === "LKR";
}

export function getPeakHolidayForDate(
  isoDate: string,
  country?: string,
  currencyCode?: string
): PeakHolidayEvent | null {
  const includeLk = isSriLankaContext(country, currencyCode);
  for (const ev of PEAK_EVENTS) {
    if (ev.region === "LK" && !includeLk) continue;
    const end = ev.endDate || ev.date;
    if (isoDate >= ev.date && isoDate <= end) {
      return ev;
    }
  }
  return null;
}

export function getUpcomingPeakHolidays(
  fromIsoDate: string,
  withinDays = 90,
  country?: string,
  currencyCode?: string
): PeakHolidayEvent[] {
  const includeLk = isSriLankaContext(country, currencyCode);
  const start = new Date(`${fromIsoDate}T00:00:00`);
  const limit = new Date(start.getTime() + withinDays * 86400000).toISOString().slice(0, 10);
  return PEAK_EVENTS.filter((ev) => {
    if (ev.region === "LK" && !includeLk) return false;
    const end = ev.endDate || ev.date;
    return end >= fromIsoDate && ev.date <= limit;
  }).slice(0, 6);
}
