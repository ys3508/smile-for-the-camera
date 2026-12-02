import type { FrameId } from './types.ts'

/** Canvas colors come from CSS variables in src/ui/theme.css, so one file restyles everything. */
export interface Palette {
  stripBg: string
  stripInk: string
  font: string
  frames: Record<FrameId, { main: string; accent: string }>
}

export function readPalette(el: Element = document.documentElement): Palette {
  const cs = getComputedStyle(el)
  const v = (name: string) => cs.getPropertyValue(name).trim()
  return {
    stripBg: v('--strip-bg'),
    stripInk: v('--strip-ink'),
    font: v('--font-body'),
    frames: {
      pumpkin: { main: v('--frame-1-main'), accent: v('--frame-1-accent') },
      bat: { main: v('--frame-2-main'), accent: v('--frame-2-accent') },
      ghost: { main: v('--frame-3-main'), accent: v('--frame-3-accent') },
    },
  }
}
