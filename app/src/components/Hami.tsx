/**
 * Hami, "Sahabat Belajarmu": a hamster in a graduation cap and gown.
 * Pure inline SVG (no images, no client JS), so it can render anywhere.
 *
 * Expressions follow the character sheet:
 *   grading   – Memberi Penilaian (tablet + pencil)
 *   proud     – Prestasi Baik (fists up, sparkles)
 *   thumbsup  – Ada Peningkatan (wink, thumbs up)
 *   thinking  – Perlu Perbaikan (paw on chin, "?")
 *   love      – Apresiasi Teman (holding a heart)
 *   sad       – Nilai sangat rendah (worried brows, a tear)
 */
export type HamiExpression = "grading" | "proud" | "thumbsup" | "thinking" | "love" | "sad"

const C = {
  fur: "#EBA765",
  cream: "#FFF4E6",
  paw: "#F9DCC0",
  pawLine: "#E2B48C",
  pink: "#F7B3B8",
  blush: "#F59AA6",
  navy: "#2E3768",
  navyDark: "#222A52",
  gold: "#F2B53A",
  goldDark: "#D9962A",
  ink: "#2A1A14",
  mouth: "#B4434F",
  tongue: "#EF8A96",
}

/** A sleeve from the shoulder to the wrist, a gold cuff, then the paw. */
function Arm({ from, to, children }: { from: [number, number]; to: [number, number]; children?: React.ReactNode }) {
  const [x1, y1] = from
  const [x2, y2] = to
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const px = x2 + ((x2 - x1) / len) * 7
  const py = y2 + ((y2 - y1) / len) * 7
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.navy} strokeWidth="15" strokeLinecap="round" />
      <circle cx={x2} cy={y2} r="7.8" fill={C.gold} />
      {children}
      <circle cx={px} cy={py} r="7.5" fill={C.paw} stroke={C.pawLine} strokeWidth="1" />
    </g>
  )
}

function Sparkle({ x, y, s, className }: { x: number; y: number; s: number; className?: string }) {
  return (
    <path
      className={className}
      d={`M${x} ${y - s} Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y} Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s} Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y} Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s} Z`}
      fill={C.gold}
    />
  )
}

function Eyes({ expression }: { expression: HamiExpression }) {
  const stroke = { fill: "none", stroke: C.ink, strokeWidth: 3.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const }
  const happy = (x: number) => <path d={`M${x - 7} 78 q7 -9 14 0`} {...stroke} />
  const open = (x: number, dx = 0, dy = 0) => (
    <>
      <circle cx={x} cy="76" r="8.2" fill={C.ink} />
      <circle cx={x - 2.8 + dx} cy={73 + dy} r="3" fill="#fff" />
      <circle cx={x + 2.8 + dx} cy={79.2 + dy} r="1.4" fill="#fff" />
    </>
  )

  switch (expression) {
    case "proud":
      // Squeezed with joy: > <
      return (
        <g>
          <path d="M49 71 L60 76.5 L49 82" {...stroke} />
          <path d="M91 71 L80 76.5 L91 82" {...stroke} />
        </g>
      )
    case "thumbsup":
    case "love":
      return <g>{happy(55)}{happy(85)}</g>
    case "thinking":
      // Glancing up, one brow raised
      return (
        <>
          <g fill="none" stroke="#B8702F" strokeWidth="2.6" strokeLinecap="round">
            <path d="M48 65 q7 -1.5 14 0.5" />
            <path d="M78 63 q7 -5 14 -1" />
          </g>
          <g className="hm-eyes">{open(55, 1.2, -0.8)}{open(85, 1.2, -0.8)}</g>
        </>
      )
    case "sad":
      return (
        <>
          <g fill="none" stroke="#B8702F" strokeWidth="2.6" strokeLinecap="round">
            <path d="M48 66.5 q7 -1 14 -4" />
            <path d="M78 62.5 q7 3 14 4" />
          </g>
          <g className="hm-eyes">{open(55, 0, 1)}{open(85, 0, 1)}</g>
          <path className="hm-tear" d="M47 84 q-3.5 5.5 0 7.5 q3.5 -2 0 -7.5 z" fill="#8FC6EA" />
        </>
      )
    default:
      return <g className="hm-eyes">{open(55)}{open(85)}</g>
  }
}

