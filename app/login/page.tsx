"use client"

import { signIn } from "next-auth/react"
import { useState } from "react"
import Image from "next/image"

const isDev = process.env.NODE_ENV === "development"

// Feather-like rays fanning out from behind the crest, echoing its wings.
// Alternating long and short wedges, drawn in a -100..100 viewBox.
const RAYS = Array.from({ length: 48 }, (_, i) => {
  const angle = (i * 360) / 48
  const long = i % 2 === 0
  const r0 = 30
  const r1 = long ? 160 : 110
  const w0 = 0.35
  const w1 = long ? 1.1 : 0.7
  const pt = (r: number, a: number) => {
    const rad = ((a - 90) * Math.PI) / 180
    return `${(r * Math.cos(rad)).toFixed(2)},${(r * Math.sin(rad)).toFixed(2)}`
  }
  return {
    points: [pt(r0, angle - w0), pt(r1, angle - w1), pt(r1, angle + w1), pt(r0, angle + w0)].join(" "),
    long,
    delay: (i % 12) * 30,
  }
})

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle")
  const [errorCode, setErrorCode] = useState<string | null>(null)

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!email) return
    setStatus("loading")

    const result = await signIn("email", {
      email,
      callbackUrl: "/dashboard",
      redirect: false,
    })

    if (result?.error) {
      setErrorCode(result.error)
      setStatus("error")
    } else {
      setStatus("sent")
    }
  }

  const handleDevLogin = async (targetEmail?: string) => {
    const emailToUse = (targetEmail || email).trim()
    if (!emailToUse) {
      return
    }
    setStatus("loading")

    const result = await signIn("dev-login", {
      email: emailToUse,
      callbackUrl: "/dashboard",
      redirect: false,
    })

    if (result?.error) {
      setStatus("error")
    } else if (result?.url) {
      window.location.href = result.url
    }
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Spectral:wght@400;500;600&family=Sora:wght@300;400;500;600&display=swap');

        .lg {
          --red: #7A2340;
          --red-deep: #611B33;
          --rose-wash: #7A2340;
          --on-rose: #FFFFFF;
          --blue: #0A6FB0;
          --ink: #2B2522;
          --ink-soft: #645A55;
          --paper: #FFFFFF;
          --line: #D9D2CE;

          min-height: 100dvh;
          display: grid;
          place-items: center;
          padding: 32px 20px;
          background: #F2F1F0;
          color: var(--ink);
          font-family: 'Sora', system-ui, sans-serif;
        }
        .lg-panel {
          width: 100%;
          max-width: 860px;
          min-height: 520px;
          display: grid;
          grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
          background: var(--paper);
          border-radius: 10px;
          overflow: hidden;
          border: 1px solid #E2DEDC;
        }
        .lg *, .lg *::before, .lg *::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* ── Crest panel ── */
        .lg-crest {
          position: relative;
          overflow: hidden;
          background: var(--rose-wash);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 20px;
          padding: 40px 28px;
          isolation: isolate;
        }
        .lg-rays {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: -1;
        }
        .lg-rays polygon {
          fill: #fff;
          transform-origin: 0 0;
          animation: lg-fan 900ms cubic-bezier(.2,.7,.2,1) both;
        }
        .lg-rays polygon.short { fill-opacity: .1; }
        .lg-rays polygon.long  { fill-opacity: .18; }
        @keyframes lg-fan {
          from { transform: scale(.25); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
        .lg-logo {
          width: min(170px, 50%);
          height: auto;
          filter: drop-shadow(0 6px 18px rgba(58, 26, 34, .28));
          animation: lg-rise 700ms 150ms cubic-bezier(.2,.7,.2,1) both;
        }
        @keyframes lg-rise {
          from { transform: scale(.94); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
        .lg-uni {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 500;
          font-size: 17px;
          line-height: 1.3;
          color: var(--on-rose);
          text-align: center;
          max-width: 18em;
          text-wrap: balance;
        }

        /* ── Form side ── */
        .lg-main {
          display: flex;
          align-items: center;
          padding: 48px clamp(28px, 6vw, 60px);
        }
        .lg-form-wrap { width: 100%; max-width: 340px; }

        .lg-app {
          font-size: 14px;
          font-weight: 500;
          color: var(--red);
          margin-bottom: 28px;
        }
        .lg-h1 {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 44px;
          line-height: 1;
          letter-spacing: -0.015em;
          margin-bottom: 14px;
        }
        .lg-sub {
          font-size: 15px;
          line-height: 1.6;
          font-weight: 300;
          color: var(--ink-soft);
          margin-bottom: 28px;
        }

        .lg-label {
          display: block;
          font-size: 14px;
          font-weight: 500;
          margin-bottom: 8px;
        }
        .lg-input {
          width: 100%;
          font: inherit;
          font-size: 16px;
          padding: 13px 14px;
          border: 1px solid var(--line);
          border-radius: 6px;
          background: var(--paper);
          color: var(--ink);
          margin-bottom: 14px;
          transition: border-color .15s, box-shadow .15s;
        }
        .lg-input::placeholder { color: #8A807B; }
        .lg-input:hover { border-color: #B9AFAA; }
        .lg-input:focus {
          outline: none;
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(10, 111, 176, .22);
        }

        .lg-btn {
          width: 100%;
          padding: 14px;
          font: inherit;
          font-size: 15px;
          font-weight: 500;
          color: #fff;
          background: var(--red);
          border: none;
          border-radius: 6px;
          cursor: pointer;
          transition: background .15s;
        }
        .lg-btn:hover:not(:disabled) { background: var(--red-deep); }
        .lg-btn:disabled { opacity: .55; cursor: default; }
        .lg-btn:focus-visible,
        .lg-dev-btn:focus-visible {
          outline: 3px solid var(--blue);
          outline-offset: 2px;
        }

        .lg-error {
          font-size: 14px;
          line-height: 1.55;
          color: var(--red-deep);
          margin-top: 14px;
          padding-left: 12px;
          border-left: 3px solid var(--red);
        }

        .lg-sent {
          font-size: 15px;
          line-height: 1.65;
          padding: 18px 20px;
          border-radius: 6px;
          background: #F3F8FC;
          border-left: 3px solid var(--blue);
        }
        .lg-sent strong { font-weight: 600; word-break: break-all; }
        .lg-hint {
          font-size: 14px;
          line-height: 1.6;
          color: var(--ink-soft);
          margin-top: 20px;
        }
        .lg-link {
          font: inherit;
          color: var(--blue);
          background: none;
          border: none;
          padding: 0;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .lg-link:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; border-radius: 2px; }

        .lg-dev {
          margin-top: 28px;
          padding: 14px;
          border-radius: 6px;
          border: 1px dashed var(--blue);
        }
        .lg-dev-title {
          font-size: 13px;
          font-weight: 500;
          color: var(--blue);
          margin-bottom: 10px;
        }
        .lg-dev-btn {
          width: 100%;
          padding: 10px;
          font: inherit;
          font-size: 13px;
          font-weight: 500;
          color: #fff;
          background: var(--blue);
          border: none;
          border-radius: 5px;
          cursor: pointer;
        }
        .lg-dev-btn:disabled { opacity: .5; cursor: default; }

        @media (max-width: 760px) {
          .lg { padding: 0; place-items: stretch; background: var(--paper); }
          .lg-panel {
            max-width: none;
            min-height: 100dvh;
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto 1fr;
            border: none;
            border-radius: 0;
          }
          .lg-crest {
            flex-direction: row;
            justify-content: flex-start;
            gap: 18px;
            padding: 22px 24px;
          }
          .lg-logo { width: 64px; }
          .lg-uni { font-size: 16px; text-align: left; }
          .lg-main { align-items: flex-start; padding: 40px 24px 56px; }
          .lg-app { margin-bottom: 24px; }
          .lg-h1 { font-size: 40px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .lg-rays polygon, .lg-logo { animation: none; }
        }
      `}</style>

      <div className="lg">
        <div className="lg-panel">
        <aside className="lg-crest">
          <svg
            className="lg-rays"
            viewBox="-100 -100 200 200"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="lg-fade" cx="0" cy="0" r="120" gradientUnits="userSpaceOnUse">
                <stop offset="0.25" stopColor="#fff" stopOpacity="1" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </radialGradient>
              <mask id="lg-mask" maskUnits="userSpaceOnUse" x="-200" y="-200" width="400" height="400">
                <rect x="-200" y="-200" width="400" height="400" fill="url(#lg-fade)" />
              </mask>
            </defs>
            <g mask="url(#lg-mask)">
            {RAYS.map((r, i) => (
              <polygon
                key={i}
                points={r.points}
                className={r.long ? "long" : "short"}
                style={{ animationDelay: `${r.delay}ms` }}
              />
            ))}
            </g>
          </svg>
          <Image
            src="/logowm.png"
            alt="Logo Universitas Katolik Widya Mandala Surabaya"
            width={899}
            height={1002}
            className="lg-logo"
            priority
          />
          <p className="lg-uni">Universitas Katolik Widya Mandala Surabaya</p>
        </aside>

        <main className="lg-main">
          <div className="lg-form-wrap">
            <p className="lg-app">Nilai dan Evaluasi</p>

            {status === "sent" ? (
              <>
                <h1 className="lg-h1">Cek email Anda</h1>
                <p className="lg-sub">Link masuk sudah dikirim. Tidak perlu kata sandi.</p>
                <div className="lg-sent" role="status">
                  Buka email yang kami kirim ke <strong>{email}</strong>, lalu klik link di dalamnya
                  untuk masuk.
                </div>
                <p className="lg-hint">
                  Belum ada di inbox? Periksa folder spam, atau{" "}
                  <button type="button" className="lg-link" onClick={() => setStatus("idle")}>
                    gunakan email lain
                  </button>
                  .
                </p>
              </>
            ) : (
              <>
                <h1 className="lg-h1">Masuk</h1>
                <p className="lg-sub">
                  Masukkan email kampus Anda. Kami akan mengirim link untuk masuk, tanpa kata sandi.
                </p>

                <form onSubmit={handleSubmit}>
                  <label className="lg-label" htmlFor="email">
                    Email kampus
                  </label>
                  <input
                    id="email"
                    className="lg-input"
                    type="email"
                    placeholder="nama@ukwms.ac.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    aria-invalid={status === "error" || undefined}
                    aria-describedby={status === "error" ? "login-error" : undefined}
                    required
                  />
                  <button className="lg-btn" type="submit" disabled={status === "loading"}>
                    {status === "loading" ? "Mengirim link…" : "Kirim link masuk"}
                  </button>

                  {status === "error" && (
                    <p id="login-error" className="lg-error" role="alert">
                      {errorCode === "AccessDenied"
                        ? "Email ini tidak terdaftar. Gunakan email kampus yang terdaftar pada mata kuliah Anda."
                        : errorCode === "EmailSignin"
                          ? "Link masuk gagal dikirim. Jika Anda baru saja meminta link, periksa inbox dan folder spam, atau coba lagi dalam 15 menit."
                          : "Link masuk gagal dikirim. Periksa koneksi Anda, lalu coba lagi."}
                    </p>
                  )}
                </form>

                {isDev && (
                  <div className="lg-dev">
                    <p className="lg-dev-title">Mode pengembangan: masuk tanpa link email</p>
                    <button
                      type="button"
                      className="lg-dev-btn"
                      disabled={status === "loading" || !email}
                      onClick={() => handleDevLogin()}
                    >
                      {status === "loading"
                        ? "Masuk…"
                        : email
                          ? `Masuk langsung sebagai ${email}`
                          : "Ketik email di atas untuk masuk langsung"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
        </div>
      </div>
    </>
  )
}
