# Design: booth-core

## Overview
A React UI over a framework-free booth engine. The engine owns the camera, the shot state, the filters and the canvas work. React renders its state. The director, in a later spec, uses only the engine's public API. The look follows `.kiro/steering/visual-style.md`. Every color, radius, shadow and font lives in CSS variables in `src/ui/theme.css`, so one file restyles everything.

## Layout
```
src/booth/        no React, no director imports
  index.ts        public API: createBooth, types
  camera.ts       open/close camera, error classification
  session.ts      pure reducer (shots, frame, filter, phase)
  capture.ts      video element -> mirrored ImageBitmap
  filters.ts      pixel filters + canvas helper (used by preview, tray, strip)
  motifs.ts       shared drawing primitives (heart, bow, star, bat, ghost, pumpkin, blossom, butterfly, ...)
  frames.ts       4 frame painters, labels, per-frame texture
  strip.ts        compose strip canvas, date format, PNG blob
  printer.ts      step-wise strip feed controller
  palette.ts      reads canvas colors and fonts from CSS variables
src/audio/
  synth.ts        shutter, tick, printer step (Web Audio), mute
src/ui/
  theme.css       the only file with literal colors, radii, shadows, fonts
  layout.css      structure, type roles, motion (variables only)
  Collage.tsx     page background collage (decorative, behind content)
  Window.tsx      retro window, polaroid
  Stickers.tsx    generic SVG sticker motifs
  Landing.tsx     landing window with two polaroid entries
  SweetSide.tsx   booth window + screen switching
  PreviewStage.tsx   filtered live canvas, frame overlay, LIVE badge, countdown
  Toolbar.tsx     frame picker and filter picker
  Tray.tsx        2x2 slots
  ShutterButton.tsx   round START SHOOTING control
  ResultScreen.tsx    print-studio.exe window
  CameraErrorScreen.tsx
```
`src/booth` imports from `src/audio` only for sound, never from `src/director` or `src/ui`.

## Public API (`src/booth/index.ts`)
```ts
export interface Booth {
  readonly state: BoothState
  readonly video: HTMLVideoElement
  readonly synth: Synth
  readonly printer: Printer
  start(): Promise<void>
  setFrame(id: FrameId): void        // before the first shot, and in phase 'done'
  setFilter(id: FilterId): void      // same rule
  capture(): Promise<ImageBitmap>
  runSequence(): Promise<void>
  onShot(l: (index: number, bitmap: ImageBitmap) => void): () => void
  setThumbnail(index: number, image: Img): void   // tray only
  setPrint(index: number, image: Img): void       // strip only
  buildStrip(): Promise<Blob>        // PNG; may be called again after setFrame/setFilter
  onChange(l: (s: BoothState) => void): () => void
  onFlash(l: () => void): () => void // fires on every shutter; the UI plays the soft white fade
  end(): void
}
export interface Printer {
  readonly progress: number          // 0..1
  feed(steps?: number): Promise<void>   // default: a full strip
  finish(): void                     // progress = 1 silently (reduced motion)
  reset(): void
  onChange(l: (progress: number) => void): () => void
  onFeed(l: (step: number) => void): () => void   // every step, also beyond a full strip
}
```
`BoothDeps` lets tests inject `getUserMedia`, clock, audio, sleep and palette.

## State
```ts
type BoothState = {
  phase: 'idle'|'starting'|'ready'|'counting'|'capturing'|'done'|'ended'|'error'
  frame: FrameId   // 'doodle' | 'ribbon' | 'diary' | 'nightmare'
  filter: FilterId // 'soft-glow' | 'vintage' | 'bw' | 'none'
  shots: Array<{ captured: ImageBitmap; thumb: Img; print: Img }>  // length 0..4
  countdown: 3|2|1|null
  error?: 'denied'|'no-device'|'failed'
}
```
Invariants: `shots.length <= 4`. `captured` is never filtered. `setFrame` and `setFilter` are no-ops unless (no shots and phase idle or ready) or phase is `done`.

