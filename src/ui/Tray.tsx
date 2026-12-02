import { useEffect, useRef } from 'react'
import { SHOT_COUNT } from '../booth/index.ts'
import type { Img, Shot } from '../booth/index.ts'

function Thumb({ image, label }: { image: Img; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    // cover-crop into the 4:3 slot
    const k = Math.max(c.width / image.width, c.height / image.height)
    const w = c.width / k
    const h = c.height / k
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 0, 0, c.width, c.height)
  }, [image])
  return <canvas ref={ref} width={160} height={120} role="img" aria-label={label} />
}

/** Four slots in a 2x2 grid. A filled slot drops in with a CSS animation (a fade under reduced motion). */
export function Tray({ shots }: { shots: readonly Shot[] }) {
  return (
    <ol className="tray" aria-label="Photos taken">
      {Array.from({ length: SHOT_COUNT }, (_, i) => {
        const shot = shots[i]
        return (
          <li key={i} className={shot ? 'slot filled' : 'slot'} data-testid={`slot-${i}`}>
            {shot ? <Thumb image={shot.thumb} label={`Photo ${i + 1}`} /> : <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>}
          </li>
        )
      })}
    </ol>
  )
}
