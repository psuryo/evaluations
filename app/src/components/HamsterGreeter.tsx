"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Hami, { type HamiExpression } from "./Hami"
import { gradeTier, hamiComments, tierExpression } from "@/app/src/lib/hamiComments"

export type HamiGrade = { course: string; score: number }

type Props = {
  /** Full name of the student; only the first word is used. */
  name?: string | null
  /** Published final grades (0–100). Hami comments on them one course at a time. */
  grades?: HamiGrade[]
  /** The signed-in email is not on any course list. */
  notRegistered?: boolean
}

type Line = { title?: string; text: string; expression: HamiExpression }

function linesFor(name: string | null | undefined, grades: HamiGrade[], notRegistered: boolean): Line[] {
  const first = (name ?? "").trim().split(/\s+/)[0] || null
  const hi = first ? `Halo, ${first}!` : "Halo!"
  if (notRegistered) {
    return [
      { text: "Hmm... Hami sudah cari emailmu di semua lubang persembunyian, tapi tidak ketemu.", expression: "thinking" },
      { text: "Hami cuma hamster, bukan admin. Coba minta dosen mendaftarkan emailmu, ya.", expression: "thinking" },
    ]
  }
  if (grades.length === 0) {
    return [
      { text: `${hi} Aku Hami, sahabat belajarmu. Nilaimu belum keluar. Nanti Hami komentari, ya!`, expression: "grading" },
    ]
  }
  return grades.map((g) => {
    const tier = gradeTier(g.score)
    const pool = hamiComments[tier]
    // Deterministic pick (same on server and client), varied per course.
    const pick = pool[Math.round(g.score * 7) % pool.length]
    return { title: `${g.course} · ${g.score.toFixed(2)}`, text: pick, expression: tierExpression[tier] }
  })
}

const STORAGE_KEY = "hamster-pos"
const MARGIN = 8
const DRAG_THRESHOLD = 5

type Pos = { x: number; y: number }

type Placed = Pos & { above: boolean; alignRight: boolean }

/** Keep the hamster fully inside the viewport, and put the bubble on the side with room. */
function clamp(p: Pos, w: number, h: number): Placed {
  const x = Math.min(Math.max(MARGIN, p.x), window.innerWidth - w - MARGIN)
  const y = Math.min(Math.max(MARGIN, p.y), window.innerHeight - h - MARGIN)
  return { x, y, above: y + h / 2 > window.innerHeight / 2, alignRight: x + w / 2 > window.innerWidth / 2 }
}

/**
 * Hami, a hamster in a graduation gown, floating above the app. It greets the student and comments
 * on their status. Drag it (or focus it and use the arrow keys) to move it;
 * click it for another line. The spot is remembered in localStorage.
 * Purely decorative: the page's real headline still carries the information.
 */
