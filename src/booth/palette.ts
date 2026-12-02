import type { FrameId } from './types.ts'

export interface FrameColors {
  main: string
  accent: string
  ink: string
  pink: string
  paper: string
  marker: string
}

/** Canvas colors and fonts come from CSS variables in src/ui/theme.css, so one file restyles everything. */
export interface Palette {
  stripBg: string
  stripInk: string
  font: string
  fontPixel: string
  fontHand: string
  fontDisplay: string
  photoTint: string
  photoBloom: string
  frames: Record<FrameId, FrameColors>
}

export function readPalette(el: Element = document.documentElement): Palette {
  const cs = getComputedStyle(el)
  const v = (name: string) => cs.getPropertyValue(name).trim()
  const shared = { ink: v('--frame-ink'), pink: v('--frame-pink'), paper: v('--frame-paper'), marker: v('--frame-marker') }
  return {
    stripBg: v('--strip-bg'),
    stripInk: v('--strip-ink'),
    font: v('--font-body'),
    fontPixel: v('--font-pixel'),
    fontHand: v('--font-hand'),
    fontDisplay: v('--font-display'),
    photoTint: v('--photo-tint'),
    photoBloom: v('--photo-bloom'),
    frames: {
      lace: { main: v('--frame-1-main'), accent: v('--frame-1-accent'), ...shared },
      'angel-bat': { main: v('--frame-2-main'), accent: v('--frame-2-accent'), ...shared },
      scrapbook: { main: v('--frame-3-main'), accent: v('--frame-3-accent'), ...shared },
    },
  }
}
