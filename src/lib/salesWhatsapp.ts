import { API_BASE_URL } from "@/lib/api";

export interface SalesWhatsappConfig {
  whatsappNumber: string;
  defaultPrompt: string;
}

const FALLBACK_CONFIG: SalesWhatsappConfig = {
  whatsappNumber: "+94770000000",
  defaultPrompt:
    "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
};

let cachedConfig: SalesWhatsappConfig | null = null;
let cachedAt = 0;

export function invalidateSalesConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

export async function fetchSalesConfig(force = false): Promise<SalesWhatsappConfig> {
  if (!force && cachedConfig && Date.now() - cachedAt < 60_000) {
    return cachedConfig;
  }
  try {
    const res = await fetch(`${API_BASE_URL}/public/sales-config`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      cachedConfig = {
        whatsappNumber: String(data.whatsappNumber || FALLBACK_CONFIG.whatsappNumber),
        defaultPrompt: String(data.defaultPrompt || FALLBACK_CONFIG.defaultPrompt),
      };
      cachedAt = Date.now();
      return cachedConfig;
    }
  } catch {
    // ignore network errors and fall back cleanly
  }
  return cachedConfig || FALLBACK_CONFIG;
}

export function buildSalesWhatsappUrl(
  config: SalesWhatsappConfig,
  opts?: {
    packageName?: string;
    hotelName?: string;
    roomsCount?: string | number;
    visitorName?: string;
    notes?: string;
  }
): string {
  const digits = (config.whatsappNumber || "").replace(/\D+/g, "");
  let text = config.defaultPrompt || FALLBACK_CONFIG.defaultPrompt;
  text = text
    .replaceAll("{package}", opts?.packageName?.trim() || "Pro")
    .replaceAll("{hotel}", opts?.hotelName?.trim() || "my hotel")
    .replaceAll("{rooms}", String(opts?.roomsCount || "20"));

  const extras: string[] = [];
  if (opts?.visitorName?.trim()) extras.push(`Name: ${opts.visitorName.trim()}`);
  if (opts?.notes?.trim()) extras.push(`Notes: ${opts.notes.trim()}`);
  if (extras.length > 0) {
    text = `${text}\n\n${extras.join("\n")}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
