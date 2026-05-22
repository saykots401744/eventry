import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PUBLIC_PATHS = [
  "/",
  "/events",
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/callback",
  "/auth/update-password",
  "/api/webhooks/paypal",
  "/api/og",
  "/api/calendar",
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

// Supabase stores the session in a cookie whose name starts with "sb-"
function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Static assets — skip entirely
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/icons") ||
    pathname.match(/\.(ico|png|jpg|svg|webmanifest|json)$/)
  ) {
    return NextResponse.next();
  }

  // API routes handle their own auth
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Public path with no session cookie: skip the Supabase getUser() round trip.
  // This is the fast path for logged-out visitors — no network call needed.
  if (isPublicPath(pathname) && !hasSessionCookie(request)) {
    return NextResponse.next();
  }

  // Everything else: call updateSession to refresh the token and get the user.
  const { supabaseResponse, user } = await updateSession(request);

  // Public paths always allowed (session just got refreshed above)
  if (isPublicPath(pathname)) {
    return supabaseResponse;
  }

  // Protected routes require auth
  if (!user) {
    const loginUrl = new URL("/auth/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