function Mouth({ expression }: { expression: HamiExpression }) {
  const teeth = (y: number) => (
    <>
      <rect x="66.5" y={y} width="7" height="5.5" rx="1.2" fill="#fff" stroke="#D9C6B4" strokeWidth=".8" />
      <line x1="70" y1={y} x2="70" y2={y + 5.5} stroke="#D9C6B4" strokeWidth=".8" />
    </>
  )
  const openMouth = (deep: number, half: number) => (
    <>
      <path d={`M${70 - half} 89 Q70 ${89 + deep * 2} ${70 + half} 89 Z`} fill={C.mouth} />
      <ellipse cx="70" cy={89 + deep * 0.72} rx={half * 0.5} ry={deep * 0.22} fill={C.tongue} />
      {teeth(89)}
    </>
  )

  switch (expression) {
    case "proud":
      return openMouth(17, 12)
    case "love":
      return openMouth(11, 9)
    case "thumbsup":
      return openMouth(8, 8)
    case "thinking":
      // A small, unsure "hmm" pushed to one side
      return (
        <>
          <path d="M66 95 q4 -2.2 9 0.4" fill="none" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" />
          {teeth(88.5)}
        </>
      )
    case "sad":
      return (
        <>
          <path d="M63 97 q7 -6.5 14 0" fill="none" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" />
          {teeth(88.5)}
        </>
      )
    default:
      // Content cat-like "w" smile
      return (
        <>
          <path d="M63 89 q3.5 4.5 7 0 q3.5 4.5 7 0" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" />
          {teeth(89.5)}
        </>
      )
  }
}

function Extras({ expression }: { expression: HamiExpression }) {
  switch (expression) {
    case "grading":
      return (
        <>
          {/* Tablet */}
          <rect x="56" y="103" width="42" height="33" rx="5" fill="#5E6474" />
          <rect x="60" y="107" width="34" height="25" rx="2.5" fill="#DDE1E8" />
          <rect x="66" y="123" width="5" height="5" rx="1" fill="#8C93A3" />
          <rect x="74" y="118" width="5" height="10" rx="1" fill="#8C93A3" />
          <rect x="82" y="112" width="5" height="16" rx="1" fill="#8C93A3" />
          <Arm from={[40, 118]} to={[50, 126]} />
          <Arm from={[101, 120]} to={[104, 110]}>
            {/* Pencil */}
            <g transform="rotate(25 106 96)">
              <rect x="103.5" y="76" width="5" height="24" rx="1" fill={C.gold} />
              <polygon points="103.5,100 108.5,100 106,106" fill="#F4D7A8" />
              <rect x="103.5" y="73" width="5" height="4" rx="1" fill="#F08A8A" />
            </g>
          </Arm>
        </>
      )
    case "proud":
      return (
        <>
          <Arm from={[40, 120]} to={[45, 109]} />
          <Arm from={[100, 120]} to={[95, 109]} />
          <g className="hm-spark">
            <Sparkle x={118} y={20} s={7} />
            <Sparkle x={130} y={38} s={4} />
            <Sparkle x={14} y={98} s={4} />
          </g>
          <g className="hm-spark hm-spark-2">
            <rect x="122" y="96" width="5" height="3" fill={C.navy} transform="rotate(-40 124 97)" />
            <rect x="10" y="74" width="5" height="3" fill="#EF4F5F" transform="rotate(30 12 75)" />
            <circle cx="126" cy="64" r="2.2" fill="#EF4F5F" />
          </g>
        </>
      )
    case "thumbsup":
      return (
        <>
          <Arm from={[40, 118]} to={[50, 127]} />
          <Arm from={[100, 122]} to={[106, 110]}>
            <ellipse cx="110" cy="94" rx="3.4" ry="6" fill={C.paw} stroke={C.pawLine} strokeWidth="1" />
          </Arm>
          <g className="hm-spark" stroke={C.gold} strokeWidth="3" strokeLinecap="round">
            <line x1="116" y1="22" x2="120" y2="12" />
            <line x1="123" y1="28" x2="132" y2="22" />
            <line x1="125" y1="37" x2="134" y2="37" />
          </g>
        </>
      )
    case "thinking":
      return (
        <>
          <Arm from={[40, 118]} to={[50, 127]} />
          <Arm from={[102, 124]} to={[90, 112]} />
          <text className="hm-q" x="112" y="26" fontSize="26" fontWeight="800" fill={C.navy} fontFamily="system-ui, sans-serif">
            ?
          </text>
        </>
      )
    case "sad":
      return (
        <>
          <Arm from={[40, 118]} to={[52, 126]} />
          <Arm from={[100, 118]} to={[88, 126]} />
        </>
      )
    case "love":
      return (
        <>
          <path
            className="hm-heart"
            d="M70 137 C52 125 45 114 51 106 C56 99 65 100 70 107 C75 100 84 99 89 106 C95 114 88 125 70 137 Z"
            fill="#EF4F5F"
          />
          <path d="M56 107 q3 -4 7 -2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
          <Arm from={[38, 120]} to={[44, 114]} />
          <Arm from={[102, 120]} to={[96, 114]} />
          <path
            className="hm-spark"
            d="M120 30 C113 25 111 21 113 18 C115 15 118 16 120 19 C122 16 125 15 127 18 C129 21 127 25 120 30 Z"
            fill="#EF4F5F"
          />
        </>
      )
  }
}

