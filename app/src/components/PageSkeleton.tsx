/**
 * Loading placeholder shown by the route-level loading.tsx files while a
 * server page fetches its data. Mirrors the shared page chrome (cream
 * background, white 56px topbar) so the layout does not jump on load.
 */
type Variant = "dashboard" | "list" | "table"

export default function PageSkeleton({
  variant = "list",
  label = "Memuat…",
}: {
  variant?: Variant
  label?: string
}) {
  return (
    <>
      <style>{`
        .sk-root { min-height: 100dvh; background: #f5f4f0; font-family: 'Sora', system-ui, sans-serif; }
        .sk-topbar { height: 56px; background: #fff; border-bottom: 0.5px solid rgba(0,0,0,0.08); display: flex; align-items: center; justify-content: space-between; padding: 0 40px; }
        .sk-body { max-width: 1100px; margin: 0 auto; padding: 40px 40px 80px; }
        .sk { background: #e9e7e1; border-radius: 8px; position: relative; overflow: hidden; }
        .sk::after { content: ""; position: absolute; inset: 0; transform: translateX(-100%);
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.6), transparent);
          animation: sk-shimmer 1.4s infinite; }
        @keyframes sk-shimmer { 100% { transform: translateX(100%); } }
        @media (prefers-reduced-motion: reduce) { .sk::after { animation: none; } }
        .sk-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin: 28px 0; }
        .sk-card { background: #fff; border: 0.5px solid rgba(0,0,0,0.07); border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
        .sk-rows { display: flex; flex-direction: column; gap: 10px; margin-top: 28px; }
        .sk-row { background: #fff; border: 0.5px solid rgba(0,0,0,0.07); border-radius: 10px; padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .sk-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
        @media (max-width: 640px) {
          .sk-topbar { padding: 0 20px; }
          .sk-body { padding: 28px 20px 60px; }
          .sk-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="sk-root" aria-busy="true">
        <span className="sk-label" role="status">{label}</span>
        <div className="sk-topbar" aria-hidden="true">
          <div className="sk" style={{ width: 110, height: 18 }} />
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div className="sk" style={{ width: 30, height: 30, borderRadius: "50%" }} />
            <div className="sk" style={{ width: 64, height: 28 }} />
          </div>
        </div>

        <div className="sk-body" aria-hidden="true">
          <div className="sk" style={{ width: 220, height: 30 }} />
          <div className="sk" style={{ width: 320, maxWidth: "80%", height: 14, marginTop: 12 }} />

          {variant === "dashboard" && (
            <>
              <div className="sk-grid">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="sk-card">
                    <div className="sk" style={{ width: "50%", height: 12 }} />
                    <div className="sk" style={{ width: 56, height: 32 }} />
                    <div className="sk" style={{ width: "70%", height: 12 }} />
                  </div>
                ))}
              </div>
              <div className="sk-row">
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div className="sk" style={{ width: 140, height: 14 }} />
                  <div className="sk" style={{ width: "60%", height: 12 }} />
                </div>
                <div className="sk" style={{ width: 140, height: 38 }} />
              </div>
            </>
          )}

          {variant === "list" && (
            <div className="sk-rows">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="sk-row">
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                    <div className="sk" style={{ width: `${55 - i * 7}%`, height: 14 }} />
                    <div className="sk" style={{ width: 60, height: 12 }} />
                  </div>
                  <div className="sk" style={{ width: 90, height: 24, borderRadius: 99 }} />
                </div>
              ))}
            </div>
          )}

          {variant === "table" && (
            <div className="sk-card" style={{ marginTop: 28, padding: 0, gap: 0 }}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    gap: 16,
                    padding: "14px 20px",
                    borderTop: i === 0 ? "none" : "0.5px solid rgba(0,0,0,0.06)",
                  }}
                >
                  <div className="sk" style={{ flex: 3, height: 14 }} />
                  <div className="sk" style={{ flex: 1, height: 14 }} />
                  <div className="sk" style={{ flex: 1, height: 14 }} />
                  <div className="sk" style={{ flex: 1, height: 14 }} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
