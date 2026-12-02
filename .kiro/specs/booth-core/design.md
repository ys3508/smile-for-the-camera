# Design: booth-core

## Overview
A React UI over a framework-free booth engine. Visual style follows `.kiro/steering/visual-style.md` (Y2K digital scrapbook). Every color, radius, shadow and font lives in CSS variables in `src/ui/theme.css`, so one file restyles everything. The engine owns the camera, the shot state and the canvas work. React renders its state. The director, in a later spec, will use only the engine's public API.

## Layout
```
src/booth/        no React, no director imports
  index.ts        public API: createBooth, types
  camera.ts       open/close camera, error classification
  session.ts      pure shot-state reducer (count, images, ended)
  sequence.ts     countdown + capture timing, cancelable
  frames.ts       3 procedural frame painters
  strip.ts        compose strip canvas, date format, PNG blob
  capture.ts      video element -> mirrored ImageBitmap
src/audio/
  synth.ts        shutter + tick (Web Audio), mute
src/ui/
  App screens: Landing, Setup, Booth, Tray, StripReveal, CameraError
  theme.css       the only file with literal colors, radii, shadows, fonts (CSS variables)
  layout.css      structural layout only, uses var(--...) for any visual value
```
`src/booth` imports from `src/audio` only for sound, never from `src/director` or `src/ui`.

## Public API (`src/booth/index.ts`)
```ts
export interface Booth {
  readonly state: BoothState            // subscribe via onChange
  start(): Promise<void>                // opens camera; throws CameraError
  setFrame(id: FrameId): void           // only before first shot
  capture(): Promise<ImageBitmap>       // one shot with shutter effects
  runSequence(): Promise<void>          // 4 x (3-2-1 + capture)
  onShot(l: (index: number, bitmap: ImageBitmap) => void): () => void
  setThumbnail(index: number, image: ImageBitmap | HTMLCanvasElement): void  // tray only
  setPrint(index: number, image: ImageBitmap | HTMLCanvasElement): void      // strip only
  onChange(l: (s: BoothState) => void): () => void
  onFlash(l: () => void): () => void    // fires on every shutter; the UI plays the soft white fade
  buildStrip(): Promise<Blob>           // PNG
  end(): void                           // idempotent, stops all tracks
}
export function createBooth(deps?: BoothDeps): Booth
```
`BoothDeps` lets tests inject a fake `getUserMedia`, clock and audio.

## State
`session.ts` is a pure reducer: `(state, action) -> state`.
```ts
type BoothState = {
  phase: 'idle'|'starting'|'ready'|'counting'|'capturing'|'done'|'ended'|'error'
  frame: FrameId
  shots: Array<{ captured: ImageBitmap; thumb: ImageBitmap | HTMLCanvasElement; print: ImageBitmap | HTMLCanvasElement }>  // length 0..4
  countdown: 3|2|1|null
  error?: 'denied'|'no-device'|'failed'
}
```
Invariants: `shots.length <= 4`; a capture action at length 4 is a no-op that rejects; `thumb` and `print` default to `captured`; `setThumbnail` replaces `thumb` only; `setPrint` replaces `print` only. Both throw `RangeError` for an uncaptured or out-of-range index, never change length, and never emit `onShot`.

## Capture
`capture.ts` draws the `<video>` into an `OffscreenCanvas` (or a canvas) at the video's native size, mirrored with `scale(-1, 1)` so the saved photo matches the preview, then `createImageBitmap`. Size is capped at 1280 px on the long edge. `capture()` order: guard count, grab bitmap, push shot, play shutter, trigger fade, emit `onShot(index, bitmap)`, resolve. The tray drop is a UI reaction to state change.

## Sequence
`runSequence()` loops 4 times: set countdown 3, 2, 1 at 1 s steps, then `capture()`, then wait until at least 1 s after the fade began. An `AbortController` cancels the run on `end()`. `capture()` called by an outside driver follows the same guard and count rules and does not need the countdown.

