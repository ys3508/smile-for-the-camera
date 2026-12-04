import { useEffect, useRef } from 'react'
import { FRAME_IDS, FRAME_LABELS, FRAME_PAINTERS, readPalette } from '../booth/index.ts'
import type { FrameId } from '../booth/index.ts'

/** Drawn at 2x for sharpness; shown at 104 x 72 CSS px, large enough to tell frames apart at a glance. */
const SW = 208
const SH = 144

function FrameSwatch({ id }: { id: FrameId }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const p = readPalette()
    // a neutral stand-in photo, so the frame's own palette, texture and decorations are what you compare
    ctx.fillStyle = p.swatchPhoto
    ctx.fillRect(0, 0, SW, SH)
    FRAME_PAINTERS[id](ctx, { x: 0, y: 0, w: SW, h: SH }, p.frames[id], {
      date: '2026.10.31',
      fontPixel: p.fontPixel,
      fontHand: p.fontHand,
    })
  }, [id])
  return <canvas ref={ref} width={SW} height={SH} aria-hidden="true" />
}

export interface FramePickerProps {
  value: FrameId
  onChange: (id: FrameId) => void
  disabled?: boolean
}

export function FramePicker({ value, onChange, disabled }: FramePickerProps) {
  const move = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = FRAME_IDS[(i + d + FRAME_IDS.length) % FRAME_IDS.length]
    onChange(next)
    const group = e.currentTarget.parentElement
    requestAnimationFrame(() => group?.querySelector<HTMLElement>(`[data-frame="${next}"]`)?.focus())
  }
  return (
    <div className="frame-picker" role="radiogroup" aria-label="Frame">
      {FRAME_IDS.map((id, i) => (
        <button
          key={id}
          type="button"
          role="radio"
          data-frame={id}
          aria-checked={id === value}
          tabIndex={id === value ? 0 : -1}
          disabled={disabled}
          className={id === value ? 'frame-option selected' : 'frame-option'}
          onClick={(event) => {
            onChange(id)
            if (event.detail > 0) event.currentTarget.blur()
          }}
          onKeyDown={(e) => move(e, i)}
        >
          <FrameSwatch id={id} />
          <span>{FRAME_LABELS[id]}</span>
        </button>
      ))}
    </div>
  )
}
