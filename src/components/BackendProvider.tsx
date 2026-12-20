"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  API_BASE_URL,
  apiFetch,
  hasStoredSessionHint,
  setActivePropertyHeader,
  setAuthSession,
  type AuthUser,
  type LiveProperty,
  type OrgEntitlements,
  type OrgMembership,
} from "@/lib/api";
import { subscribeRoomStatusSync } from "@/lib/roomStatus";

const PUBLIC_MARKETING_EXACT = new Set([
  "/",
  "/about",
  "/features",
  "/modules",
  "/architecture",
  "/pricing",
  "/security",
  "/onboarding-process",
  "/contact",
  "/quotation-template",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/data-policy",
  "/signup",
]);

const PUBLIC_MARKETING_PREFIXES = [
  "/hotel/",
  "/book/",
  "/pulse/",
  "/feedback/",
  "/dining-vote/",
  "/room/",
  "/checkin/",
  "/stay/",
  "/driver/",
  "/fnb/qr/",
];

function isPublicSeoRoute(pathname: string): boolean {
  if (PUBLIC_MARKETING_EXACT.has(pathname)) return true;
  return PUBLIC_MARKETING_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export type BackendStatus = "connecting" | "live" | "unauthenticated";

export class MfaRequiredError extends Error {
  readonly mfaChallengeToken: string;
  readonly email: string;
  constructor(mfaChallengeToken: string, email: string) {
    super("Two-factor authentication code required");
    this.name = "MfaRequiredError";
    this.mfaChallengeToken = mfaChallengeToken;
    this.email = email;
  }
}

export interface SetupHotelInput {
  hotel_name: string;
  legal_name?: string;
  city: string;
  country?: string;
  address?: string;
  tax_id?: string;
  currency_code: string;
  tax_mode: "exclusive" | "inclusive";
  tax_rate_pct: number;
  service_charge_pct?: number;
  check_in_time?: string;
  check_out_time?: string;
  timezone?: string;
}

export type SignupHotelInput = SetupHotelInput & {
  full_name: string;
  email: string;
  password: string;
};

interface BackendContextValue {
  status: BackendStatus;
  apiBaseUrl: string;
  user: AuthUser | null;
  properties: LiveProperty[];
  propertiesReady: boolean;
  activeProperty: LiveProperty | null;
  entitlements: OrgEntitlements | null;
  memberships: OrgMembership[];
  isSuperadmin: boolean;
  impersonatingHotel: string | null;
  selectProperty: (prop: LiveProperty) => void;
  reloadProperties: () => Promise<LiveProperty[]>;
  reloadEntitlements: () => Promise<OrgEntitlements | null>;
  hasPermission: (permission: string) => boolean;
  hasFeature: (featureKey: string) => boolean;
  login: (email: string, password: string, setupToken?: string) => Promise<AuthUser>;
  verify2faLogin: (mfaChallengeToken: string, code: string) => Promise<AuthUser>;
  kioskLogin: (hotelCode: string, staffCode: string, pin: string) => Promise<AuthUser>;
  patchCurrentUser: (patch: Partial<AuthUser>) => void;
  switchOrganization: (organizationId: string) => Promise<AuthUser>;
  signupPerson: (fullName: string, email: string, password: string) => Promise<{ email: string; message: string }>;
  verifyEmailPin: (email: string, pin: string) => Promise<{ user: AuthUser; needsHotelSetup: boolean }>;
  resendVerificationPin: (email: string) => Promise<void>;
  setupHotel: (input: SetupHotelInput) => Promise<LiveProperty>;
  requestPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (email: string, pin: string, newPassword: string) => Promise<void>;
  signupHotel: (input: SignupHotelInput) => Promise<AuthUser>;
  acceptInvite: (token: string, password?: string, fullName?: string) => Promise<AuthUser>;
  impersonateTenant: (orgId: string) => Promise<void>;
  exitImpersonation: () => void;
  logout: () => Promise<void>;
}

const BackendContext = createContext<BackendContextValue>({
  status: "connecting",
  apiBaseUrl: API_BASE_URL,
  user: null,
  properties: [],
  propertiesReady: false,
  activeProperty: null,
  entitlements: null,
  memberships: [],
  isSuperadmin: false,
  impersonatingHotel: null,
  selectProperty: () => {},
  reloadProperties: async () => [],
  reloadEntitlements: async () => null,
  hasPermission: () => false,
  hasFeature: () => true,
  login: async () => {
    throw new Error("BackendProvider missing");
  },
  verify2faLogin: async () => {
    throw new Error("BackendProvider missing");
  },
  kioskLogin: async () => {
    throw new Error("BackendProvider missing");
  },
  patchCurrentUser: () => {},
  switchOrganization: async () => {
    throw new Error("BackendProvider missing");
  },
  signupPerson: async () => {
    throw new Error("BackendProvider missing");
  },
  verifyEmailPin: async () => {
    throw new Error("BackendProvider missing");
  },
  resendVerificationPin: async () => {},
  setupHotel: async () => {
    throw new Error("BackendProvider missing");
  },
  requestPasswordReset: async () => {},
  confirmPasswordReset: async () => {},
  signupHotel: async () => {
    throw new Error("BackendProvider missing");
  },
  acceptInvite: async () => {
    throw new Error("BackendProvider missing");
  },
  impersonateTenant: async () => {},
  exitImpersonation: () => {},
  logout: async () => {},
});

export function useBackend() {
  return useContext(BackendContext);
}

export function BackendProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<BackendStatus>("connecting");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [properties, setProperties] = useState<LiveProperty[]>([]);
  const [propertiesReady, setPropertiesReady] = useState(false);
  const [activeProperty, setActiveProperty] = useState<LiveProperty | null>(null);
  const [entitlements, setEntitlements] = useState<OrgEntitlements | null>(null);
  const [memberships, setMemberships] = useState<OrgMembership[]>([]);
  const [impersonatingHotel, setImpersonatingHotel] = useState<string | null>(null);

  const reloadEntitlements = useCallback(async (): Promise<OrgEntitlements | null> => {
    try {
      const res = await apiFetch<{ entitlements: OrgEntitlements }>("/billing-plan/me");
      setEntitlements(res.entitlements);
      return res.entitlements;
    } catch {
      return null;
    }
  }, []);

  const selectProperty = useCallback((prop: LiveProperty) => {
    setActiveProperty(prop);
    setActivePropertyHeader(prop.uuid);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem("vorvik_active_property", prop.uuid);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const reloadProperties = useCallback(async (): Promise<LiveProperty[]> => {
    try {
      const list = await apiFetch<LiveProperty[]>("/properties");
      setProperties(list);
      setActiveProperty((prev) => {
        const storedId =
          typeof window !== "undefined"
            ? window.sessionStorage.getItem("vorvik_active_property")
            : null;
        const match =
          list.find((p) => p.uuid === prev?.uuid) ??
          list.find((p) => p.uuid === storedId) ??
          list[0] ??
          null;
        setActivePropertyHeader(match?.uuid ?? null);
        return match;
      });
      setPropertiesReady(true);
      return list;
    } catch {
      setPropertiesReady(true);
      return [];
    }
  }, []);

  useEffect(() => {
    let active = true;
    const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
    if (isPublicSeoRoute(pathname) && !hasStoredSessionHint()) {
      setStatus("unauthenticated");
      return () => {
        active = false;
      };
    }

    fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    })
      .then(async (res) => {
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          setAuthSession(data.access_token, data.user?.organization_id ?? null);
          setUser(data.user ?? null);
          setMemberships(Array.isArray(data.memberships) ? data.memberships : []);
          setStatus("live");
          await Promise.all([reloadProperties(), reloadEntitlements()]);
        } else {
          setAuthSession(null, null);
          setStatus("unauthenticated");
        }
      })
      .catch(() => {
        if (active) setStatus("unauthenticated");
      });

    return () => {
      active = false;
    };
  }, [reloadProperties, reloadEntitlements]);

  const login = useCallback(
    async (email: string, password: string, setupToken?: string) => {
      const data = await apiFetch<{
        mfaRequired?: boolean;
        mfaChallengeToken?: string;
        email?: string;
        access_token?: string;
        user?: AuthUser;
        memberships?: OrgMembership[];
      }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          setup_token: setupToken || undefined,
        }),
      });
      if (data.mfaRequired && data.mfaChallengeToken) {
        throw new MfaRequiredError(data.mfaChallengeToken, data.email || email);
      }
      if (!data.access_token || !data.user) {
        throw new Error("Unexpected login response from authentication service");
      }
      setAuthSession(data.access_token, data.user.organization_id);
      setUser(data.user);
      setMemberships(Array.isArray(data.memberships) ? data.memberships : []);
      setStatus("live");
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return data.user;
    },
    [reloadProperties, reloadEntitlements]
  );

  const verify2faLogin = useCallback(
    async (mfaChallengeToken: string, code: string) => {
      const data = await apiFetch<{
        access_token: string;
        user: AuthUser;
        memberships?: OrgMembership[];
        entitlements?: OrgEntitlements;
      }>("/auth/2fa/verify-login", {
        method: "POST",
        body: JSON.stringify({ mfaChallengeToken, code }),
      });
      setAuthSession(data.access_token, data.user.organization_id);
      setUser(data.user);
      setMemberships(Array.isArray(data.memberships) ? data.memberships : []);
      if (data.entitlements) setEntitlements(data.entitlements);
      setStatus("live");
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return data.user;
    },
    [reloadProperties, reloadEntitlements]
  );

  const patchCurrentUser = useCallback((patch: Partial<AuthUser>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const kioskLogin = useCallback(
    async (hotelCode: string, staffCode: string, pin: string) => {
      const data = await apiFetch<{
        access_token: string;
        user: AuthUser;
        memberships?: OrgMembership[];
        entitlements?: OrgEntitlements;
      }>("/auth/kiosk-login", {
        method: "POST",
        body: JSON.stringify({ hotelCode, staffCode, pin }),
      });
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("vorwik_active_property");
      }
      setAuthSession(data.access_token, data.user.organization_id);
      setUser(data.user);
      setMemberships(Array.isArray(data.memberships) ? data.memberships : []);
      if (data.entitlements) setEntitlements(data.entitlements);
      setStatus("live");
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return data.user;
    },
    [reloadProperties, reloadEntitlements]
  );

  const switchOrganization = useCallback(
    async (organizationId: string) => {
      const data = await apiFetch<{
        access_token: string;
        user: AuthUser;
        memberships?: OrgMembership[];
        entitlements?: OrgEntitlements;
      }>("/auth/switch-org", {
        method: "POST",
        body: JSON.stringify({ organizationId }),
      });
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("vorwik_active_property");
      }
      setAuthSession(data.access_token, data.user.organization_id);
      setActiveProperty(null);
      setActivePropertyHeader(null);
      setUser(data.user);
      setMemberships(Array.isArray(data.memberships) ? data.memberships : []);
      if (data.entitlements) setEntitlements(data.entitlements);
      setStatus("live");
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return data.user;
    },
    [reloadProperties, reloadEntitlements]
  );

  const signupPerson = useCallback(async (full_name: string, email: string, password: string) => {
    return apiFetch<{ email: string; message: string }>("/auth/signup-person", {
      method: "POST",
      body: JSON.stringify({ full_name, email, password }),
    });
  }, []);

  const resendVerificationPin = useCallback(async (email: string) => {
    await apiFetch("/auth/resend-verification-pin", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }, []);

  const verifyEmailPin = useCallback(
    async (email: string, pin: string) => {
      const data = await apiFetch<{
        access_token: string;
        needsHotelSetup: boolean;
        user: AuthUser;
        entitlements?: OrgEntitlements;
      }>("/auth/verify-email-pin", {
        method: "POST",
        body: JSON.stringify({ email, pin }),
      });
      setAuthSession(data.access_token, data.user.organization_id);
      setUser(data.user);
      if (data.entitlements) setEntitlements(data.entitlements);
      setStatus("live");
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return { user: data.user, needsHotelSetup: Boolean(data.needsHotelSetup) };
    },
    [reloadProperties, reloadEntitlements]
  );

  const setupHotel = useCallback(
    async (input: SetupHotelInput) => {
      const data = await apiFetch<{ property: LiveProperty; entitlements?: OrgEntitlements }>("/auth/setup-hotel", {
        method: "POST",
        body: JSON.stringify(input),
      });
      if (data.entitlements) setEntitlements(data.entitlements);
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return data.property;
    },
    [reloadProperties, reloadEntitlements]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    await apiFetch("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }, []);

  const confirmPasswordReset = useCallback(async (email: string, pin: string, new_password: string) => {
    await apiFetch("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ email, pin, new_password }),
    });
  }, []);

  const signupHotel = useCallback(
    async (input: SignupHotelInput) => {
      const data = await apiFetch<{
        access_token: string;
        user: AuthUser;
        entitlements?: OrgEntitlements;
      }>("/auth/signup-hotel", {
        method: "POST",
        body: JSON.stringify(input),
      });
      setAuthSession(data.access_token, data.user.organization_id);
      setUser(data.user);
      if (data.entitlements) {
        setEntitlements(data.entitlements);
      }
      setStatus("live");
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return data.user;
    },
    [reloadProperties, reloadEntitlements]
  );

  const acceptInvite = useCallback(
    async (token: string, password?: string, fullName?: string) => {
      const data = await apiFetch<{
        access_token: string;
        user: AuthUser;
        memberships?: OrgMembership[];
      }>("/auth/accept-invite", {
        method: "POST",
        body: JSON.stringify({
          token,
          password: password || undefined,
          full_name: fullName || undefined,
        }),
      });
      setAuthSession(data.access_token, data.user.organization_id);
      setUser(data.user);
      setMemberships(Array.isArray(data.memberships) ? data.memberships : []);
      setStatus("live");
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return data.user;
    },
    [reloadProperties, reloadEntitlements]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore if offline
    }
    setAuthSession(null, null);
    setActivePropertyHeader(null);
    setUser(null);
    setProperties([]);
    setActiveProperty(null);
    setEntitlements(null);
    setMemberships([]);
    setImpersonatingHotel(null);
    setStatus("unauthenticated");
  }, []);

  // Requirement 4.8: Idle session auto-logout based on org security policy (default 30 min)
  useEffect(() => {
    if (status !== "live" || !user || typeof window === "undefined") return;
    const idleMinutes = Math.max(5, Number(user.idleLogoutMinutes || 30));
    const timeoutMs = idleMinutes * 60 * 1000;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void logout();
      }, timeoutMs);
    };
    const events: Array<keyof WindowEventMap> = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [status, user, logout]);

  const impersonateTenant = useCallback(
    async (orgId: string) => {
      const data = await apiFetch<{
        access_token: string;
        organizationId: string;
        hotelName: string;
        user: AuthUser;
        entitlements: OrgEntitlements;
      }>(`/superadmin/impersonate/${encodeURIComponent(orgId)}`, { method: "POST" });
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("vorwik_active_property");
      }
      setAuthSession(data.access_token, data.organizationId);
      setUser(data.user);
      setEntitlements(data.entitlements);
      setImpersonatingHotel(data.hotelName);
      setStatus("live");
      await reloadProperties();
    },
    [reloadProperties]
  );

  const exitImpersonation = useCallback(() => {
    setImpersonatingHotel(null);
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem("vorwik_active_property");
      window.location.href = "/superadmin";
    }
  }, []);

  const isSuperadmin = user?.role === "Superadmin";

  const hasPermission = useCallback(
    (permission: string) => {
      if (permission === "platform:superadmin") {
        return user?.role === "Superadmin";
      }
      const perms = user?.permissions ?? [];
      return perms.includes("*") || perms.includes(permission);
    },
    [user]
  );

  const hasFeature = useCallback(
    (featureKey: string) => {
      if (user?.role === "Superadmin") return true;
      if (!entitlements) return true;
      if (entitlements.status === "Suspended") return false;
      return Boolean(entitlements.features?.[featureKey]);
    },
    [user, entitlements]
  );

  const value = useMemo(
    () => ({
      status,
      apiBaseUrl: API_BASE_URL,
      user,
      properties,
      propertiesReady,
      activeProperty,
      entitlements,
      memberships,
      isSuperadmin,
      impersonatingHotel,
      selectProperty,
      reloadProperties,
      reloadEntitlements,
      hasPermission,
      hasFeature,
      login,
      verify2faLogin,
      kioskLogin,
      patchCurrentUser,
      switchOrganization,
      signupPerson,
      verifyEmailPin,
      resendVerificationPin,
      setupHotel,
      requestPasswordReset,
      confirmPasswordReset,
      signupHotel,
      acceptInvite,
      impersonateTenant,
      exitImpersonation,
      logout,
    }),
    [
      status,
      user,
      properties,
      propertiesReady,
      activeProperty,
      entitlements,
      memberships,
      isSuperadmin,
      impersonatingHotel,
      selectProperty,
      reloadProperties,
      reloadEntitlements,
      hasPermission,
      hasFeature,
      login,
      verify2faLogin,
      kioskLogin,
      patchCurrentUser,
      switchOrganization,
      signupPerson,
      verifyEmailPin,
      resendVerificationPin,
      setupHotel,
      requestPasswordReset,
      confirmPasswordReset,
      signupHotel,
      acceptInvite,
      impersonateTenant,
      exitImpersonation,
      logout,
    ]
  );

  return <BackendContext.Provider value={value}>{children}</BackendContext.Provider>;
}

