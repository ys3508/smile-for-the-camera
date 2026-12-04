/**
 * Generic sticker motifs drawn in SVG. Colors come from CSS classes (theme variables) via currentColor.
 * Original shapes only: no existing characters, mascots or brand designs.
 */
interface P {
  className?: string
}
const cls = (base: string, extra?: string) => `sticker ${base} ${extra ?? ''}`.trim()
const common = { 'aria-hidden': true, focusable: false } as const

export function Bow({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-bow', className)} viewBox="0 0 32 20">
      <path d="M16 10 L3 2 Q0 10 3 18 Z M16 10 L29 2 Q32 10 29 18 Z" fill="currentColor" />
      <circle cx="16" cy="10" r="3.4" fill="currentColor" className="sticker-knot" />
    </svg>
  )
}

/** Glossy heart: body plus a small highlight. */
export function Heart({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-heart', className)} viewBox="0 0 24 24">
      <path d="M12 21 C4 14 2 9 5.5 6 C8 4 11 5.5 12 8 C13 5.5 16 4 18.5 6 C22 9 20 14 12 21Z" fill="currentColor" />
      <ellipse cx="8" cy="8" rx="2" ry="1.2" className="sticker-shine" transform="rotate(-30 8 8)" />
    </svg>
  )
}

export function PawPrint({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-paw', className)} viewBox="0 0 24 24">
      <ellipse cx="12" cy="15" rx="6.5" ry="5.5" fill="currentColor" />
      <circle cx="5" cy="9" r="2.3" fill="currentColor" />
      <circle cx="10" cy="5.5" r="2.4" fill="currentColor" />
      <circle cx="16" cy="5.5" r="2.4" fill="currentColor" />
      <circle cx="20" cy="10" r="2.2" fill="currentColor" />
    </svg>
  )
}

export function PixelHeart({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-pixel-heart', className)} viewBox="0 0 14 13" shapeRendering="crispEdges">
      <path d="M1 2 H3 V1 H6 V3 H8 V1 H11 V2 H13 V7 H11 V9 H9 V11 H7 V13 H6 V11 H4 V9 H2 V7 H1Z" fill="currentColor" />
    </svg>
  )
}

export function Bandage({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-bandage', className)} viewBox="0 0 34 14">
      <rect x="1" y="2" width="32" height="10" rx="5" fill="currentColor" />
      <rect x="12" y="1" width="10" height="12" rx="2" className="bandage-pad" />
      <circle cx="6" cy="7" r="1" className="bandage-hole" />
      <circle cx="28" cy="7" r="1" className="bandage-hole" />
    </svg>
  )
}

export function EyeHeart({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-eye-heart', className)} viewBox="0 0 28 26">
      <path d="M14 24 C4 16 1 10 5 6 C8 3 12 5 14 8 C16 5 20 3 23 6 C27 10 24 16 14 24Z" fill="currentColor" />
      <path className="eye-heart-white" d="M7 12 Q14 6 21 12 Q14 18 7 12Z" />
      <circle className="eye-heart-pupil" cx="14" cy="12" r="2.6" />
      <path className="eye-heart-lashes" d="M9 8 L7 5 M12 7 L11 4 M16 7 L17 4 M19 8 L21 5" />
    </svg>
  )
}

export function Star({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-star', className)} viewBox="0 0 24 24">
      <path d="M12 2 L14.8 9 L22 9.4 L16.4 14 L18.3 21.2 L12 17.2 L5.7 21.2 L7.6 14 L2 9.4 L9.2 9 Z" fill="currentColor" />
      <path d="M9 8 Q12 5 15 8" fill="none" className="sticker-shine-line" />
    </svg>
  )
}

export function Bat({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-bat', className)} viewBox="0 0 32 16">
      <path
        d="M16 4 Q18 1 21 2 Q27 3 31 7 Q27 6 25 9 Q23 7 21 10 Q18 8 16 12 Q14 8 11 10 Q9 7 7 9 Q5 6 1 7 Q5 3 11 2 Q14 1 16 4Z"
        fill="currentColor"
      />
    </svg>
  )
}

