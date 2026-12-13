import Image from "next/image"
import Link from "next/link"
import UserMenu from "./UserMenu"
import ImpersonationBackButton from "@/app/dashboard/ImpersonationBackButton"

type Viewing = {
  /** Name (or NRP) of the student an admin is looking at. */
  name: string
  nrp?: string | null
  /** True when viewing via the impersonation cookie, false for the legacy ?viewAs link. */
  impersonating: boolean
}

type Props = {
  email: string
  /** The signed-in person's own name, if they have a student record. */
  name?: string | null
  isAdmin?: boolean
  viewing?: Viewing | null
}

/** Short display name and initials for the header: "Sheila Vania Putri" → "Sheila V." / "SV". */
function identity(name: string | null | undefined, email: string) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean)
  const local = email.split("@")[0] ?? ""
  if (parts.length > 1) {
    return { short: `${parts[0]} ${parts[1][0]}.`, initials: (parts[0][0] + parts[1][0]).toUpperCase() }
  }
  const single = parts[0] ?? local
  return { short: single, initials: single.slice(0, 2).toUpperCase() }
}

export default function AppHeader({ email, name, isAdmin = false, viewing = null }: Props) {
  const { short, initials } = identity(name, email)

  return (
    <>
      <style>{`
        .ah {
          --ah-wine: #7A2340;
          --ah-avatar: #F6D98A;
          --ah-avatar-ink: #561629;
          --ah-ink: #2B2522;
          --ah-ink-soft: #645A55;
          --ah-line: #E2DEDC;
          --ah-ground: #F2F1F0;
          --ah-blue: #0A6FB0;
          font-family: 'Sora', system-ui, sans-serif;
        }
        .ah *, .ah *::before, .ah *::after { box-sizing: border-box; margin: 0; padding: 0; }
        .ah-bar { background: var(--ah-wine); color: #fff; }
        .ah-bar-in {
          min-height: 72px;
          padding: 12px 40px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .ah-bar :focus-visible { outline: 3px solid #fff; outline-offset: 2px; border-radius: 6px; }
        .ah-brand {
          display: flex;
          align-items: center;
          gap: 14px;
          text-decoration: none;
          min-width: 0;
        }
        .ah-seal {
          flex-shrink: 0;
          width: 44px;
          height: 44px;
          border-radius: 50%;
          background: #fff;
          display: grid;
          place-items: center;
        }
        .ah-seal img { width: 30px; height: auto; display: block; }
        .ah-brand-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .ah-title {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 20px;
          line-height: 1.15;
          color: #fff;
        }
        .ah-sub {
          font-size: 12px;
          line-height: 1.3;
          color: rgba(255,255,255,.86);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* User menu */
        .um { position: relative; flex-shrink: 0; }
        .um-trigger {
          display: flex;
          align-items: center;
          gap: 10px;
          font: inherit;
          color: #fff;
          background: rgba(255,255,255,.06);
          border: 1px solid rgba(255,255,255,.28);
          border-radius: 999px;
          padding: 5px 14px 5px 5px;
          cursor: pointer;
          text-align: left;
        }
        .um-trigger:hover { background: rgba(255,255,255,.12); }
        .um-trigger[aria-expanded="true"] { background: rgba(255,255,255,.14); }
        .um-avatar {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: var(--ah-avatar);
          color: var(--ah-avatar-ink);
          display: grid;
          place-items: center;
          font-size: 13px;
          font-weight: 600;
        }
        .um-id { display: flex; flex-direction: column; min-width: 0; }
        .um-name { font-size: 13px; font-weight: 600; line-height: 1.25; }
        .um-email { font-size: 12px; line-height: 1.3; color: rgba(255,255,255,.86); }
        .um-chevron { flex-shrink: 0; margin-left: 4px; transition: transform .15s; }
        .um-trigger[aria-expanded="true"] .um-chevron { transform: rotate(180deg); }
        .um-menu {
          position: absolute;
          right: 0;
          top: calc(100% + 8px);
          z-index: 20;
          min-width: 220px;
          background: #fff;
          color: var(--ah-ink);
          border: 1px solid var(--ah-line);
          border-radius: 8px;
          box-shadow: 0 10px 28px rgba(58, 18, 32, .16);
          padding: 6px;
        }
        .um-menu-email {
          display: none;
          font-size: 12px;
          color: var(--ah-ink-soft);
          padding: 8px 10px 6px;
          word-break: break-all;
        }
        .ah .um-item {
          display: block;
          width: 100%;
          font: inherit;
          font-size: 14px;
          text-align: left;
          color: var(--ah-ink);
          background: none;
          border: none;
          border-radius: 5px;
          padding: 10px;
          cursor: pointer;
          text-decoration: none;
        }
        .ah .um-item:hover { background: var(--ah-ground); }
        .ah .um-menu :focus-visible { outline-color: var(--ah-blue); outline-offset: -2px; }

        /* Admin viewing a student */
        .ah-viewing { background: #EAF2F9; border-bottom: 1px solid #C9DDEE; color: var(--ah-ink); }
        .ah-viewing-in {
          padding: 10px 40px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          font-size: 14px;
          line-height: 1.5;
        }
        .ah-viewing strong { font-weight: 600; }
        .ah-nrp { color: var(--ah-ink-soft); font-variant-numeric: tabular-nums; }
        .ah .ah-back {
          font: inherit;
          font-size: 13px;
          font-weight: 500;
          color: var(--ah-blue);
          background: #fff;
          border: 1px solid #B7D0E6;
          border-radius: 5px;
          padding: 6px 12px;
          cursor: pointer;
          text-decoration: none;
          white-space: nowrap;
        }
        .ah .ah-back:hover { border-color: var(--ah-blue); }
        .ah-viewing :focus-visible { outline: 3px solid var(--ah-blue); outline-offset: 2px; border-radius: 5px; }

        @media (max-width: 640px) {
          .ah-bar-in { min-height: 64px; padding: 10px 16px; gap: 10px; }
          .ah-seal { width: 38px; height: 38px; }
          .ah-seal img { width: 26px; }
          .ah-title { font-size: 17px; }
          .ah-sub { display: none; }
          .um-id { display: none; }
          .um-trigger { padding: 4px 10px 4px 4px; gap: 6px; }
          .um-menu-email { display: block; }
          .ah-viewing-in { flex-direction: column; align-items: flex-start; padding: 12px 16px; }
        }
      `}</style>

      <div className="ah">
        <header className="ah-bar">
          <div className="ah-bar-in">
            <Link href="/dashboard" className="ah-brand">
              <span className="ah-seal">
                <Image src="/logowm.png" alt="" width={899} height={1002} priority />
              </span>
              <span className="ah-brand-text">
                <span className="ah-title">Nilai dan Evaluasi</span>
                <span className="ah-sub">Universitas Katolik Widya Mandala Surabaya</span>
              </span>
            </Link>
            <UserMenu name={short} email={email} initials={initials} adminHref={isAdmin ? "/admin/kuliah" : undefined} />
          </div>
        </header>

        {viewing && (
          <div className="ah-viewing" role="status">
            <div className="ah-viewing-in">
              <span>
                Anda melihat halaman milik <strong>{viewing.name}</strong>
                {viewing.nrp && <span className="ah-nrp"> ({viewing.nrp})</span>}
              </span>
              {viewing.impersonating ? (
                <ImpersonationBackButton className="ah-back" />
              ) : (
                <Link href="/admin" className="ah-back">
                  Kembali ke admin
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
