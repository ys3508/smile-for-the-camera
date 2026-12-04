import { useEffect, useRef } from 'react'
import { applyLook, SHOT_COUNT } from '../booth/index.ts'
import type { Img, Look, PhotoLayout, Shot } from '../booth/index.ts'

function Thumb({
  image,
  label,
  filter,
  amount,
}: {
  image: Img
  label: string
  filter: Look
  amount: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d', { willReadFrequently: true })
    if (!c || !ctx) return
    // cover-crop into the 4:3 slot
    const k = Math.max(c.width / image.width, c.height / image.height)
    const w = c.width / k
    const h = c.height / k
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 0, 0, c.width, c.height)
    // the same Photoditor look as the preview and the strip
    applyLook(c, filter, amount)
  }, [image, filter, amount])
  return <canvas ref={ref} width={160} height={120} role="img" aria-label={label} />
}

export interface TrayProps {
  shots: readonly Shot[]
  filter: Look
  amount?: number
  /** Leave the selected retake slot empty while preserving the other three positions. */
  hiddenIndex?: number | null
  /** Makes filled photos selectable, for the result screen. */
  onSelect?: (index: number) => void
  selectedIndex?: number | null
  label?: string
  layout?: PhotoLayout
}

/** Four slots in a 2x2 grid. A filled slot drops in with a CSS animation (a fade under reduced motion). */
export function Tray({
  shots,
  filter,
  amount = 1,
  hiddenIndex = null,
  onSelect,
  selectedIndex = null,
  label = 'Photos taken',
  layout = 'grid',
}: TrayProps) {
  return (
    <ol className={`tray tray-${layout}`} aria-label={label}>
      {Array.from({ length: SHOT_COUNT }, (_, i) => {
        const shot = i === hiddenIndex ? undefined : shots[i]
        return (
          <li
            key={i}
            className={`${shot ? 'slot filled' : 'slot'}${selectedIndex === i ? ' selected' : ''}`}
            data-testid={`slot-${i}`}
          >
            {shot && onSelect ? (
              <button
                type="button"
                className="thumb-button"
                aria-label={`Choose photo ${i + 1} to retake`}
                aria-pressed={selectedIndex === i}
                onClick={() => onSelect(i)}
              >
                <Thumb image={shot.thumb} label={`Photo ${i + 1}`} filter={filter} amount={amount} />
              </button>
            ) : shot ? (
              <Thumb image={shot.thumb} label={`Photo ${i + 1}`} filter={filter} amount={amount} />
            ) : (
              <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
