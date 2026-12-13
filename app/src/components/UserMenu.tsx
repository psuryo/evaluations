"use client"

import { signOut } from "next-auth/react"
import Link from "next/link"
import { useEffect, useId, useRef, useState } from "react"

type Props = {
  name: string
  email: string
  initials: string
  adminHref?: string
}

export default function UserMenu({ name, email, initials, adminHref }: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div className="um" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="um-trigger"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Menu akun ${name}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="um-avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="um-id">
          <span className="um-name">{name}</span>
          <span className="um-email">{email}</span>
        </span>
        <svg className="um-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div id={menuId} className="um-menu">
          <p className="um-menu-email">{email}</p>
          {adminHref && (
            <Link href={adminHref} className="um-item" onClick={() => setOpen(false)}>
              Panel dosen dan admin
            </Link>
          )}
          <button type="button" className="um-item" onClick={() => signOut({ callbackUrl: "/login" })}>
            Keluar
          </button>
        </div>
      )}
    </div>
  )
}
