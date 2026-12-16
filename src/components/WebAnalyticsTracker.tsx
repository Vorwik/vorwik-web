"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";

const PUBLIC_MARKETING_ROUTES = new Set([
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

function getSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let sid = window.sessionStorage.getItem("vorvik_web_sid");
    if (!sid) {
      sid = `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem("vorvik_web_sid", sid);
    }
    return sid;
  } catch {
    return "";
  }
}

export function WebAnalyticsTracker() {
  const pathname = usePathname();
  const initialTrackedRef = useRef(false);

  useEffect(() => {
    if (!pathname || !PUBLIC_MARKETING_ROUTES.has(pathname)) return;

    // Fire Meta Pixel PageView on subsequent client-side SPA transitions within marketing routes only
    if (initialTrackedRef.current) {
      const fbq = (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq;
      if (typeof fbq === "function") {
        fbq("track", "PageView");
      }
    } else {
      initialTrackedRef.current = true;
    }

    const width = typeof window !== "undefined" ? window.innerWidth : 1200;
    const deviceType = width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop";
    const referrer = typeof document !== "undefined" ? document.referrer || "" : "";

    fetch(`${API_BASE_URL}/public/telemetry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType: "pageview",
        path: pathname,
        referrer,
        sessionId: getSessionId(),
        deviceType,
      }),
      keepalive: true,
    }).catch(() => {
      // Never block UI if telemetry fails
    });
  }, [pathname]);

  return null;
}
