"use client"

import { useEffect, useRef } from "react"
import { createRoot } from "react-dom/client"

export interface ConfirmOptions {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  /** Red confirm button, for destructive actions such as delete. */
  danger?: boolean
}

interface DialogProps extends ConfirmOptions {
  onClose: (result: boolean) => void
}

function ConfirmDialogView({
  title = "Konfirmasi",
  message,
  confirmText = "Ya, lanjutkan",
  cancelText = "Batal",
  danger = false,
  onClose,
}: DialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // Focus Cancel by default so an accidental Enter does not confirm.
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(false)
    }
    window.addEventListener("keydown", onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  return (
    <>
      <style>{`
        .cd-backdrop {
          position: fixed; inset: 0; z-index: 10000;
          background: rgba(43, 37, 34, .45);
          display: flex; align-items: center; justify-content: center;
          padding: 20px;
          animation: cd-fade .12s ease-out;
        }
        .cd-panel {
          width: 100%; max-width: 440px;
          background: #fff; color: #2B2522;
          border: 1px solid #E2DEDC; border-radius: 10px;
          box-shadow: 0 20px 50px rgba(43, 37, 34, .25);
          font-family: 'Sora', system-ui, sans-serif;
          animation: cd-pop .14s ease-out;
        }
        .cd-body { padding: 22px 24px 8px; }
        .cd-title {
          margin: 0 0 10px;
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600; font-size: 21px; line-height: 1.25;
        }
        .cd-message {
          margin: 0; font-size: 14px; line-height: 1.6;
          color: #645A55; white-space: pre-line;
        }
        .cd-actions {
          display: flex; justify-content: flex-end; gap: 10px;
          padding: 18px 24px 22px;
        }
        .cd-btn {
          font: inherit; font-size: 14px; font-weight: 500;
          min-height: 40px; padding: 8px 18px;
          border-radius: 6px; cursor: pointer;
          border: 1px solid #CFC8C3; background: #fff; color: #2B2522;
        }
        .cd-btn:hover { border-color: #645A55; }
        .cd-btn.primary { background: #7A2340; border-color: #7A2340; color: #fff; }
        .cd-btn.primary:hover { background: #611B33; border-color: #611B33; }
        .cd-btn.danger { background: #B42318; border-color: #B42318; color: #fff; }
        .cd-btn.danger:hover { background: #912018; border-color: #912018; }
        .cd-btn:focus-visible { outline: 3px solid #0A6FB0; outline-offset: 2px; }
        @keyframes cd-fade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes cd-pop { from { opacity: 0; transform: translateY(6px) scale(.98) } to { opacity: 1; transform: none } }
        @media (prefers-reduced-motion: reduce) {
          .cd-backdrop, .cd-panel { animation: none; }
        }
      `}</style>
      <div className="cd-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(false) }}>
        <div
          className="cd-panel"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="cd-title"
          aria-describedby="cd-message"
        >
          <div className="cd-body">
            <h2 id="cd-title" className="cd-title">{title}</h2>
            <p id="cd-message" className="cd-message">{message}</p>
          </div>
          <div className="cd-actions">
            <button ref={cancelRef} type="button" className="cd-btn" onClick={() => onClose(false)}>
              {cancelText}
            </button>
            <button
              type="button"
              className={`cd-btn ${danger ? "danger" : "primary"}`}
              onClick={() => onClose(true)}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

/**
 * In-app replacement for window.confirm. Resolves true when the user confirms.
 *
 *   if (!(await confirmDialog({ message: "Hapus data ini?", danger: true }))) return
 */
export function confirmDialog(options: ConfirmOptions | string): Promise<boolean> {
  const opts = typeof options === "string" ? { message: options } : options
  return new Promise((resolve) => {
    const host = document.createElement("div")
    document.body.appendChild(host)
    const root = createRoot(host)
    const previouslyFocused = document.activeElement as HTMLElement | null
    let done = false
    const close = (result: boolean) => {
      if (done) return
      done = true
      // Defer unmount so we never unmount a root from inside its own event handler.
      setTimeout(() => {
        root.unmount()
        host.remove()
      }, 0)
      previouslyFocused?.focus?.()
      resolve(result)
    }
    root.render(<ConfirmDialogView {...opts} onClose={close} />)
  })
}
