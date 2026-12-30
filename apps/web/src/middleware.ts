import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Enforce CSRF Origin check for cookie-authenticated state-changing browser API requests
  if (
    pathname.startsWith("/api/") &&
    !pathname.startsWith("/api/emqx/") &&
    ["POST", "PUT", "PATCH", "DELETE"].includes(request.method)
  ) {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    const hasBearer = request.headers.get("authorization")?.startsWith("Bearer ");
    if (origin && host && !hasBearer) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return NextResponse.json({ error: "CSRF origin mismatch" }, { status: 403 });
        }
      } catch {
        return NextResponse.json({ error: "Invalid origin header" }, { status: 403 });
      }
    }
  }

  const response = NextResponse.next();
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return response;
}

export const config = {
  matcher: ["/api/:path*", "/admin/:path*"],
};
