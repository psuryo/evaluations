import { NextResponse, type NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"
import { isAdminEmail } from "@/app/src/lib/admin"

/**
 * Central gate: student pages require a session, admin/dosen routes require
 * an admin session.
 *
 * Each page and API route still runs its own isAdminEmail()/requireAdmin()
 * check (defense in depth); this makes a forgotten check in a new route
 * fail closed instead of open.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  const isApi = pathname.startsWith("/api/")
  const isAdminRoute =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/dosen") ||
    pathname.startsWith("/api/admin") ||
    pathname === "/api/auth/impersonate"

  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const email = typeof token?.email === "string" ? token.email : null

  if (!email) {
    if (isApi) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const loginUrl = new URL("/login", req.url)
    return NextResponse.redirect(loginUrl)
  }

  // Student pages only need a session. Checking it here gives a real 307 to
  // /login before any loading skeleton is streamed.
  if (!isAdminRoute) return NextResponse.next()

  if (!isAdminEmail(email)) {
    if (isApi) {
      return NextResponse.json({ error: "Forbidden: Akses khusus Dosen/Admin" }, { status: 403 })
    }
    return NextResponse.redirect(new URL("/dashboard", req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/grade/:path*",
    "/evaluate/:path*",
    "/final-grades/:path*",
    "/admin/:path*",
    "/dosen/:path*",
    "/api/admin/:path*",
    // Starting impersonation is admin-only; /api/auth/impersonate/exit stays open
    // so anyone can clear a leftover cookie.
    "/api/auth/impersonate",
  ],
}
