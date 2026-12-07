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

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  organization_id: string;
}

let inMemoryAccessToken: string | null = null;
let inMemoryOrgId: string | null = null;

export function setAuthSession(token: string | null, orgId: string | null) {
  inMemoryAccessToken = token;
  inMemoryOrgId = orgId;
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
    if (propertyId) {
      h.set("X-Property-ID", propertyId);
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

  // Auto-rotate HttpOnly refresh cookie if short-lived JWT expired
  if (res.status === 401 && path !== "/auth/login" && path !== "/auth/refresh") {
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
    const detail = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${detail}`);
  }

  return (await res.json()) as T;
}
