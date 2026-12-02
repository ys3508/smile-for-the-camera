/** Timing rules from steering/safety-privacy.md: fades >= 200 ms, at most one full-screen luminance change per second. */
export const FADE_IN_MS = 200
export const FADE_OUT_MS = 400
export const FADE_PEAK = 0.85
export const COUNT_STEP_MS = 1000
/** Minimum time from the start of one fade to the start of the next. */
export const MIN_FADE_GAP_MS = 1000
export const MAX_CAPTURE_EDGE = 1280
