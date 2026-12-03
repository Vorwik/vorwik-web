"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { API_BASE_URL, apiFetch, setAuthSession, type AuthUser } from "@/lib/api";

export type BackendStatus = "connecting" | "live" | "demo";

interface BackendContextValue {
  status: BackendStatus;
  apiBaseUrl: string;
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const BackendContext = createContext<BackendContextValue>({
  status: "connecting",
  apiBaseUrl: API_BASE_URL,
  user: null,
  login: async () => {},
  logout: async () => {},
});

export function useBackend() {
  return useContext(BackendContext);
}

export function BackendProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<BackendStatus>("connecting");
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let active = true;
    // Try silent session restore via HttpOnly rotating refresh cookie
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
        } else {
          // Gateway reachable, just not signed in yet
          setStatus("demo");
        }
      })
      .catch(() => {
        if (active) setStatus("demo");
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{ access_token: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setAuthSession(data.access_token, data.user.organization_id);
    setUser(data.user);
    setStatus("live");
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore if offline
    }
    setAuthSession(null, null);
    setUser(null);
    setStatus("demo");
  }, []);

  const value = useMemo(
    () => ({
      status,
      apiBaseUrl: API_BASE_URL,
      user,
      login,
      logout,
    }),
    [status, user, login, logout]
  );

  return <BackendContext.Provider value={value}>{children}</BackendContext.Provider>;
}

/**
 * Fetches live data from the FastAPI microservices via the API Gateway when authenticated,
 * while seamlessly falling back to initial state for offline / UI preview mode.
 */
export function useServiceData<T>(
  path: string,
  fallback: T
): {
  data: T;
  setData: React.Dispatch<React.SetStateAction<T>>;
  isLive: boolean;
  reload: () => Promise<void>;
} {
  const { status } = useBackend();
  const [data, setData] = useState<T>(fallback);
  const [isLive, setIsLive] = useState(false);

  const reload = useCallback(async () => {
    if (status !== "live") return;
    try {
      const result = await apiFetch<T>(path);
      setData(result);
      setIsLive(true);
    } catch {
      setIsLive(false);
    }
  }, [path, status]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, setData, isLive, reload };
}
