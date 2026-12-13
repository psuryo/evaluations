"use client"

// Fallback for errors thrown in the root layout itself; it replaces the whole
// document, so it must render its own <html> and <body>.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f5f4f0",
          fontFamily: "system-ui, sans-serif",
          color: "#111",
          padding: 24,
        }}
      >
        <div style={{ textAlign: "center", maxWidth: 420 }}>
          <h1 style={{ fontSize: 22, fontWeight: 600, margin: "0 0 10px" }}>Aplikasi gagal dimuat</h1>
          <p style={{ fontSize: 14, color: "#555", lineHeight: 1.6, margin: 0 }}>
            Terjadi gangguan. Silakan coba lagi beberapa saat lagi.
          </p>
          {error.digest && (
            <p style={{ fontSize: 12, color: "#6b6b6b", fontFamily: "monospace", marginTop: 16 }}>
              Kode referensi: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: 24,
              fontSize: 14,
              fontWeight: 500,
              padding: "10px 18px",
              borderRadius: 8,
              border: "none",
              background: "#111",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Coba lagi
          </button>
        </div>
      </body>
    </html>
  )
}