/** Dot-matrix angel wings: a grid of dots clipped to a wing shape. */
export function Wings({ className }: P) {
  const dots: Array<[number, number]> = []
  for (let i = 0; i < 9; i++) {
    const half = 13 * (1 - (i / 10) ** 2)
    for (let y = -half; y <= half; y += 2.6) {
      if (i > 4 && Math.round(y / 2.6) % 3 === 0) continue
      dots.push([40 - 3.6 - i * 3.6, 16 + y - i * 1.4])
    }
  }
  return (
    <svg {...common} className={cls('sticker-wings', className)} viewBox="0 0 80 32">
      {dots.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="1.15" fill="currentColor" />
          <circle cx={80 - x} cy={y} r="1.15" fill="currentColor" />
        </g>
      ))}
    </svg>
  )
}

export function Butterfly({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-butterfly', className)} viewBox="0 0 40 32">
      <path d="M20 16 C14 2 2 2 3 12 C4 20 12 20 20 16Z M20 16 C26 2 38 2 37 12 C36 20 28 20 20 16Z" fill="currentColor" />
      <path d="M20 16 C13 24 6 30 10 30 C16 30 19 24 20 16Z M20 16 C27 24 34 30 30 30 C24 30 21 24 20 16Z" fill="currentColor" opacity="0.7" />
      <path d="M20 10 L20 24 M20 10 Q17 5 15 4 M20 10 Q23 5 25 4" fill="none" stroke="currentColor" strokeWidth="1" className="sticker-line" />
    </svg>
  )
}

export function Blossom({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-blossom', className)} viewBox="0 0 24 24">
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="12" cy="6.5" rx="3.6" ry="5.2" fill="currentColor" transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="2.2" className="sticker-core" />
    </svg>
  )
}

/** Pixel-art cat silhouette, 12x12 grid. */
export function PixelCat({ className }: P) {
  const rows = [
    '............',
    '.x........x.',
    '.xx......xx.',
    '.xxxxxxxxxx.',
    '.xxxxxxxxxx.',
    '.xx.xxxx.xx.',
    '.xxxxxxxxxx.',
    '..xxxxxxxx..',
    '..xxxxxxxx..x',
    '..xxxxxxxx.xx',
    '..xx.xx.xxxx',
    '..xx.xx.....',
  ]
  return (
    <svg {...common} className={cls('sticker-cat', className)} viewBox="0 0 13 12" shapeRendering="crispEdges">
      {rows.flatMap((row, y) =>
        [...row].map((c, x) => (c === 'x' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" /> : null)),
      )}
    </svg>
  )
}

export function Bubble({ className }: P) {
  return (
    <span className={`sticker bubble ${className ?? ''}`.trim()} aria-hidden="true">
      :3
    </span>
  )
}

export function LaceStrip({ className }: P) {
  return <span className={`sticker lace-strip ${className ?? ''}`.trim()} aria-hidden="true" />
}

export function Tape({ className }: P) {
  return <span className={`tape ${className ?? ''}`.trim()} aria-hidden="true" />
}

/** Cute sheet ghost with dot eyes. Sweet Side sticker only. */
export function SheetGhost({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-ghost', className)} viewBox="0 0 24 28">
      <path d="M3 26 V12 C3 5 7 2 12 2 C17 2 21 5 21 12 V26 L18 23 L15 26 L12 23 L9 26 L6 23 Z" fill="currentColor" />
      <circle cx="9" cy="12" r="1.5" className="sticker-core" />
      <circle cx="15" cy="12" r="1.5" className="sticker-core" />
    </svg>
  )
}

/** Pink pumpkin. Sweet Side sticker only. */
export function PinkPumpkin({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-pumpkin', className)} viewBox="0 0 28 26">
      <ellipse cx="9" cy="15" rx="7" ry="9" fill="currentColor" />
      <ellipse cx="19" cy="15" rx="7" ry="9" fill="currentColor" />
      <ellipse cx="14" cy="15" rx="6" ry="10" fill="currentColor" className="sticker-shine" />
      <path d="M14 6 Q14 2 17 1" fill="none" strokeWidth="2" className="sticker-line" />
    </svg>
  )
}

/** Soft feathered wings without a character or product silhouette. */
export function AngelWings({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-angel-wings', className)} viewBox="0 0 92 52">
      <path d="M44 40 C28 49 7 48 4 37 C18 40 25 34 8 31 C20 31 25 27 10 23 C24 25 31 18 21 12 C35 17 40 27 44 40Z" />
      <path d="M48 40 C64 49 85 48 88 37 C74 40 67 34 84 31 C72 31 67 27 82 23 C68 25 61 18 71 12 C57 17 52 27 48 40Z" />
      <path d="M13 37 Q29 34 42 40 M19 29 Q32 29 43 39 M73 29 Q60 29 49 39 M79 37 Q63 34 50 40" className="wing-lines" />
    </svg>
  )
}

export function Key({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-key', className)} viewBox="0 0 40 96">
      <circle cx="20" cy="18" r="12" fill="none" />
      <circle cx="20" cy="18" r="5" fill="none" />
      <path d="M20 30 V83 M20 56 H31 V66 H25 V75 H34" fill="none" />
      <path d="M12 33 Q20 39 28 33 M15 86 L20 92 L25 86" fill="none" />
    </svg>
  )
}

export function KeyholePlate({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-keyhole', className)} viewBox="0 0 52 78">
      <path d="M26 3 C42 3 49 15 44 30 C39 44 43 56 48 72 H4 C9 56 13 44 8 30 C3 15 10 3 26 3Z" />
      <path d="M26 25 C20 25 18 32 22 36 L18 53 H34 L30 36 C34 32 32 25 26 25Z" className="keyhole-cut" />
      <path d="M13 15 Q26 7 39 15 M10 65 Q26 58 42 65" className="keyhole-line" />
    </svg>
  )
}

export function PearlChain({ className }: P) {
  const pearls = Array.from({ length: 23 }, (_, i) => {
    const x = 4 + i * 4
    const y = 8 + Math.sin((i / 22) * Math.PI) * 18
    return [x, y] as const
  })
  return (
    <svg {...common} className={cls('sticker-pearls', className)} viewBox="0 0 96 36">
      <path d="M4 8 Q48 44 92 8" fill="none" className="pearl-thread" />
      {pearls.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="2.8" />
          <circle cx={x - 0.8} cy={y - 0.8} r="0.8" className="pearl-shine" />
        </g>
      ))}
    </svg>
  )
}