export default function Hami({ expression, className }: { expression: HamiExpression; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 140 140" aria-hidden="true">
      {/* Gown with a gold V collar */}
      <path d="M24 140 C24 114 40 102 70 102 C100 102 116 114 116 140 Z" fill={C.navy} />
      <polygon points="55,103 70,127 85,103" fill={C.cream} />
      <path d="M53 103 L70 129 L87 103" fill="none" stroke={C.gold} strokeWidth="4.5" strokeLinejoin="round" />

      {/* Ears */}
      <circle cx="28" cy="52" r="12" fill={C.fur} />
      <circle cx="28" cy="53" r="6.5" fill={C.pink} />
      <circle cx="112" cy="52" r="12" fill={C.fur} />
      <circle cx="112" cy="53" r="6.5" fill={C.pink} />

      {/* Head, muzzle, cheeks */}
      <ellipse cx="70" cy="72" rx="46" ry="37" fill={C.fur} />
      <ellipse cx="70" cy="86" rx="30" ry="21" fill={C.cream} />
      <ellipse cx="44" cy="89" rx="14" ry="11" fill={C.cream} />
      <ellipse cx="96" cy="89" rx="14" ry="11" fill={C.cream} />
      <ellipse cx="43" cy="88" rx="7" ry="4.5" fill={C.blush} opacity={expression === "proud" || expression === "love" ? 0.95 : 0.75} />
      <ellipse cx="97" cy="88" rx="7" ry="4.5" fill={C.blush} opacity={expression === "proud" || expression === "love" ? 0.95 : 0.75} />

      <Eyes expression={expression} />
      <path d="M66.8 84.6 q3.2 -1.6 6.4 0 q-1 3 -3.2 3.4 q-2.2 -0.4 -3.2 -3.4 z" fill="#E77F8A" />
      <Mouth expression={expression} />

      {/* Whiskers */}
      <g stroke="#7A5038" strokeWidth="1.2" strokeLinecap="round" opacity=".5">
        <line x1="38" y1="85" x2="18" y2="81" />
        <line x1="38" y1="89" x2="18" y2="91" />
        <line x1="102" y1="85" x2="122" y2="81" />
        <line x1="102" y1="89" x2="122" y2="91" />
      </g>

      {/* Graduation cap with tassel */}
      <path d="M33 52 Q70 34 107 52 L105 61 Q70 46 35 61 Z" fill={C.navyDark} />
      <polygon points="70,12 125,30 70,48 15,30" fill={C.navy} stroke="#414C8A" strokeWidth="1" strokeLinejoin="round" />
      <path d="M70 30 Q44 28 22 32 L22 52" fill="none" stroke={C.gold} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="70" cy="30" r="3.6" fill={C.gold} />
      <g className="hm-tassel">
        <circle cx="22" cy="54" r="3.6" fill={C.goldDark} />
        <path d="M18 56 h8 l3 18 h-14 z" fill={C.gold} />
        <path d="M20 60 l-1 13 M22 60 v14 M24 60 l1 13" stroke={C.goldDark} strokeWidth="1" />
      </g>

      <Extras expression={expression} />
    </svg>
  )
}
