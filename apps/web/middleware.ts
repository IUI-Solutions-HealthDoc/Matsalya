import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only protect /admin routes
  if (pathname.startsWith("/admin")) {
    const hasAccessToken = request.cookies.has("access_token");
    const hasRefreshToken = request.cookies.has("refresh_token");
    const isAuthenticated = hasAccessToken || hasRefreshToken;

    // The login page is always reachable: cookies only show a login happened, not that it still
    // works, and dead ones must never trap anyone outside it. The page itself sends someone who
    // is really logged in on to the admin panel.
    if (pathname === "/admin/login") {
      return NextResponse.next();
    }

    // If attempting to access any other /admin route without tokens, redirect to login
    if (!isAuthenticated) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};

