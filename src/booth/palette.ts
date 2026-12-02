import type { FrameId } from './types.ts'

/** Each frame has its own palette. It applies inside the frame and on the strip only. */
export interface FrameColors {
  /** Bezel, paper and strip background. */
  bg: string
  /** Lines and text. */
  ink: string
  a: string
  b: string
  c: string
}

/** Canvas colors and fonts come from CSS variables in src/ui/theme.css, so one file restyles everything. */
export interface Palette {
  fontPixel: string
  fontHand: string
  fontDisplay: string
  /** Faint pink mixed into Soft Glow. */
  photoTint: string
  /** Neutral fill behind frame swatches. */
  swatchPhoto: string
  frames: Record<FrameId, FrameColors>
}

export function readPalette(el: Element = document.documentElement): Palette {
  const cs = getComputedStyle(el)
  const v = (name: string) => cs.getPropertyValue(name).trim()
  const frame = (n: number): FrameColors => ({
    bg: v(`--frame-${n}-bg`),
    ink: v(`--frame-${n}-ink`),
    a: v(`--frame-${n}-a`),
    b: v(`--frame-${n}-b`),
    c: v(`--frame-${n}-c`),
  })
  return {
    fontPixel: v('--font-pixel'),
    fontHand: v('--font-hand'),
    fontDisplay: v('--font-display'),
    photoTint: v('--photo-tint'),
    swatchPhoto: v('--swatch-photo'),
    frames: { doodle: frame(1), ribbon: frame(2), diary: frame(3), nightmare: frame(4) },
  }
}
