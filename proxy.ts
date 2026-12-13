import { NextResponse, type NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"
import { isAdminEmail } from "@/app/src/lib/admin"

/**
 * Central gate for every admin/dosen route.
 *
 * Each page and API route still runs its own isAdminEmail()/requireAdmin()
 * check (defense in depth); this makes a forgotten check in a new route
 * fail closed instead of open.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  const isApi = pathname.startsWith("/api/")

  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const email = typeof token?.email === "string" ? token.email : null

  if (!email) {
    if (isApi) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const loginUrl = new URL("/login", req.url)
    return NextResponse.redirect(loginUrl)
  }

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
    "/admin/:path*",
    "/dosen/:path*",
    "/api/admin/:path*",
    // Starting impersonation is admin-only; /api/auth/impersonate/exit stays open
    // so anyone can clear a leftover cookie.
    "/api/auth/impersonate",
  ],
}
