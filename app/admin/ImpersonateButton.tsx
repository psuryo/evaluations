"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"

interface ImpersonateButtonProps {
  email: string
  nama: string
}

export default function ImpersonateButton({ email, nama }: ImpersonateButtonProps) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  // Don't show button if email is not available
  if (!email || email === "—") {
    return (
      <button type="button" className="ad-link" disabled title="Email mahasiswa ini tidak tersedia">
        Tanpa email
      </button>
    )
  }

  const handleImpersonate = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/auth/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetEmail: email }),
      })

      const data = await response.json()

      if (!response.ok) {
        alert(`Gagal: ${data.error}`)
        setLoading(false)
        return
      }

      // Redirect to dashboard after setting impersonation cookie
      router.push("/dashboard")
    } catch (error) {
      console.error("Impersonation failed:", error)
      alert("Gagal membuka tampilan sebagai mahasiswa")
      setLoading(false)
    }
  }

  return (
    <button
      type="button"
      className="ad-link"
      onClick={handleImpersonate}
      disabled={loading}
      title={`Buka aplikasi sebagai ${nama}`}
    >
      {loading ? "Membuka…" : "Lihat sebagai"}
    </button>
  )
}
