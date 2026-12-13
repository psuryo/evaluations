"use client"

import { signIn } from "next-auth/react"
import { useState } from "react"
import Image from "next/image"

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

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .login-page {
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f5f4f0;
          padding: 24px;
          font-family: 'Sora', system-ui, sans-serif;
        }

        .login-card {
          display: flex;
          width: 100%;
          max-width: 740px;
          min-height: 460px;
          background: #fff;
          border-radius: 16px;
          overflow: hidden;
          border: 0.5px solid rgba(0,0,0,0.08);
          box-shadow: 0 2px 24px rgba(0,0,0,0.04);
        }

        /* ── Left panel ── */
        .login-main {
          flex: 1;
          padding: 52px 48px;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }

        .wordmark {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 20px;
          color: #111;
          margin-bottom: 52px;
          letter-spacing: -0.3px;
        }

        .login-heading {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 32px;
          font-weight: 600;
          color: #111;
          line-height: 1.15;
          margin-bottom: 8px;
        }

        .login-sub {
          font-size: 14px;
          color: #6B7280;
          font-weight: 300;
          margin-bottom: 36px;
          line-height: 1.5;
        }

        .field-label {
          display: block;
          font-size: 12px;
          font-weight: 500;
          letter-spacing: 0.07em;
          text-transform: uppercase;
          color: #6B7280;
          margin-bottom: 8px;
        }

        .email-input {
          width: 100%;
          font-family: inherit;
          font-size: 15px;
          padding: 12px 14px;
          border: 0.5px solid rgba(0,0,0,0.15);
          border-radius: 8px;
          background: #fafaf8;
          color: #111;
          outline: none;
          transition: border-color 0.15s, background 0.15s;
          margin-bottom: 12px;
        }
        .email-input::placeholder { color: #767676; }
        .email-input:focus {
          border-color: #555;
          background: #fff;
        }

        .send-btn {
          width: 100%;
          padding: 13px;
          font-family: inherit;
          font-size: 14px;
          font-weight: 500;
          color: #fff;
          background: #111;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          letter-spacing: 0.02em;
          transition: opacity 0.15s, transform 0.1s;
        }
        .send-btn:hover:not(:disabled) { opacity: 0.8; }
        .send-btn:active:not(:disabled) { transform: scale(0.99); }
        .send-btn:disabled { opacity: 0.4; cursor: default; }

        .dev-box {
          margin-top: 20px;
          padding: 14px;
          border-radius: 8px;
          background: #fdf8f6;
          border: 1px dashed #ea580c;
        }
        .dev-title {
          font-size: 12px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #c2410c;
          margin-bottom: 8px;
        }
        .dev-btn {
          width: 100%;
          padding: 10px;
          font-family: inherit;
          font-size: 13px;
          font-weight: 500;
          color: #fff;
          background: #ea580c;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          transition: opacity 0.15s;
        }
        .dev-btn:hover:not(:disabled) { opacity: 0.85; }
        .dev-btn:disabled { opacity: 0.5; cursor: default; }

        .success-box {
          background: #f2faf6;
          border: 0.5px solid #a8d8bc;
          border-radius: 8px;
          padding: 16px 18px;
          font-size: 14px;
          color: #2d6e4e;
          line-height: 1.6;
          margin-bottom: 8px;
        }
        .success-box strong { font-weight: 500; }

        .error-msg {
          font-size: 13px;
          color: #c0392b;
          margin-top: 8px;
        }

        .hint {
          font-size: 12px;
          color: #6b6b6b;
          margin-top: 20px;
          line-height: 1.6;
        }

        /* ── Right panel ── */
        .login-aside {
          width: 196px;
          background: #141414;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          padding: 28px;
          gap: 20px;
        }

        .aside-desc {
          font-size: 14px;
          color: #5b6170;
          line-height: 1.65;
          text-align: center;
          font-family: 'Sora', system-ui, sans-serif;
        }

        .aside-logo {
        width: 70%;
        height: auto;        /* keeps proportions */
        object-fit: contain;
        }

        @media (max-width: 580px) {
          .login-aside { display: none; }
          .login-main { padding: 40px 28px; }
        }
      `}</style>

      <div className="login-page">
        <div className="login-card">
          <div className="login-main">
            <p className="wordmark">Nilai dan Evaluasi</p>

            {status === "sent" ? (
              <>
                <h1 className="login-heading">Cek email Anda</h1>
                <p className="login-sub">Link masuk sedang dikirim.</p>
                <div className="success-box">
                  Kami telah mengirim link masuk ke <strong>{email}</strong>.
                  Klik link di email tersebut untuk melanjutkan — tanpa kata sandi.
                </div>
                <p className="hint">Belum menerima? Periksa folder spam.</p>
              </>
            ) : (
              <>
                <h1 className="login-heading">Masuk</h1>
                <p className="login-sub">
                  Masukkan email kampus Anda, kami akan mengirimkan link untuk masuk.
                </p>

                <form onSubmit={handleSubmit}>
                  <label className="field-label" htmlFor="email">
                    Alamat email
                  </label>
                  <input
                    id="email"
                    className="email-input"
                    type="email"
                    placeholder="student@ukwms.ac.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                  <button
                    className="send-btn"
                    type="submit"
                    disabled={status === "loading"}
                  >
                    {status === "loading" ? "Mengirim…" : "Kirim link masuk"}
                  </button>

                  {status === "error" && (
                    <p className="error-msg">
                      {errorCode === "AccessDenied"
                        ? "Email ini tidak terdaftar. Gunakan email kampus yang terdaftar pada mata kuliah Anda."
                        : errorCode === "EmailSignin"
                          ? "Link masuk gagal dikirim. Jika Anda baru saja meminta link, periksa inbox (dan folder spam) atau coba lagi dalam 15 menit."
                          : "Terjadi kesalahan. Silakan coba lagi."}
                    </p>
                  )}
                </form>

                {isDev && (
                  <div className="dev-box">
                    <p className="dev-title">⚡ Localhost Dev: Bypass Magic Link</p>
                    <button
                      type="button"
                      className="dev-btn"
                      disabled={status === "loading" || !email}
                      onClick={() => handleDevLogin()}
                    >
                      {status === "loading" ? "Masuk…" : email ? `Masuk langsung sebagai ${email}` : "Ketik email di atas untuk masuk langsung"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <aside className="login-aside">
            <Image
              src="/logowm.png"
              alt="Logo Universitas Katolik Widya Mandala Surabaya"
              width={899}
              height={1002}
              className="aside-logo"
              priority
            />
            <p className="aside-desc">Universitas Katolik Widya Mandala Surabaya</p>
          </aside>
        </div>
      </div>
    </>
  )
}

