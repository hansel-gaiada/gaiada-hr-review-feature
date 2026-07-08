import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

// Next 16 renamed "middleware" to "Proxy" (same NextRequest/NextResponse
// API, runs on the Node runtime by default — which is what lets us import
// the full Auth.js config, Prisma adapter included, directly here).
//
// This is only the *optimistic* check: it keeps signed-out visitors off
// authenticated pages and bounces signed-in users away from /login. Every
// server action and page still re-checks the real session + role via the
// data access layer in src/lib/session.ts before touching data.
const PUBLIC_PATHS = ["/login"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p) || pathname.startsWith("/api/auth");

  if (!req.auth && !isPublic) {
    const url = new URL("/login", req.nextUrl.origin);
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  if (req.auth && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|woff2?)$).*)"],
};
