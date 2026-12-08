import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VORWIK PMS — Modern Hotel Management & Direct Booking Platform",
    short_name: "VORWIK",
    description:
      "VORWIK PMS unifies hotel reservations, 0% commission direct booking websites, OTA iCal sync, housekeeping, folios, staff payroll, utility bills P&L, and local partner dispatch.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F7F5",
    theme_color: "#066839",
    icons: [
      {
        src: "/vorwik-logo.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/favicon.png",
        sizes: "256x256",
        type: "image/png",
      },
    ],
  };
}
