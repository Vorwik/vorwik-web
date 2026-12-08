import { NextResponse } from "next/server";

export function GET() {
  return new NextResponse("google-site-verification: google140ad2cb2c3d5cf4.html", {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
