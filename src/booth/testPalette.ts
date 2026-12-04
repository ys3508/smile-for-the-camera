import type { Palette } from './palette.ts'

const frame = (n: number) => ({ bg: `bg${n}`, ink: `ink${n}`, a: `a${n}`, b: `b${n}`, c: `c${n}` })

/** Placeholder palette for tests. Real colors come from theme.css. */
export const testPalette: Palette = {
  fontPixel: 'fp',
  fontHand: 'fh',
  fontDisplay: 'fd',
  photoTint: 'tint',
  swatchPhoto: 'swatch',
  canvasOutline: 'outline',
  canvasInk: 'ink',
  canvasLight: 'light',
  canvasShadow: 'shadow',
  frames: {
    doodle: frame(1), ribbon: frame(2), diary: frame(3), nightmare: frame(4),
    christmas: frame(5), halloween: frame(6),
  },
}
