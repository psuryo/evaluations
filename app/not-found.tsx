import Link from "next/link"
import StatusPage from "@/app/src/components/StatusPage"

export default function NotFound() {
  return (
    <StatusPage
      code="404"
      title="Halaman tidak ditemukan"
      actions={
        <Link href="/dashboard" className="st-btn primary">
          Ke dashboard
        </Link>
      }
    >
      Halaman atau mata kuliah yang Anda cari tidak ada, atau tautannya sudah tidak berlaku.
    </StatusPage>
  )
}
