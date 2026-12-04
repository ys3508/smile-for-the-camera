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
  canvasOutline: string
  canvasInk: string
  canvasLight: string
  canvasShadow: string
  frames: Record<FrameId, FrameColors>
}

export type RGB = readonly [number, number, number]

export function parseColor(input: string): RGB {
  const value = input.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)
  if (hex) {
    const expanded = hex[1].length === 3
      ? [...hex[1]].map((channel) => channel + channel).join('')
      : hex[1]
    return [
      parseInt(expanded.slice(0, 2), 16),
      parseInt(expanded.slice(2, 4), 16),
      parseInt(expanded.slice(4, 6), 16),
    ]
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(value)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  return [255, 255, 255]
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
    canvasOutline: v('--canvas-outline'),
    canvasInk: v('--canvas-ink'),
    canvasLight: v('--canvas-light'),
    canvasShadow: v('--canvas-shadow'),
    frames: {
      doodle: frame(1), ribbon: frame(2), diary: frame(3), nightmare: frame(4),
      christmas: frame(5), halloween: frame(6),
    },
  }
}
