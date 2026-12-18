import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";

// First gate (F-02). Pages and server actions re-check via requireUser + scope queries.
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const user = req.auth?.user;
  if (pathname === "/login") {
    return user ? NextResponse.redirect(new URL("/dashboard", req.url)) : NextResponse.next();
  }
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  if (pathname === "/") return NextResponse.redirect(new URL("/dashboard", req.url));
  if (!canAccessPath(user.role, pathname)) return NextResponse.redirect(new URL("/dashboard", req.url));
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
