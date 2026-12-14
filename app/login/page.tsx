"use client"

import { signIn } from "next-auth/react"
import { useState } from "react"
import LoginCrest from "@/app/src/components/LoginCrest"

const isDev = process.env.NODE_ENV === "development"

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

  const loading = status === "loading"

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Spectral:wght@400;500;600&family=Sora:wght@300;400;500;600&display=swap');

        .lg {
          --red: #7A2340;
          --red-deep: #611B33;
          --blue: #0A6FB0;
          --ink: #221D1B;
          --ink-soft: #6B615C;
          --paper: #FFFFFF;
          --line: #DDD7D3;
          --ease: cubic-bezier(.2,.7,.2,1);

          position: relative;
          min-height: 100dvh;
          display: grid;
          place-items: center;
          padding: 32px 20px;
          background: #F3F2F0;
          color: var(--ink);
          font-family: 'Sora', system-ui, sans-serif;
          overflow: hidden;
          isolation: isolate;
        }
        .lg *, .lg *::before, .lg *::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* Two faint, slow-drifting washes behind the card */
        .lg::before, .lg::after {
          content: "";
          position: absolute;
          z-index: -1;
          width: 520px;
          height: 520px;
          border-radius: 50%;
          filter: blur(90px);
          opacity: .35;
          pointer-events: none;
        }
        .lg::before {
          background: #E8C9D3;
          top: -180px; left: -140px;
          animation: lg-drift 22s ease-in-out infinite alternate;
        }
        .lg::after {
          background: #CFE1EE;
          bottom: -200px; right: -160px;
          animation: lg-drift 26s ease-in-out infinite alternate-reverse;
        }
        @keyframes lg-drift {
          to { transform: translate(90px, 60px) scale(1.1); }
        }

        .lg-panel {
          width: 100%;
          max-width: 880px;
          min-height: 540px;
          display: grid;
          grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
          background: var(--paper);
          border-radius: 18px;
          overflow: hidden;
          box-shadow:
            0 1px 2px rgba(34, 29, 27, .04),
            0 24px 60px -24px rgba(34, 29, 27, .18);
          animation: lg-card 800ms var(--ease) both;
        }
        @keyframes lg-card {
          from { opacity: 0; transform: translateY(18px) scale(.985); }
          to   { opacity: 1; transform: none; }
        }

        /* ── Form side ── */
        .lg-main {
          display: flex;
          align-items: center;
          padding: 56px clamp(28px, 6vw, 64px);
        }
        .lg-form-wrap { width: 100%; max-width: 340px; }

        /* Staggered reveal; each child sets --i */
        .lg-in {
          animation: lg-up 650ms var(--ease) both;
          animation-delay: calc(300ms + var(--i, 0) * 70ms);
        }
        @keyframes lg-up {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: none; }
        }

        .lg-app {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          font-weight: 500;
          letter-spacing: .08em;
          text-transform: uppercase;
          color: var(--red);
          margin-bottom: 26px;
        }
        .lg-app::before {
          content: "";
          width: 18px;
          height: 1.5px;
          background: currentColor;
          transform-origin: left;
          animation: lg-line 700ms 500ms var(--ease) both;
        }
        @keyframes lg-line { from { transform: scaleX(0); } }

        .lg-h1 {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 500;
          font-size: 46px;
          line-height: 1;
          letter-spacing: -0.02em;
          margin-bottom: 14px;
        }
        .lg-sub {
          font-size: 15px;
          line-height: 1.65;
          font-weight: 300;
          color: var(--ink-soft);
          margin-bottom: 32px;
        }

        .lg-label {
          display: block;
          font-size: 13px;
          font-weight: 500;
          margin-bottom: 8px;
        }
        .lg-input {
          width: 100%;
          font: inherit;
          font-size: 16px;
          padding: 13px 15px;
          border: 1px solid var(--line);
          border-radius: 10px;
          background: #FCFBFB;
          color: var(--ink);
          margin-bottom: 14px;
          transition: border-color .2s, box-shadow .2s, background-color .2s;
        }
        .lg-input::placeholder { color: #8F8580; }
        .lg-input:hover { border-color: #BDB3AE; }
        .lg-input:focus {
          outline: none;
          background: #fff;
          border-color: var(--blue);
          box-shadow: 0 0 0 4px rgba(10, 111, 176, .16);
        }
        .lg-input[aria-invalid="true"] {
          border-color: var(--red);
          animation: lg-shake 380ms ease-in-out;
        }
        @keyframes lg-shake {
          20%, 60% { transform: translateX(-5px); }
          40%, 80% { transform: translateX(5px); }
        }

        .lg-btn {
          position: relative;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 14px;
          font: inherit;
          font-size: 15px;
          font-weight: 500;
          color: #fff;
          background: var(--red);
          border: none;
          border-radius: 10px;
          cursor: pointer;
          overflow: hidden;
          transition: background .2s, transform .15s, box-shadow .2s;
        }
        .lg-btn:hover:not(:disabled) {
          background: var(--red-deep);
          box-shadow: 0 10px 24px -12px rgba(122, 35, 64, .7);
        }
        .lg-btn:active:not(:disabled) { transform: scale(.985); }
        .lg-btn:disabled { opacity: .7; cursor: default; }
        .lg-btn:focus-visible,
        .lg-dev-btn:focus-visible {
          outline: 3px solid var(--blue);
          outline-offset: 2px;
        }
        .lg-arrow { transition: transform .25s var(--ease); }
        .lg-btn:hover:not(:disabled) .lg-arrow { transform: translateX(4px); }

        .lg-spin {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 2px solid rgba(255,255,255,.35);
          border-top-color: #fff;
          animation: lg-rot .7s linear infinite;
        }
        @keyframes lg-rot { to { transform: rotate(360deg); } }

        .lg-error {
          font-size: 14px;
          line-height: 1.55;
          color: var(--red-deep);
          margin-top: 14px;
          padding-left: 12px;
          border-left: 2px solid var(--red);
          animation: lg-up 350ms var(--ease) both;
        }

        /* Sent state */
        .lg-check {
          width: 52px;
          height: 52px;
          margin-bottom: 24px;
          color: var(--blue);
        }
        .lg-check circle {
          fill: rgba(10, 111, 176, .08);
          stroke: currentColor;
          stroke-width: 1.5;
          stroke-dasharray: 151;
          --len: 151;
          animation: lg-draw 700ms 150ms var(--ease) both;
          transform: rotate(-90deg);
          transform-origin: center;
        }
        .lg-check path {
          fill: none;
          stroke: currentColor;
          stroke-width: 2;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 32;
          --len: 32;
          animation: lg-draw 450ms 650ms var(--ease) both;
        }
        @keyframes lg-draw { from { stroke-dashoffset: var(--len); } to { stroke-dashoffset: 0; } }

        .lg-sent {
          font-size: 15px;
          line-height: 1.65;
          padding: 16px 18px;
          border-radius: 10px;
          background: #F3F8FC;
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
          border-radius: 10px;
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
          border-radius: 7px;
          cursor: pointer;
        }
        .lg-dev-btn:disabled { opacity: .5; cursor: default; }

        @media (max-width: 760px) {
          .lg { padding: 0; place-items: stretch; background: var(--paper); }
          .lg::before, .lg::after { display: none; }
          .lg-panel {
            max-width: none;
            min-height: 100dvh;
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto 1fr;
            border-radius: 0;
            box-shadow: none;
          }
          .lg-main { align-items: flex-start; padding: 40px 24px 56px; }
          .lg-h1 { font-size: 40px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .lg::before, .lg::after, .lg-panel, .lg-in, .lg-app::before,
          .lg-input[aria-invalid="true"], .lg-error, .lg-check circle, .lg-check path {
            animation: none;
          }
          .lg-spin { animation-duration: 1.6s; }
        }
      `}</style>

      <div className="lg">
        <div className="lg-panel">
          <LoginCrest />

          <main className="lg-main">
            {/* Keyed so switching between form and "sent" replays the reveal */}
            <div className="lg-form-wrap" key={status === "sent" ? "sent" : "form"}>
              <p className="lg-app lg-in" style={{ "--i": 0 } as React.CSSProperties}>
                Nilai dan Evaluasi
              </p>

              {status === "sent" ? (
                <>
                  <svg className="lg-check lg-in" viewBox="0 0 52 52" aria-hidden="true" style={{ "--i": 1 } as React.CSSProperties}>
                    <circle cx="26" cy="26" r="24" />
                    <path d="M16 27l7 7 13-15" />
                  </svg>
                  <h1 className="lg-h1 lg-in" style={{ "--i": 2 } as React.CSSProperties}>
                    Cek email Anda
                  </h1>
                  <p className="lg-sub lg-in" style={{ "--i": 3 } as React.CSSProperties}>
                    Link masuk sudah dikirim. Tidak perlu kata sandi.
                  </p>
                  <div className="lg-sent lg-in" role="status" style={{ "--i": 4 } as React.CSSProperties}>
                    Buka email yang kami kirim ke <strong>{email}</strong>, lalu klik link di dalamnya
                    untuk masuk.
                  </div>
                  <p className="lg-hint lg-in" style={{ "--i": 5 } as React.CSSProperties}>
                    Belum ada di inbox? Periksa folder spam, atau{" "}
                    <button type="button" className="lg-link" onClick={() => setStatus("idle")}>
                      gunakan email lain
                    </button>
                    .
                  </p>
                </>
              ) : (
                <>
                  <h1 className="lg-h1 lg-in" style={{ "--i": 1 } as React.CSSProperties}>
                    Masuk
                  </h1>
                  <p className="lg-sub lg-in" style={{ "--i": 2 } as React.CSSProperties}>
                    Masukkan email kampus Anda. Kami akan mengirim link untuk masuk, tanpa kata sandi.
                  </p>

                  <form onSubmit={handleSubmit} className="lg-in" style={{ "--i": 3 } as React.CSSProperties}>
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
                    <button className="lg-btn" type="submit" disabled={loading}>
                      {loading ? (
                        <>
                          <span className="lg-spin" aria-hidden="true" />
                          Mengirim link…
                        </>
                      ) : (
                        <>
                          Kirim link masuk
                          <svg className="lg-arrow" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                            <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </>
                      )}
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
                    <div className="lg-dev lg-in" style={{ "--i": 4 } as React.CSSProperties}>
                      <p className="lg-dev-title">Mode pengembangan: masuk tanpa link email</p>
                      <button
                        type="button"
                        className="lg-dev-btn"
                        disabled={loading || !email}
                        onClick={() => handleDevLogin()}
                      >
                        {loading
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