/**
 * Fetches live tenant- and property-scoped data from FastAPI microservices.
 * Zero-demo guarantee: NEVER renders fake mock rows on authenticated real hotels.
 */
export function useServiceData<T>(
  path: string,
  _unusedLegacyFallback: T
): {
  data: T;
  setData: React.Dispatch<React.SetStateAction<T>>;
  isLive: boolean;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
} {
  const { status, activeProperty } = useBackend();
  const emptyInitial = (Array.isArray(_unusedLegacyFallback) ? [] : _unusedLegacyFallback) as T;
  const [data, setData] = useState<T>(emptyInitial);
  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const propertyUuid = activeProperty?.uuid ?? null;

  const reload = useCallback(async () => {
    if (status !== "live") {
      setLoading(status === "connecting");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<T>(path, { propertyId: propertyUuid ?? undefined });
      setData(result);
      setIsLive(true);
    } catch (err) {
      setIsLive(false);
      setError(err instanceof Error ? err.message : "Failed to load service data");
    } finally {
      setLoading(false);
    }
  }, [path, status, propertyUuid]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Automatic real-time room status sync across operational PMS endpoints
  useEffect(() => {
    const syncPrefixes = [
      "/rooms",
      "/rooms/blocks",
      "/accommodations/summary",
      "/front-desk",
      "/housekeeping",
      "/maintenance",
      "/reservations",
      "/tape-chart",
    ];
    if (!syncPrefixes.some((p) => path.startsWith(p))) return;
    return subscribeRoomStatusSync(
      () => {
        void reload();
      },
      { propertyId: propertyUuid, enabled: status === "live", pollIntervalMs: 8000 }
    );
  }, [path, status, propertyUuid, reload]);

  return { data, setData, isLive, loading, error, reload };
}
