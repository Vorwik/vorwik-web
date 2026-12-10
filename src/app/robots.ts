import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.vorwik.com").replace(/\/+$/, "");
  const base = raw === "https://vorwik.com" ? "https://www.vorwik.com" : raw;
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/features", "/modules", "/architecture", "/pricing", "/security", "/signup", "/login", "/hotel/", "/book/"],
        disallow: [
          "/overview",
          "/tape-chart",
          "/reservations",
          "/front-desk",
          "/rooms",
          "/rates",
          "/housekeeping",
          "/maintenance",
          "/guests",
          "/reputation",
          "/kitchen",
          "/billing",
          "/expenses",
          "/night-audit",
          "/analytics",
          "/staff",
          "/settings",
          "/superadmin",
          "/onboarding",
          "/accept-invite",
          "/checkin/",
          "/room/",
          "/driver/",
          "/stay/",
        ],
      },
    ],
    sitemap: `${base.replace(/\/+$/, "")}/sitemap.xml`,
    host: base.replace(/\/+$/, ""),
  };
}
