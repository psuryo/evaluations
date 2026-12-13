import type { ReactNode } from "react"

/** Centered full-page message used by error.tsx and not-found.tsx. */
export default function StatusPage({
  code,
  title,
  children,
  actions,
}: {
  code?: string
  title: string
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <>
      <style>{`
        .st-root { min-height: 100dvh; background: #f5f4f0; display: flex; align-items: center; justify-content: center; padding: 24px; font-family: 'Sora', system-ui, sans-serif; color: #111; }
        .st-card { background: #fff; border: 0.5px solid rgba(0,0,0,0.08); border-radius: 16px; padding: 40px 36px; max-width: 460px; width: 100%; text-align: center; }
        .st-code { font-size: 13px; font-weight: 600; letter-spacing: 0.08em; color: #6b6b6b; margin-bottom: 10px; }
        .st-title { font-size: 22px; font-weight: 600; margin: 0 0 10px; letter-spacing: -0.3px; }
        .st-text { font-size: 14px; color: #555; line-height: 1.6; margin: 0; }
        .st-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 28px; }
        .st-btn { font-family: inherit; font-size: 14px; font-weight: 500; padding: 10px 18px; border-radius: 8px; cursor: pointer; text-decoration: none; border: 0.5px solid rgba(0,0,0,0.15); background: #fff; color: #111; }
        .st-btn.primary { background: #111; color: #fff; border-color: #111; }
        .st-btn:hover { opacity: 0.85; }
        .st-btn:focus-visible { outline: 2px solid #111; outline-offset: 2px; }
        .st-ref { font-size: 12px; color: #6b6b6b; margin-top: 20px; font-family: monospace; }
      `}</style>
      <main className="st-root">
        <div className="st-card">
          {code && <p className="st-code">{code}</p>}
          <h1 className="st-title">{title}</h1>
          {children && <div className="st-text">{children}</div>}
          {actions && <div className="st-actions">{actions}</div>}
        </div>
      </main>
    </>
  )
}
