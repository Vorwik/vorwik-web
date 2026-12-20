import { dispatchUpgradeBanner } from "@/components/PlanUpgradeBanner";

export class PlanUpgradeRequiredError extends Error {
  readonly isUpgradePrompt = true;
  constructor(message: string) {
    super(message);
    this.name = "PlanUpgradeRequiredError";
  }
}

export function isPlanUpgradeError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === "object" &&
      ("isUpgradePrompt" in err || (err instanceof Error && err.name === "PlanUpgradeRequiredError"))
  );
}

export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:8080/api/v1";
    }
    return "https://api.vorwik.com/api/v1";
  }
  return process.env.NODE_ENV === "production"
    ? "https://api.vorwik.com/api/v1"
    : "http://localhost:8080/api/v1";
}

export const API_BASE_URL = getApiBaseUrl();

export interface OrgEntitlements {
  organizationId: string;
  packageCode: string;
  packageName: string;
  effectivePackageCode: string;
  status: "Trial" | "Active" | "Past Due" | "Suspended" | string;
  trialExpired: boolean;
  trialEndsAt: string | null;
  trialDaysLeft?: number | null;
  currentPeriodEnd: string | null;
  monthlyPriceUsd: number;
  maxProperties: number;
  maxRooms: number;
  maxStaff: number;
  features: Record<string, boolean>;
}

export interface OrgMembership {
  organizationId: string;
  organizationName: string;
  hotelSlug: string;
  staffCode: string;
  role: string;
  privilegeKeys: string[];
  extraPermissions: string[];
  propertyIds: string[];
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  organization_id: string;
  property_ids?: string[];
  permissions?: string[];
  privilegeKeys?: string[];
  staff_code?: string | null;
  is_kiosk?: boolean;
  is_demo_sandbox?: boolean;
  is_superadmin?: boolean;
  totpEnabled?: boolean;
  idleLogoutMinutes?: number;
  mfaSetupRecommended?: boolean;
}

export interface LiveProperty {
  uuid: string;
  id: string; // slug
  slug: string;
  name: string;
  legalName: string;
  taxId: string;
  address: string;
  roomsCount: number;
  city: string;
  country: string;
  timezone: string;
  checkInTime: string;
  checkOutTime: string;
  currency: string;
  currencyCode: string;
  taxMode: "exclusive" | "inclusive";
  vatRate: string;
  taxRatePct: number;
  serviceChargePct: number;
  cityTax: string;
  businessDate: string;
  channelSync: boolean;
  autoAssignHk: boolean;
  bookingEnabled: boolean;
  onboardingCompleted: boolean;
  otaCommissionPct?: number;
  ownerPhone?: string;
  googleReviewUrl?: string;
  mapUrl?: string;
  returningPromoCode?: string;
  earlyCheckinFeeType?: "percent_nightly" | "flat" | "none" | string;
  earlyCheckinFeeValue?: number;
  lateCheckoutFeeType?: "percent_nightly" | "flat" | "none" | string;
  lateCheckoutFeeValue?: number;
  lateCheckoutCutoffTime?: string;
}

let inMemoryAccessToken: string | null = null;
let inMemoryOrgId: string | null = null;
let inMemoryPropertyId: string | null = null;

const SESSION_HINT_KEY = "vorwik_has_session";

export function hasStoredSessionHint(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

export function setAuthSession(token: string | null, orgId: string | null) {
  inMemoryAccessToken = token;
  inMemoryOrgId = orgId;
  if (typeof window !== "undefined") {
    try {
      if (token) {
        window.localStorage.setItem(SESSION_HINT_KEY, "1");
      } else {
        window.localStorage.removeItem(SESSION_HINT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  if (!token) {
    inMemoryPropertyId = null;
  }
}

export function setActivePropertyHeader(propertyUuid: string | null) {
  inMemoryPropertyId = propertyUuid;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function tryRefreshAccessToken(): Promise<boolean> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data.access_token) {
      setAuthSession(data.access_token, data.user?.organization_id ?? null);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { idempotent?: boolean; propertyId?: string } = {}
): Promise<T> {
  const { idempotent, propertyId, headers: customHeaders, ...rest } = options;

  const buildHeaders = () => {
    const h = new Headers(customHeaders);
    if (!h.has("Content-Type") && rest.body) {
      h.set("Content-Type", "application/json");
    }
    if (inMemoryAccessToken) {
      h.set("Authorization", `Bearer ${inMemoryAccessToken}`);
    }
    if (inMemoryOrgId) {
      h.set("X-Organization-ID", inMemoryOrgId);
    }
    const targetProp = propertyId ?? inMemoryPropertyId;
    if (targetProp) {
      h.set("X-Property-ID", targetProp);
    }
    if (idempotent && !h.has("Idempotency-Key")) {
      h.set("Idempotency-Key", createIdempotencyKey());
    }
    return h;
  };

  let res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...rest,
    headers: buildHeaders(),
    credentials: "include",
  });

  if (
    res.status === 401 &&
    path !== "/auth/login" &&
    path !== "/auth/kiosk-login" &&
    path !== "/auth/2fa/verify-login" &&
    path !== "/auth/refresh" &&
    path !== "/auth/signup-hotel" &&
    path !== "/auth/accept-invite"
  ) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      res = await fetch(`${getApiBaseUrl()}${path}`, {
        ...rest,
        headers: buildHeaders(),
        credentials: "include",
      });
    }
  }

  if (!res.ok) {
    let message = res.statusText;
    try {
      const payload = await res.json();
      if (typeof payload?.detail === "string") {
        message = payload.detail;
      } else if (Array.isArray(payload?.detail) && payload.detail[0]?.msg) {
        message = payload.detail[0].msg;
      } else {
        message = JSON.stringify(payload);
      }
    } catch {
      const txt = await res.text().catch(() => "");
      if (txt) message = txt;
    }
    if (res.status === 402) {
      const lower = (message || "").toLowerCase();
      const tier =
        lower.includes("property") || lower.includes("multi-property") || lower.includes("enterprise")
          ? "enterprise"
          : "pro";
      dispatchUpgradeBanner({
        featureLabel: "VORWIK Premium Capabilities",
        tier,
        description: message,
      });
      throw new PlanUpgradeRequiredError(message || "Upgrade required");
    }
    throw new Error(message || `HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}