## Fade
A fixed overlay `div` with opacity transition: 0 to 0.85 over 200 ms, hold 0, back to 0 over 400 ms. Peak below 1 and no repeat within 1 s satisfy the photosensitivity rule. Reduced motion shortens it to a single 200 ms fade.

## Frames
Three painters `(ctx, rect, colors, opts) => void`, named as in visual-style.md: `lace` (Lace & Ribbon: black lace border, pink bows at corners, X-stitch line), `angel-bat` (Angel Bat: dot-matrix wings beside the photo, halo, tiny bats, pixel date stamp), `scrapbook` (Scrapbook: torn paper edge, tape, crayon hearts and stars, one kaomoji caption in Hand type). No faces or monsters (per steering). Colors and fonts come from CSS variables (`--frame-*`, `--strip-*`, `--font-*`) through `getComputedStyle` at draw time, so no color literals exist in canvas code. Sweet Side photos get a slight overexposure and a faint pink tint (`--photo-bloom`, `--photo-tint`) at compose time.

## Strip
Fixed export canvas 600 x 1800 px. Four photo cells of 520 x 360 with 20 px gaps, a header band, and a footer with `YYYY.MM.DD` and the title. Photos are cover-cropped into cells. Strip pulls `print` from each shot (not `thumb`). Exported with `canvas.toBlob('image/png')`. Download uses a temporary object URL on an anchor click, revoked after use.

## Strip reveal
A slot element at the bottom of the screen. The strip image is shown in an `img` using the blob URL and animated with CSS `translateY` from hidden to visible over 900 ms. Reduced motion shows it instantly.

## Camera lifecycle
The camera is released as soon as the fourth shot is captured, not only at `end()`. The strip is built from already captured bitmaps, so no live stream is needed afterwards. The phase then becomes `done`, and `end()` later closes the captured bitmaps. Retake creates a new booth, which requests the camera again.

`onFlash` is a separate event from `onShot`. It fires once per shutter, after the shot is stored, so the UI can run the fade without reading state. `capture()` order is: guard, grab bitmap, store shot, shutter sound, `onFlash`, release camera if four shots, `onShot`.

`camera.ts` keeps the `MediaStream`. `end()` loops `stream.getTracks()` and calls `stop()`, sets `video.srcObject = null`, removes listeners, aborts the sequence, and closes held bitmaps not shown. Triggers: Back/Exit, Retake, unmount, `pagehide`, and track `ended` events. Errors map: `NotAllowedError`/`SecurityError` -> denied, `NotFoundError`/`OverconstrainedError` -> no-device, others -> failed.

## Audio
`src/audio/synth.ts` lazily creates one `AudioContext` on first gesture. Shutter: 80 ms white-noise buffer through a bandpass filter with exponential gain decay, plus a short low click. Tick: 60 ms sine at 880 Hz with low gain. Mute flag read per call. All wrapped in try/catch to fall back silent.

## Boundary enforcement
A Vitest test scans `src/booth/**` and `src/audio/**` for imports matching `director` and fails if found. ESLint/oxlint `no-restricted-imports` is added as a second guard if supported.

## Testing
Vitest and fast-check.
- Property: for any action sequence, `shots.length <= 4` and indexes are contiguous from 0.
- Property: `setThumbnail` and `setPrint` never change length or `captured`; `setThumbnail` changes only `thumb`; `setPrint` changes only `print`.
- Unit: neither emits `onShot`; both throw `RangeError` for uncaptured or out-of-range indexes.
- Unit: a style-lint test fails if any `.css`/`.tsx` file other than `theme.css` contains a hex/rgb/hsl color, `box-shadow`/`border-radius` literal, or `font-family`.
- Unit: every track `stop()` is called on `end()`, on retake, on track-ended; `end()` twice is safe; `capture()` after `end()` rejects.
- Unit: error classification, date format, strip dimensions, boundary scan.
- Unit: fade timing constants meet the 200 ms and 1 s rules.
Manual: camera denied in Chrome and Safari, mobile Safari strip export.

## Out of scope
Director, events, shading, horror content, consent notice, accounts, backend, uploads, video export.
