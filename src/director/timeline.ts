// Chapter 01 timeline. Plain data only: no functions, no timers, no runtime imports.
import type { Beat } from './types'

export const BEATS: readonly Beat[] = [
  { id: '0:00', atMs: 0, phase: 'CONSENT', decay: 0, advance: 'user', entryShots: 0, events: [] },
  { id: '0:08', atMs: 8000, phase: 'SWEET', decay: 0, advance: 'user', entryShots: 0, events: [] },
  { id: '0:14', atMs: 14000, phase: 'SWEET', decay: 0, advance: 'timer', entryShots: 0, events: [] },
  { id: '0:22', atMs: 22000, phase: 'SWEET', decay: 0.05, advance: 'shot', entryShots: 1, events: [] },
  {
    id: '0:30',
    atMs: 30000,
    phase: 'UNEASE',
    decay: 0.2,
    advance: 'shot',
    entryShots: 2,
    events: ['countdown-holds-zero', 'faces-two-flicker'],
  },
  {
    id: '0:38',
    atMs: 38000,
    phase: 'UNEASE',
    decay: 0.35,
    advance: 'smile',
    entryShots: 3,
    events: ['mirror-delay', 'kaomoji-mood'],
  },
  {
    id: '0:44',
    atMs: 44000,
    phase: 'UNEASE',
    decay: 0.45,
    advance: 'timer',
    entryShots: 3,
    events: ['thumbnail-reveal', 'prompt-dont-move'],
  },
  {
    id: '0:54',
    atMs: 54000,
    phase: 'BREACH',
    decay: 0.6,
    advance: 'timer',
    entryShots: 3,
    events: ['the-escape', 'stickers-watch', 'kaomoji-mood'],
  },
  {
    id: '1:06',
    atMs: 66000,
    phase: 'BREACH',
    decay: 0.75,
    advance: 'timer',
    entryShots: 3,
    events: ['all-done-lie', 'mirror-freeze'],
  },
  {
    id: '1:13',
    atMs: 73000,
    phase: 'TAKEN',
    decay: 0.9,
    advance: 'timer',
    entryShots: 3,
    needsBlobArrival: true,
    events: ['peak-blackout', 'peak-dim', 'mirror-freeze', 'countdown-minus-one', 'auto-fourth-shot'],
  },
  { id: '1:19', atMs: 79000, phase: 'DEVELOP', decay: 1.0, advance: 'timer', entryShots: 4, events: [] },
  { id: '1:31', atMs: 91000, phase: 'RECEIPT', decay: 1.0, advance: 'timer', entryShots: 4, events: [] },
]

export const GENTLE_VOLUME_CAP = 0.3
export const BLOB_STEPS = 12
export const BLOB_STEP_MS = { gentle: 1500, full: 1200 } as const
export const FADE_MS = 200
export const SILENCE_MS = 1000
export const MIN_LUMINANCE_GAP_MS = 1000
export const FLICKER_MS = 400
export const SHOT3_ZERO_OFFSET_MS = 4000 // 1000 gap + 3 counts
export const HOLD_ZERO_EXTRA_MS = 1000
export const SHUTTER_VOLUME = { gentle: 0.3, full: 0.8 } as const

export const CONSENT_LINES: readonly string[] = [
  'This chapter has horror themes.',
  'It may use sudden sounds or images.',
  'There is no strobe or flashing.',
  'The camera may take a photo on its own.',
  'Your photos never leave this device.',
  'Press Esc to exit at any time.',
]
