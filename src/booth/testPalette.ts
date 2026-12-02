import type { Palette } from './palette.ts'

const shared = { ink: 'ink', pink: 'pink', paper: 'paper', marker: 'marker' }

/** Placeholder palette for tests. Real colors come from theme.css. */
export const testPalette: Palette = {
  stripBg: 'bg',
  stripInk: 'ink',
  font: 'f',
  fontPixel: 'fp',
  fontHand: 'fh',
  fontDisplay: 'fd',
  photoTint: 'tint',
  photoBloom: 'bloom',
  frames: {
    lace: { main: 'm1', accent: 'a1', ...shared },
    'angel-bat': { main: 'm2', accent: 'a2', ...shared },
    scrapbook: { main: 'm3', accent: 'a3', ...shared },
  },
}
