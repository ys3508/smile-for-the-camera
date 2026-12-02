/** Generic sticker motifs drawn in SVG. Colors come from CSS classes (theme variables) via currentColor. */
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

export function Heart({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-heart', className)} viewBox="0 0 24 24">
      <path d="M12 21 C4 14 2 9 5.5 6 C8 4 11 5.5 12 8 C13 5.5 16 4 18.5 6 C22 9 20 14 12 21Z" fill="currentColor" />
    </svg>
  )
}

export function Star({ className }: P) {
  return (
    <svg {...common} className={cls('sticker-star', className)} viewBox="0 0 24 24">
      <path d="M12 2 L14.8 9 L22 9.4 L16.4 14 L18.3 21.2 L12 17.2 L5.7 21.2 L7.6 14 L2 9.4 L9.2 9 Z" fill="currentColor" />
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
  for (let i = 0; i < 7; i++) {
    const half = 12 * (1 - (i / 8) ** 2)
    for (let y = -half; y <= half; y += 3) {
      if (i > 3 && Math.round(y / 3) % 3 === 0) continue
      dots.push([4 + i * 3.4, 14 + y - i * 1.6])
    }
  }
  const mirror = (x: number) => 68 - x
  return (
    <svg {...common} className={cls('sticker-wings', className)} viewBox="0 0 68 30">
      {dots.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="1" fill="currentColor" />
          <circle cx={mirror(x)} cy={y} r="1" fill="currentColor" />
        </g>
      ))}
    </svg>
  )
}
