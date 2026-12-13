/**
 * Single source of truth for admin/dosen checks.
 *
 * ADMIN_EMAIL may hold one address or a comma-separated list.
 * Fail-closed: if ADMIN_EMAIL is unset or empty, NOBODY is admin.
 *
 * This module has no imports so it can be used from auth.ts without
 * creating a circular dependency.
 */
function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAIL ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  const admins = getAdminEmails()
  if (admins.length === 0) return false
  return admins.includes(email.trim().toLowerCase())
}
