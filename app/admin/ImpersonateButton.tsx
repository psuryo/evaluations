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
      <button
        disabled
        style={{
          fontSize: 11,
          color: "#6b6b6b",
          border: "0.5px solid rgba(0,0,0,0.12)",
          borderRadius: 5,
          padding: "3px 8px",
          whiteSpace: "nowrap",
          background: "none",
          cursor: "not-allowed",
        }}
        title="Email pengguna ini tidak tersedia"
      >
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
      onClick={handleImpersonate}
      disabled={loading}
      style={{
        fontSize: 11,
        color: loading ? "#999" : "#555",
        border: "0.5px solid rgba(0,0,0,0.12)",
        borderRadius: 5,
        padding: "3px 8px",
        whiteSpace: "nowrap",
        background: "none",
        cursor: loading ? "not-allowed" : "pointer",
        transition: "all 0.15s",
      }}
      title={`Lihat sebagai ${nama}`}
    >
      {loading ? "Membuka…" : "Lihat sebagai"}
    </button>
  )
}