## Capture and release
`capture.ts` draws the `<video>` into a canvas at native size (long edge capped at 1280), mirrored with `scale(-1, 1)`, then `createImageBitmap`. `capture()` order: guard, grab bitmap, store shot, shutter sound, `onFlash`, release camera if four shots, `onShot`. The camera is released as soon as the fourth shot exists. The strip is built from stored bitmaps, so Change Frame needs no stream. Retake or Take Another creates a new booth.

## Filters (`filters.ts`)
`applyPixels(data, w, h, id, { tint, bloom? })` is a pure function over RGBA bytes, used for the live preview, the tray and the strip, so all three match. It does not use `ctx.filter`, so Safari matches.
- Soft Glow: `bloom` is a blurred copy made by drawing the canvas small and back (cheap, works everywhere); output screens the bloom in at about 28%, lifts exposure, lowers contrast slightly, mixes 8% of `--photo-tint`.
- Vintage: contrast 0.85 around mid grey, lifted blacks, warm channel gains, a position-hashed grain of about +-6, and a vignette of up to 28% at the corners.
- B&W: Rec. 601 luma, contrast 1.1.
- None: skipped.
Grain uses a hash of the pixel position, so the result is deterministic and the preview does not flicker. `filterCanvas(canvas, id, tint)` reads the canvas, calls `applyPixels` and writes back. The tint is parsed from the CSS variable (`#rgb`, `#rrggbb` or `rgb()`).

## Preview
`PreviewStage` keeps the `<video>` mounted but visually hidden (opacity 0, 1px), and draws it every animation frame (throttled to about 24 fps) into a 640x435 canvas, mirrored and cover-cropped to the strip cell ratio, then runs `filterCanvas`. A second canvas on top draws the selected frame painter over the image. There is no CSS tint, grain or overlay on the image. LIVE badge, counter, countdown and prompt are separate elements outside or around the image; the countdown is a centred glyph.

## Frames (`frames.ts`)
Painters `(ctx, rect, colors, opts) => void` with `colors = { bg, ink, a, b, c }` read from `--frame-N-*`. `opts` has `date` and the font families. All painters draw only from path and fill primitives with computed coordinates (no `rotate` or `translate`), so extents can be verified.
- `doodle` (Doodle Purikura): plum bezel, marker-pink doodles: hearts, bows, stars, lace scallops, small wings, "♡" and a kaomoji. Texture: sparse polka dots.
- `ribbon` (Ribbon Scrapbook): pale paper bezel with lace scallops, ribbon bow top-left, two tape pieces, pressed blossoms on the right, one translucent butterfly, a torn-paper corner. Texture: faint doily rings.
- `diary` (Digital Diary): silver and ice bezel, top status bar with "REC", battery and pixel icons, focus brackets, pixel date stamp, tiny handwritten note. Texture: scanlines.
- `nightmare` (Sweet Nightmare): pink and plum checker ring, bats, spider-web top-right corner, sheet-ghost bottom-left, pink pumpkin bottom-right, a bow. Texture: checker rows.
Rule: nothing is drawn inside the centre 60% by 60% of the rect. A test records every point, rect, arc and text anchor each painter draws and fails if any falls inside the centre. Ring decorations use fractions of the rect and a unit `u = min(w/520, h/360)`.

## Strip (`strip.ts`)
Fixed export canvas 600 x 1800. Header 120 px with the logo (filled Display serif italic 800, 34 px). Four cells of 500 x 340 at x = 50, y = 120 + i * 376 (36 px gaps). The shot number sits in the gap above each cell in Pixel type ("01"). Footer holds the date (Pixel) and stickers. Background is the frame's `bg` with its texture, plus deterministic paper specks in the frame `ink`. Stickers per frame come from `motifs.ts` in header and footer corners. For each photo: cover-crop the print image into a scratch canvas of the cell size, run `filterCanvas`, draw it, then draw the frame painter. With filter None the image is drawn directly. Export uses `canvas.toBlob('image/png')`.

