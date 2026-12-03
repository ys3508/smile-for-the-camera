// Presentational view model for the Other Side. It stores only what the Director said; it holds no story logic.
import type { Img } from '../booth/index.ts'
import type { Effect, Intensity } from '../director/index.ts'

export type UiEffect = Extract<Effect, { kind: 'ui' }>

export interface OtherView {
  prompt: string
  /** True when the prompt is part of the fiction (the Director marked it so). */
  promptFiction: boolean
  kaomoji: string
  chip: string | null
  countdownOverride: { values: readonly number[]; stepMs: number; holdLastMs: number } | null
  progress: number
  blob: { step: number; of: number } | null
  eyes: 'front' | 'blob'
  fade: 1 | 0.5 | 0
  fadeMs: number
  consentOpen: boolean
  consentLines: readonly string[]
  consentIntensity: Intensity
  receiptButtons: boolean
  /** Set when the Director asked to leave. The App switches screens and the hook clears it on the next entry. */
  navigateTo: 'sweet' | null
  /** Developed strip PNG and receipt image, filled by the compositor callbacks. */
  strip: Blob | null
  receipt: Img | null
}

export const initialView: OtherView = {
  prompt: '',
  promptFiction: false,
  kaomoji: '',
  chip: null,
  countdownOverride: null,
  progress: 0,
  blob: null,
  eyes: 'front',
  fade: 1,
  fadeMs: 0,
  consentOpen: false,
  consentLines: [],
  consentIntensity: 'gentle',
  receiptButtons: false,
  navigateTo: null,
  strip: null,
  receipt: null,
}

export function reduceView(view: OtherView, e: UiEffect): OtherView {
  switch (e.op) {
    case 'consent':
      return { ...view, consentOpen: true, consentLines: e.lines, consentIntensity: e.intensity }
    case 'prompt':
      return { ...view, consentOpen: false, prompt: e.text, promptFiction: e.fiction === true }
    case 'chip':
      return { ...view, chip: e.text }
    case 'kaomoji':
      return { ...view, kaomoji: e.text }
    case 'countdown':
      return { ...view, countdownOverride: { values: e.values, stepMs: e.stepMs, holdLastMs: e.holdLastMs } }
    case 'progress':
      return { ...view, progress: e.value }
    case 'blob':
      return { ...view, blob: { step: e.step, of: e.of } }
    case 'eyes':
      return { ...view, eyes: e.target }
    case 'fade':
      // held until the next shot (holdUntil: 'shot'); see restoreFade
      return { ...view, fade: e.level, fadeMs: e.ms }
    case 'receipt-buttons':
      return { ...view, receiptButtons: true }
    case 'navigate':
      return { ...view, navigateTo: e.to }
  }
}

export function withStrip(view: OtherView, strip: Blob): OtherView {
  return { ...view, strip }
}

export function withReceipt(view: OtherView, receipt: Img): OtherView {
  return { ...view, receipt }
}

/** The fade is held "until shot": the next shutter restores full opacity. */
export function restoreFade(view: OtherView): OtherView {
  return view.fade === 1 ? view : { ...view, fade: 1 }
}
