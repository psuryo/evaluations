"use client"

import { useEffect } from "react"
import Link from "next/link"
import StatusPage from "@/app/src/components/StatusPage"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <StatusPage
      code="TERJADI KESALAHAN"
      title="Halaman gagal dimuat"
      actions={
        <>
          <button type="button" className="st-btn primary" onClick={() => reset()}>
            Coba lagi
          </button>
          <Link href="/dashboard" className="st-btn">
            Ke dashboard
          </Link>
        </>
      }
    >
      Maaf, terjadi gangguan saat memuat halaman ini. Silakan coba lagi beberapa saat lagi. Jika
      masalah berlanjut, hubungi dosen pengampu.
      {error.digest && <p className="st-ref">Kode referensi: {error.digest}</p>}
    </StatusPage>
  )
}