export default function HamsterGreeter({ name, grades = [], notRegistered = false }: Props) {
  const lines = linesFor(name, grades, notRegistered)
  const [i, setI] = useState(0)
  const [boing, setBoing] = useState(0)
  const [open, setOpen] = useState(true)
  // null = default spot (bottom-right via CSS) until the user moves it.
  const [pos, setPos] = useState<Placed | null>(null)
  const [dragging, setDragging] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)

  const size = () => {
    const r = rootRef.current?.getBoundingClientRect()
    return { w: r?.width ?? 116, h: r?.height ?? 116 }
  }
  const currentPos = (): Pos => {
    const r = rootRef.current?.getBoundingClientRect()
    return pos ?? { x: r?.left ?? 0, y: r?.top ?? 0 }
  }
  const place = useCallback((p: Pos) => {
    const { w, h } = size()
    setPos(clamp(p, w, h))
  }, [])

  // Restore the saved spot, and keep the hamster on screen when the window resizes.
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")
        if (saved && typeof saved.x === "number" && typeof saved.y === "number") place(saved)
      } catch {}
    })
    const onResize = () => setPos((p) => (p ? clamp(p, size().w, size().h) : p))
    window.addEventListener("resize", onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", onResize)
    }
  }, [place])

  useEffect(() => {
    if (pos && !dragging) localStorage.setItem(STORAGE_KEY, JSON.stringify({ x: pos.x, y: pos.y }))
  }, [pos, dragging])

  const line = lines[i % lines.length]

  const next = () => {
    if (open) setI((v) => (v + 1) % lines.length)
    setOpen(true)
    setBoing((v) => v + 1)
  }

  // Default spot is bottom-right, so the bubble opens above and to the left.
  const above = pos?.above ?? true
  const alignRight = pos?.alignRight ?? true

  return (
    <div
      ref={rootRef}
      className={`hm${dragging ? " dragging" : ""}`}
      style={pos ? { left: pos.x, top: pos.y, right: "auto", bottom: "auto" } : undefined}
    >
      <style>{`
        .hm {
          position: fixed;
          right: 20px;
          bottom: 20px;
          z-index: 1000;
          width: 116px;
          height: 116px;
          font-family: 'Sora', system-ui, sans-serif;
        }
        .hm-btn {
          display: block;
          width: 100%;
          height: 100%;
          padding: 0;
          border: none;
          background: none;
          cursor: grab;
          border-radius: 12px;
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
          filter: drop-shadow(0 6px 10px rgba(58, 18, 32, .18));
        }
        .hm.dragging .hm-btn { cursor: grabbing; filter: drop-shadow(0 14px 18px rgba(58, 18, 32, .25)); }
        .hm.dragging .hm-body { transform: scale(1.06) rotate(-4deg); animation: none; }
        .hm-btn:focus-visible { outline: 3px solid #0A6FB0; outline-offset: 2px; }
        .hm-body { display: block; width: 100%; height: 100%; transform-origin: 50% 100%; transition: transform .15s; pointer-events: none; }
        .hm-svg { display: block; width: 100%; height: 100%; overflow: visible; }

        .hm-bubble {
          position: absolute;
          width: max-content;
          max-width: min(320px, calc(100vw - 32px));
          background: #fff;
          border: 1px solid #E2DEDC;
          border-radius: 14px;
          padding: 12px 34px 12px 16px;
          font-size: 14px;
          line-height: 1.5;
          color: #2B2522;
          box-shadow: 0 8px 24px rgba(58, 18, 32, .14);
        }
        .hm-bubble.above { bottom: calc(100% + 12px); }
        .hm-bubble.below { top: calc(100% + 12px); }
        .hm-bubble.right { right: 0; }
        .hm-bubble.left { left: 0; }
        .hm-bubble::before {
          content: "";
          position: absolute;
          width: 14px;
          height: 14px;
          background: #fff;
          transform: rotate(45deg);
        }
        .hm-bubble.above::before { bottom: -8px; border-right: 1px solid #E2DEDC; border-bottom: 1px solid #E2DEDC; }
        .hm-bubble.below::before { top: -8px; border-left: 1px solid #E2DEDC; border-top: 1px solid #E2DEDC; }
        .hm-bubble.right::before { right: 48px; }
        .hm-bubble.left::before { left: 48px; }
        .hm-close {
          position: absolute;
          top: 6px;
          right: 6px;
          width: 24px;
          height: 24px;
          border: none;
          border-radius: 50%;
          background: none;
          color: #8A7F79;
          font: inherit;
          font-size: 16px;
          line-height: 1;
          cursor: pointer;
        }
        .hm-close:hover { background: #F2F1F0; color: #2B2522; }
        .hm-close:focus-visible { outline: 2px solid #0A6FB0; outline-offset: 1px; }
        .hm-title { display: block; font-size: 12px; font-weight: 600; color: #7A2340; margin-bottom: 2px; }
        .hm-hint { display: block; margin-top: 4px; font-size: 12px; color: #8A7F79; }

        @media (prefers-reduced-motion: no-preference) {
          .hm-body { animation: hm-breathe 3.2s ease-in-out infinite; }
          .hm-body.boing { animation: hm-boing .55s cubic-bezier(.3,1.6,.5,1), hm-breathe 3.2s ease-in-out .55s infinite; }
          .hm-eyes { transform-box: fill-box; transform-origin: center; animation: hm-blink 4.2s infinite; }
          .hm-tassel { transform-box: fill-box; transform-origin: 50% 0; animation: hm-swing 3s ease-in-out infinite; }
          .hm-spark { animation: hm-twinkle 1.6s ease-in-out infinite; }
          .hm-spark-2 { animation-delay: .8s; }
          .hm-tear { animation: hm-drip 2s ease-in infinite; }
          .hm-heart { transform-box: fill-box; transform-origin: center; animation: hm-beat 1.3s ease-in-out infinite; }
          .hm-q { transform-box: fill-box; transform-origin: 50% 100%; animation: hm-tilt 1.8s ease-in-out infinite; }
          .hm-bubble { animation: hm-pop .3s ease-out both; }
        }
        @keyframes hm-breathe { 50% { transform: scale(1.025, .975); } }
        @keyframes hm-boing {
          0% { transform: scale(1); }
          30% { transform: scale(1.12, .85) translateY(2px); }
          60% { transform: scale(.94, 1.1) translateY(-10px); }
          100% { transform: scale(1); }
        }
        @keyframes hm-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
        @keyframes hm-swing { 50% { transform: rotate(8deg); } }
        @keyframes hm-twinkle { 50% { opacity: .35; transform: translateY(-2px); } }
        @keyframes hm-drip { 0%, 30% { transform: translateY(0); opacity: 1; } 100% { transform: translateY(12px); opacity: 0; } }
        @keyframes hm-beat { 15%, 45% { transform: scale(1.08); } 30% { transform: scale(.98); } }
        @keyframes hm-tilt { 50% { transform: rotate(14deg); } }
        @keyframes hm-pop { from { opacity: 0; transform: translateY(6px) scale(.97); } }

        @media (max-width: 640px) {
          .hm { width: 88px; height: 88px; right: 12px; bottom: 12px; }
          .hm-bubble { font-size: 13px; padding: 10px 32px 10px 12px; }
          .hm-bubble.right::before { right: 34px; }
          .hm-bubble.left::before { left: 34px; }
        }
      `}</style>

      {open && (
        <div
          key={i}
          className={`hm-bubble ${above ? "above" : "below"} ${alignRight ? "right" : "left"}`}
          role="status"
        >
          {line.title && <strong className="hm-title">{line.title}</strong>}
          {line.text}
          {i === 0 && (
            <span className="hm-hint">
              {lines.length > 1 ? "Klik Hami untuk mata kuliah berikutnya. " : ""}Seret untuk memindahkan.
            </span>
          )}
          <button type="button" className="hm-close" aria-label="Tutup pesan Hami" onClick={() => setOpen(false)}>
            ×
          </button>
        </div>
      )}

      <button
        type="button"
        className="hm-btn"
        aria-label="Hami, sahabat belajarmu. Klik untuk komentar berikutnya, seret atau pakai tombol panah untuk memindahkan."
        onPointerDown={(e) => {
          if (e.button !== 0) return
          const p = currentPos()
          drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, moved: false }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          const dx = e.clientX - d.sx
          const dy = e.clientY - d.sy
          if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
          if (!d.moved) {
            d.moved = true
            setDragging(true)
          }
          place({ x: d.ox + dx, y: d.oy + dy })
        }}
        onPointerUp={(e) => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          drag.current = null
          if (d.moved) {
            suppressClick.current = true
            setDragging(false)
          }
        }}
        onPointerCancel={() => {
          drag.current = null
          setDragging(false)
        }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false
            return
          }
          next()
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 40 : 10
          const delta: Record<string, [number, number]> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          }
          const m = delta[e.key]
          if (!m) return
          e.preventDefault()
          const p = currentPos()
          place({ x: p.x + m[0], y: p.y + m[1] })
        }}
      >
        <span key={boing} className={`hm-body${boing ? " boing" : ""}`}>
          <Hami expression={line.expression} className="hm-svg" />
        </span>
      </button>
    </div>
  )
}
