import { cookies } from "next/headers"
import { isAdminEmail } from "@/app/src/lib/admin"

/**
 * Returns the impersonated email ONLY when the logged-in viewer is an admin.
 * The cookie itself is user-controllable (anyone can set a cookie in DevTools),
 * so it must never be trusted on its own.
 */
export async function getImpersonatedEmail(
  viewerEmail: string | null | undefined
): Promise<string | null> {
  if (!isAdminEmail(viewerEmail)) return null
  const cookieStore = await cookies()
  return cookieStore.get("impersonate")?.value || null
}
