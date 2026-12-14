import Image from "next/image"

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

/**
 * Animated brand panel for the login screen: rays fan out, then drift slowly
 * around a softly breathing halo while the crest floats.
 */
export default function LoginCrest() {
  return (
    <aside className="lc">
      <style>{`
        .lc {
          position: relative;
          overflow: hidden;
          background: radial-gradient(120% 90% at 50% 40%, #8A2A4A 0%, #7A2340 45%, #5E1A31 100%);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 22px;
          padding: 40px 28px;
          isolation: isolate;
        }
        .lc-rays {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: -1;
        }
        .lc-spin {
          transform-origin: 0 0;
          animation: lc-spin 140s linear infinite;
        }
        .lc-rays polygon {
          fill: #fff;
          transform-origin: 0 0;
          animation: lc-fan 1100ms cubic-bezier(.2,.7,.2,1) both;
        }
        .lc-rays polygon.short { fill-opacity: .08; }
        .lc-rays polygon.long  { fill-opacity: .15; }
        .lc-halo {
          transform-origin: 0 0;
          animation: lc-breathe 6s ease-in-out 1.2s infinite;
        }

        .lc-mark {
          position: relative;
          width: min(160px, 48%);
          animation: lc-rise 900ms 200ms cubic-bezier(.2,.7,.2,1) both;
        }
        .lc-logo {
          display: block;
          width: 100%;
          height: auto;
          filter: drop-shadow(0 10px 24px rgba(40, 10, 20, .35));
          animation: lc-float 7s ease-in-out 1.1s infinite;
        }
        .lc-uni {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 500;
          font-size: 16px;
          line-height: 1.35;
          letter-spacing: .01em;
          color: rgba(255, 255, 255, .92);
          text-align: center;
          max-width: 17em;
          text-wrap: balance;
          animation: lc-fade 800ms 550ms ease-out both;
        }

        @keyframes lc-fan {
          from { transform: scale(.2) rotate(-12deg); opacity: 0; }
          to   { transform: scale(1)  rotate(0);      opacity: 1; }
        }
        @keyframes lc-spin    { to { transform: rotate(360deg); } }
        @keyframes lc-breathe {
          0%, 100% { transform: scale(1);    opacity: .55; }
          50%      { transform: scale(1.12); opacity: .85; }
        }
        @keyframes lc-rise {
          from { transform: translateY(14px) scale(.94); opacity: 0; }
          to   { transform: none;                         opacity: 1; }
        }
        @keyframes lc-float {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-6px); }
        }
        @keyframes lc-fade {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: none; }
        }

        @media (max-width: 760px) {
          .lc {
            flex-direction: row;
            justify-content: flex-start;
            gap: 16px;
            padding: 20px 24px;
          }
          .lc-mark { width: 56px; }
          .lc-uni { font-size: 15px; text-align: left; }
        }

        @media (prefers-reduced-motion: reduce) {
          .lc-spin, .lc-rays polygon, .lc-halo, .lc-mark, .lc-logo, .lc-uni { animation: none; }
        }
      `}</style>

      <svg
        className="lc-rays"
        viewBox="-100 -100 200 200"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="lc-fade" cx="0" cy="0" r="120" gradientUnits="userSpaceOnUse">
            <stop offset="0.25" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lc-glow" cx="0" cy="0" r="55" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity=".28" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="lc-mask" maskUnits="userSpaceOnUse" x="-200" y="-200" width="400" height="400">
            <rect x="-200" y="-200" width="400" height="400" fill="url(#lc-fade)" />
          </mask>
        </defs>
        <circle className="lc-halo" cx="0" cy="0" r="55" fill="url(#lc-glow)" />
        <g mask="url(#lc-mask)">
          <g className="lc-spin">
            {RAYS.map((r, i) => (
              <polygon
                key={i}
                points={r.points}
                className={r.long ? "long" : "short"}
                style={{ animationDelay: `${r.delay}ms` }}
              />
            ))}
          </g>
        </g>
      </svg>

      <div className="lc-mark">
        <Image
          src="/logowm.png"
          alt="Logo Universitas Katolik Widya Mandala Surabaya"
          width={899}
          height={1002}
          className="lc-logo"
          priority
        />
      </div>
      <p className="lc-uni">Universitas Katolik Widya Mandala Surabaya</p>
    </aside>
  )
}
