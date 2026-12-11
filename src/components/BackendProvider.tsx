"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  API_BASE_URL,
  apiFetch,
  setActivePropertyHeader,
  setAuthSession,
  type AuthUser,
  type LiveProperty,
  type OrgEntitlements,
} from "@/lib/api";

export type BackendStatus = "connecting" | "live" | "unauthenticated";

export interface SignupHotelInput {
  full_name: string;
  email: string;
  password: string;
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

interface BackendContextValue {
  status: BackendStatus;
  apiBaseUrl: string;
  user: AuthUser | null;
  properties: LiveProperty[];
  activeProperty: LiveProperty | null;
  entitlements: OrgEntitlements | null;
  isSuperadmin: boolean;
  impersonatingHotel: string | null;
  selectProperty: (prop: LiveProperty) => void;
  reloadProperties: () => Promise<LiveProperty[]>;
  reloadEntitlements: () => Promise<OrgEntitlements | null>;
  hasPermission: (permission: string) => boolean;
  hasFeature: (featureKey: string) => boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  signupHotel: (input: SignupHotelInput) => Promise<AuthUser>;
  acceptInvite: (token: string, password: string, fullName?: string) => Promise<AuthUser>;
  impersonateTenant: (orgId: string) => Promise<void>;
  exitImpersonation: () => void;
  logout: () => Promise<void>;
}

const BackendContext = createContext<BackendContextValue>({
  status: "connecting",
  apiBaseUrl: API_BASE_URL,
  user: null,
  properties: [],
  activeProperty: null,
  entitlements: null,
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
  const [activeProperty, setActiveProperty] = useState<LiveProperty | null>(null);
  const [entitlements, setEntitlements] = useState<OrgEntitlements | null>(null);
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
      return list;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    let active = true;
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
          setStatus("live");
          await Promise.all([reloadProperties(), reloadEntitlements()]);
        } else {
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
    async (email: string, password: string) => {
      const data = await apiFetch<{ access_token: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAuthSession(data.access_token, data.user.organization_id);
      setUser(data.user);
      setStatus("live");
      await Promise.all([reloadProperties(), reloadEntitlements()]);
      return data.user;
    },
    [reloadProperties, reloadEntitlements]
  );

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
    async (token: string, password: string, fullName?: string) => {
      const data = await apiFetch<{ access_token: string; user: AuthUser }>("/auth/accept-invite", {
        method: "POST",
        body: JSON.stringify({ token, password, full_name: fullName || undefined }),
      });
      setAuthSession(data.access_token, data.user.organization_id);
      setUser(data.user);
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
    setImpersonatingHotel(null);
    setStatus("unauthenticated");
  }, []);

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
      activeProperty,
      entitlements,
      isSuperadmin,
      impersonatingHotel,
      selectProperty,
      reloadProperties,
      reloadEntitlements,
      hasPermission,
      hasFeature,
      login,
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
      activeProperty,
      entitlements,
      isSuperadmin,
      impersonatingHotel,
      selectProperty,
      reloadProperties,
      reloadEntitlements,
      hasPermission,
      hasFeature,
      login,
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

  return { data, setData, isLive, loading, error, reload };
}