## Printer (`printer.ts`)
`createPrinter({ synth, sleep, signal, steps = 24, stepMs = 160 })`. `feed(n)` queues n steps. Each step increments the fed count, sets `progress = min(1, fed / steps)`, calls `synth.printerStep()`, emits `onChange` and `onFeed`, then sleeps `stepMs`. Calls are serialised, so two feeds never interleave. `end()` aborts the signal, which rejects pending sleeps. `finish()` sets progress to 1 without sound. The UI moves the strip with `translateY` driven by `progress`, using a `steps()` CSS timing so each step is a small jump.

## Result screen
`ResultScreen` shows `print-studio.exe`. Left: a slot bar and the strip image, height `min(100%, calc(100vh - chrome))`, so the whole strip is visible. Right: headline, subline and four stacked buttons. "Change Frame" reveals the Frames and Filter pickers; selecting one calls `setFrame` or `setFilter`, then `buildStrip` again and refeeds. The blob URL is revoked when replaced and on unmount. The tray is not rendered.

## Screens and layout
- Landing: one large window centred, title "smile-for-the-camera.exe". Polaroids are tilted, the window is straight. Sticker clusters are absolutely positioned at the window corners and overlap the edge.
- Booth: grid `[preview | panel]` and a toolbar row. Preview height is `calc(100vh - 300px)` capped at 520 px so the whole window fits 1280x720. Under 760 px the panel moves below the preview.
- Tilt rule: `.window` has no rotation. Only `.polaroid`, `.sticker`, `.tape` and one `.window.mini` decoration use `--tilt`.

## Background (`Collage.tsx`)
One fixed, `aria-hidden` layer with `z-index: 0` behind content. Layers: a doily pattern (`--doily`, an SVG data URI in theme.css), two hard-edged halftone fields (`clip-path` polygons), engraved ornament SVGs in two corners, five blossoms and three butterflies. Four of them (two butterflies, two blossoms) drift or bob on 22, 28, 34 and 38 second loops. All animation is removed under `prefers-reduced-motion`. No blurred gradients. Paper grain is the page's own `background-image`, never an overlay.

## Camera lifecycle
`camera.ts` keeps the `MediaStream`. `end()` loops tracks and calls `stop()`, clears `srcObject`, aborts sequence and printer, and closes held bitmaps. Triggers: Back, Back to Home, Take Another, unmount, `pagehide`, and track `ended`. A retry after an error gets a fresh abort controller. Errors map: `NotAllowedError` and `SecurityError` to denied, `NotFoundError` and `OverconstrainedError` to no-device, anything else to failed.

## Audio
`synth.ts` lazily creates one `AudioContext` on first gesture. Shutter: 80 ms noise burst through a bandpass with exponential decay, plus a short low click. Tick: 60 ms sine at 880 Hz. Printer step: a 35 ms bandpass noise tick near 1.4 kHz with a 25 ms low square blip at 90 Hz, quiet. Mute is read per call. Everything is wrapped in try/catch to fall back silent.

## Boundary and style enforcement
A Vitest test scans `src/booth/**` and `src/audio/**` for imports matching `director`. A style-lint test fails if any CSS or TS/TSX file other than `theme.css` contains a color literal, a non-variable shadow, radius or font-family, or `fontFamily`, `boxShadow`, `borderRadius` in code.

## Testing
Vitest and fast-check.
- Reducer: shot count never above four; `setThumbnail` and `setPrint` change one field; frame and filter lock after the first shot and unlock in `done`.
- Filters: None is identity; B&W channels equal; deterministic; Soft Glow brightens; Vintage vignette darkens corners; no use of `ctx.filter`.
- Frames: for each frame, nothing drawn inside the centre 60% (recorded geometry); only palette colors are used.
- Strip: fixed size, four photos in order, print not thumb, date, shot numbers, filter applied.
- Printer: steps, progress, serialised feeds, extra feeds beyond full, abort.
- UI: landing note for The Other Side with no camera request, booth layout controls, filter and frame selection, result screen buttons, Change Frame recomposes without a new camera request, no tray on the result screen, tracks stopped.
Manual (by the user): real camera in Chrome and Safari, 1280x720 fit, filters match between preview and print, printer sound.

## Out of scope
Director, events, shading, horror content, consent notice, accounts, backend, uploads, video export.
