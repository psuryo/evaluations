import Link from "next/link"
import AppHeader from "@/app/src/components/AppHeader"
import "./kelompok.css"

const adminLinks = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/evaluations", label: "Evaluations" },
  { href: "/admin/kuliah", label: "Kelola Kuliah" },
  { href: "/admin/final-grades", label: "Nilai Akhir" },
  { href: "/admin/kelompok", label: "Penilaian Kelompok" },
]

export default function KelompokShell({
  email,
  children,
}: {
  email: string
  children: React.ReactNode
}) {
  return (
    <div className="kp-root">
      <AppHeader email={email} isAdmin />
      <nav className="kp-nav" aria-label="Menu admin">
        <div className="kp-nav-in">
          {adminLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="kp-nav-tab"
              aria-current={l.href === "/admin/kelompok" ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </div>
      </nav>
      <main className="kp-body">{children}</main>
    </div>
  )
}