/** Simple camera for the Sweet Side polaroid. */
export function CameraArt({ className }: P) {
  return (
    <svg {...common} className={cls('art-camera', className)} viewBox="0 0 80 60">
      <rect x="6" y="14" width="68" height="40" rx="6" fill="currentColor" />
      <rect x="28" y="6" width="24" height="10" rx="3" fill="currentColor" />
      <circle cx="40" cy="34" r="14" className="art-lens" />
      <circle cx="40" cy="34" r="8" fill="currentColor" />
      <circle cx="37" cy="31" r="2.4" className="art-lens" />
      <rect x="12" y="20" width="10" height="5" rx="1" className="art-lens" />
      <circle cx="64" cy="22" r="2.6" className="art-lens" />
    </svg>
  )
}

/** Simple door, left slightly open, for the Other Side polaroid. */
export function DoorArt({ className }: P) {
  return (
    <svg {...common} className={cls('art-door', className)} viewBox="0 0 60 80">
      <rect x="8" y="6" width="44" height="70" className="art-frame" />
      <rect x="12" y="10" width="36" height="66" className="art-gap" />
      <path d="M12 10 L30 16 L30 72 L12 76 Z" fill="currentColor" />
      <circle cx="26" cy="44" r="1.8" className="art-gap" />
    </svg>
  )
}

/** Engraved corner ornament, line art only. */
export function Ornament({ className }: P) {
  return (
    <svg {...common} className={`ornament ${className ?? ''}`.trim()} viewBox="0 0 120 120" fill="none" strokeWidth="1">
      <path d="M4 116 C4 60 40 20 116 4" />
      <path d="M12 116 C12 70 44 30 116 12" />
      <path d="M20 108 C30 70 60 40 108 20 C80 40 70 70 70 100" />
      <path d="M30 96 C20 80 34 62 50 66 C60 70 56 84 46 82" />
      <path d="M60 50 C54 34 66 24 78 30 C86 36 80 48 72 46" />
      <circle cx="8" cy="112" r="3" />
      <circle cx="112" cy="8" r="3" />
    </svg>
  )
}
