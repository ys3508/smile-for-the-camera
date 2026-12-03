// Registry of Horror_Events, in design table order.
import { event as countdownHoldsZero } from './events/countdown-holds-zero.event'
import { event as facesTwoFlicker } from './events/faces-two-flicker.event'
import { event as mirrorDelay } from './events/mirror-delay.event'
import { event as kaomojiMood } from './events/kaomoji-mood.event'
import { event as thumbnailReveal } from './events/thumbnail-reveal.event'
import { event as promptDontMove } from './events/prompt-dont-move.event'
import { event as theEscape } from './events/the-escape.event'
import { event as stickersWatch } from './events/stickers-watch.event'
import { event as mirrorFreeze } from './events/mirror-freeze.event'
import { event as allDoneLie } from './events/all-done-lie.event'
import { event as peakBlackout } from './events/peak-blackout.event'
import { event as peakDim } from './events/peak-dim.event'
import { event as countdownMinusOne } from './events/countdown-minus-one.event'
import { event as autoFourthShot } from './events/auto-fourth-shot.event'
import type { HorrorEvent } from './types'

export const EVENTS: readonly HorrorEvent[] = [
  countdownHoldsZero,
  facesTwoFlicker,
  mirrorDelay,
  kaomojiMood,
  thumbnailReveal,
  promptDontMove,
  theEscape,
  stickersWatch,
  mirrorFreeze,
  allDoneLie,
  peakBlackout,
  peakDim,
  countdownMinusOne,
  autoFourthShot,
]

export function byId(id: string): HorrorEvent | undefined {
  return EVENTS.find((e) => e.id === id)
}
