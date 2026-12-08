import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    cpus: 1,
  },
  async rewrites() {
    return [
      {
        source: "/ical/:path*",
        destination: "https://api.vorwik.com/api/v1/ical/:path*",
      },
    ];
  },
};

export default nextConfig;
