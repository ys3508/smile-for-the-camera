# Design Document

## Overview

This design replaces the stub in `src/compositor` with a real Compositor that builds the Shade from the user's own shot 1, composites it at three depths, runs a delayed/freezable mirror buffer for the Other Side preview, draws the sooty Blob on the page, develops the strip with increasing Other Side treatment, draws the receipt and schedules the two extra printer feeds, drives the decay visuals in `src/ui`, and fixes a confirmed bug in `src/director/machine.ts` where `finalize` discards the `lastLuminanceMs` update made by a `flash` input.

All five areas are additive or corrective to existing code:
- `src/compositor`: `shade.ts` grows from a placeholder circle into a real derivation of shot 1; `stub.ts` is replaced by a real compositor that also holds the mirror ring buffer; `develop.ts` grows a real treatment pipeline; `receipt.ts` already matches most of Requirement 6 and needs the fixed `RECEIPT_LINES` content and date line (A7) plus printer feed scheduling, which lives in `src/ui/ReceiptScreen.tsx`.
- `src/ui`: `BlobOverlay.tsx`, `decay.css`, `Stickers.tsx` (eye stickers), and the address bar component grow the decay bands and blob/eyes wiring described in `visual-style.md`.
- `src/director/machine.ts`: one targeted fix in `finalize`, confirmed by reading the code (see Bug Confirmation below), with no other reducer behavior change.

No new top-level modules are introduced. `src/compositor` continues to declare its own `FrameSpec`/`Depth`/`ShadeRef`-shaped types independently of `src/director`, per the existing pattern in `types.ts`.

### Bug confirmation (Requirement 8 / A12)

Read `src/director/machine.ts`:

- `step()` handles `'flash'` by computing a new state with `lastLuminanceMs: Math.max(state.lastLuminanceMs ?? state.clockMs, state.clockMs)` — call this `next`.
- `reduce()` then calls `finalize(state, out.state, out.effects)`, i.e. `finalize(prev, next, effects)` where `prev` is the state *before* the flash and `next` is the state *after* it (carrying the updated `lastLuminanceMs`).
- Inside `finalize`, the line `let last = prev.lastLuminanceMs` reads the pre-flash value, not `next.lastLuminanceMs`. The function never reads `next.lastLuminanceMs` at all.
- `finalize` returns `{ state: { ...next, lastLuminanceMs: last }, ... }`, which overwrites `next.lastLuminanceMs` — the value the flash just set — with the stale `prev` value (or an updated value derived only from scheduled luminance effects in `effects`, which are empty for a bare `flash` input).

Net effect: dispatching `{ type: 'flash' }` with no other effects in the same step leaves `state.lastLuminanceMs` unchanged from before the flash. The defect in A12 is confirmed as real. The fix (R8.4): `finalize` must seed `last` from `Math.max(prev.lastLuminanceMs ?? -Infinity, next.lastLuminanceMs ?? -Infinity)` (treating `null` as "no previous value," with the result `null` only when both are `null`) instead of from `prev.lastLuminanceMs` alone.

## Architecture

```mermaid
graph TD
    subgraph director[src/director]
        M[machine.ts: reduce / finalize]
        RT[runtime.ts]
    end
    subgraph compositor[src/compositor]
        SH[shade.ts]
        MB[mirror.ts: ring buffer, delay, freeze]
        DV[develop.ts: treatment pipeline]
        RC[receipt.ts]
        IX[index.ts / real.ts: Compositor factory]
    end
    subgraph booth[src/booth]
        BT[booth.ts: shots, printer, buildStrip]
    end
    subgraph ui[src/ui]
        PS[PreviewStage.tsx: Sweet Side, unchanged]
        OS[OtherSide.tsx / useDirector.ts]
        BO[BlobOverlay.tsx]
        RS[ReceiptScreen.tsx]
        ST[Stickers.tsx: eyes, decay scribbles]
        DC[decay.css / theme.css]
    end

    RT -->|Effect: compositor op| IX
    RT -->|Effect: booth op, resolves via shade| IX
    IX --> SH
    IX --> MB
    IX --> DV
    IX --> RC
    DV --> SH
    BT -->|shot 1 Img, printer| IX
    OS -->|preview frames each tick| MB
    MB -->|delayed/frozen frame| OS
    RT -->|ui effect: blob, eyes| BO
    RT -->|ui effect: decay| DC
    RS -->|feed| BT
    BT -.->|never imports| director
    IX -.->|never imports| director
    M -.->|never imports| compositor
```

Module boundaries are unchanged from `structure.md` and `src/boundary.test.ts`: the Booth never imports the Director, the Compositor never imports the Director, and the Director never imports the Compositor. The Compositor's `FrameSpec`, `Depth` and `ShadeRef`-equivalent shapes are declared locally in `src/compositor/types.ts` (already the case) and mirror the Director's `FrameSpec`/`ShadeRef` by shape only.

## Components and Interfaces

### 1. Shade (`src/compositor/shade.ts`)

Extends the existing `drawShade`/`drawCover` pair with a real derivation from shot 1:

```ts
export interface ShadeInputs {
  shot1: Img          // the raw first capture, supplied by the caller (A1)
  target: Img         // the frame being composited onto
  depth: Depth
  canvasSize: { w: number; h: number }
  colors: CompositorColors
}
function extractFigureRegion(shot1: Img, w: number, h: number): HTMLCanvasElement // A2: centre 50% width, full height, cover-fit
function darken(ctx, region): void          // mean luminance <= 12% of 255 (R1.2)
function desaturate(ctx, region): void      // max channel delta <= 8 (R1.3)
function blurByDownscale(ctx, region, maxScale = 1/8): void // R1.4, no ctx.filter
function addGrainAndEdge(ctx, region, w, h): void // position-hashed (grainAt), soft alpha edge (R1.5)
export function buildShade(inputs: ShadeInputs): HTMLCanvasElement // composes the four steps above
export function shadeBoundingBox(depth: Depth, w: number, h: number): { x; y; w; h } // A3 sizing, replaces SHADE_SHAPES radius-only shape
```

`Compositor.shade(source, depth)` in the real implementation takes shot 1 as an added parameter (R2.6, A1): the interface becomes `shade(target: Img, shot1: Img, depth: Depth): Promise<Img>`. `src/director/runtime.ts`'s `resolveImage` is updated to pass `booth.state.shots[0].captured` as the new argument whenever a `ShadeRef` requests a depth; this is the one caller-side change needed to satisfy A1, and it stays inside `runtime.ts` (which already imports both `Compositor` types and `Booth` types) — no boundary is crossed.

Depth-to-size mapping (A3) replaces the current `SHADE_SHAPES` table with ratios whose bounding-box width / frame width is strictly ordered: depth 1 ≈ 0.15, depth 2 ≈ 0.40, depth 3 ≈ 0.75 (R2.4). Position per depth keeps the existing far-corner / shoulder / centre placement (R2.1–2.3).

No readable facial detail (R1.6) is enforced by the downscale-then-upscale blur: downscaling to ≤ 1/8 width before scaling back up mathematically bounds the maximum luminance-run length that can survive, so the blur step is both the mechanism and the thing the property test checks.

### 2. Mirror buffer (`src/compositor/mirror.ts`, new file)

```ts
export interface MirrorBuffer {
  push(frame: Img, atMs: number): void          // R3.1, caps at 30 frames (A5)
  setDelay(ms: number): void                      // clamps to [0, 350] (R3.2)
  freeze(): void                                   // holds current selection (R3.4)
  unfreeze(): void                                 // resumes live selection (R3.5)
  clear(): void                                    // R3.8
  currentFrame(nowMs: number): Img | null          // delayed selection or held frame (R3.3, R3.9)
}
export function createMirrorBuffer(): MirrorBuffer
```

Selection rule: `currentFrame` returns the held frame if frozen and a frame has been held at least once; otherwise it returns the buffer entry whose `atMs` is the closest one `<= nowMs - delay`, falling back to the oldest frame if none qualifies, and `null` if the buffer is empty (R3.9: freezing before any frame exists leaves the preview live, i.e. `currentFrame` keeps returning the live-selection result rather than a held empty frame).

The real Compositor stores one `MirrorBuffer` instance per session (created in `createCompositor`, cleared on `Other Side exit` per R3.8/R9.10). `OtherSide.tsx`/`PreviewStage`-adjacent code feeds it: while Other Side is active, each preview tick pushes the current camera frame into the buffer (R3.1) and reads `currentFrame()` to paint the Other Side preview canvas (R3.6), while the existing Sweet Side `PreviewStage` keeps drawing directly from `booth.video` unchanged (R3.7 — no code path in `PreviewStage.tsx` changes).

`freezeMirror()` is invoked by the Director's existing `compositor` effect plumbing (`runtime.ts` already has a case for `freezeMirror`/`unfreezeMirror`/`setMirrorDelay`); which beat calls it at shot 3 is existing Director behavior (R3.4 describes the observed timing, not new Director logic — the Compositor side only needs to hold whatever frame is current when `freezeMirror()` is called).

### 3. Develop pipeline (`src/compositor/develop.ts`)

```ts
export interface TreatmentLevel { desaturate: number; pixelSize: number; edgeTrace: boolean } // 0..1 scale, derived from frame index
export function levelForFrame(index: number, total: number): TreatmentLevel // strictly increasing in index (R5.2, R5.3)
export function applyTreatment(ctx: CanvasRenderingContext2D, level: TreatmentLevel, markerColor: string): void // R5.4: level 0 is a no-op
export async function develop(
  buildStrip: () => Promise<Blob>,
  frames: readonly FrameSpec[],
  shadeDeps: { shot1: Img; buildShade: typeof buildShade },
): Promise<Blob>
```

`develop` composites each frame's `FrameSpec.shade` (R5.6: a depth composites the Shade via `buildShade`, `null` composites nothing), then applies `applyTreatment` at `levelForFrame(index, frames.length)` in the fixed order desaturation → coarser pixels → Marker edge trace (R5.2), tracing edges with a stroke width ≤ 2px at working resolution (R5.5). The reveal animation itself (top-to-bottom, paper-white start) stays the existing printer-progress/clip-path mechanism already in `ReceiptScreen.tsx` (R5.1, R6.5-driven) — `develop()` only has to return the fully treated Strip PNG (R5.8) that the clip-path reveals. The live `Camera_Image` path (`PreviewStage.tsx`) is untouched (R5.7) since treatment is applied to an offscreen strip canvas, never to `booth.video`/the live preview canvas.

### 4. Receipt (`src/compositor/receipt.ts`)

Already draws on `--paper-warm` with dashed rules in `greySoft` and Pixel font (R6.1–6.3 largely met). Two additions:
- A date-formatting helper `formatReceiptDate(d: Date): string` returning `YYYY-MM-DD` local date (A7), inserted as the second receipt line.
- `src/director/machine.ts`'s `RECEIPT_LINES` already matches R6.4's required fixed text (`'Booth No. 4'`, `'PARTICIPANTS: 2'`, `'PHOTOS TAKEN: 5'`, `'see you again'`); the date line is added by the caller (`runtime.ts`'s `receipt` effect handler) between the first and third lines before calling `compositor.receipt(lines)`, keeping `machine.ts` free of `Date` usage (pure reducer).

### 5. Extra feeds (`src/ui/ReceiptScreen.tsx`)

Adds a `useEffect` that, once `view.receipt` is set and not under reduced motion (R6.9), schedules `booth.printer.feed()` at +3s and a second `feed()` at +3s after the first resolves (A6, R6.5), passing no image argument (R6.6: blank paper). The effect's cleanup cancels any pending `setTimeout` on unmount/exit (R6.7), and the feed call sites already swallow `AbortError` the same way the existing first `feed()` call does (R6.8) by reusing the existing `.catch()` pattern already present in the component.

### 6. Blob and eyes (`src/ui/BlobOverlay.tsx`, `Stickers.tsx`)

`BlobOverlay` already computes `t = step / of` and exposes `data-step`/`data-arrived`; CSS (`decay.css` or a new `blob.css` section) animates `--blob-t` to move the shape from the tray window border to the preview edge over ≤ 600ms (R4.5), jumping instantly under `prefers-reduced-motion` (R4.6) using the same `prefersReducedMotion()` helper already used in `ReceiptScreen.tsx`. The Blob shape is an irregular soft-edged spray drawn with grain (SVG filter or canvas noise, R4.1), colored `--plum-black` only, with no red and no pure `#000` (R4.7), and no eyes/mouth shapes drawn into it (R4.2).

Eye stickers (`Stickers.tsx`) read the Director's `eyes` ui effect (`target: 'blob' | 'front'`) already wired into `OtherView.eyes`; a small geometry helper computes the rotation angle from each sticker's fixed position toward the blob's current CSS position when `target === 'blob'` (R4.8), or resets to 0deg when `target === 'front'` (R4.9).

### 7. Decay visuals (`src/ui`, `decay.css`, `theme.css`)

Extends the existing `--decay`/`--decay-1`/`--decay-2`/`--decay-3` band variables:
- Captions get a scribble overlay (`--plum-black`) plus a `--marker` star once `--decay > 0.3` (R7.1–7.2), implemented as a CSS rule gated on `--decay-2` reaching a non-zero value (consistent with the existing banding pattern already in `decay.css`).
- Up to 4 extra `Eye_Sticker`s are added one at a time across the 0.3–0.6 band (R7.3), driven by a small React computation `extraEyeCount(decay) = clamp(floor((decay - 0.3) / 0.075), 0, 4)` evaluated from the existing `--decay` value already read into JS where needed (or a `ResizeObserver`/`getComputedStyle` read already used elsewhere) — no sound, no animated entrance (`opacity`/`transform` set directly, not transitioned).
- The Address Bar swaps to the A9 rewritten text above decay 0.6 and reverts at or below 0.6 (R7.4–7.5), via a single boolean computed from `--decay` compared against 0.6.
- `UI_Overlay` grain opacity and vignette strength are expressed as `calc()` formulas of `var(--decay)` that are monotonic non-decreasing by construction (e.g. linear or `color-mix` interpolation without a decreasing term), satisfying R7.6; the overlay's CSS selectors target UI chrome containers only, explicitly excluding `.preview`/camera canvas classes (R7.7, verified by the existing selector-scoping pattern already used for `.window-bar` et al.).
- Exiting resets `--decay` to 0 (already done by the Director's `exitOut()` emitting `decayFx(0)`), which restores captions, address bar text and eye count via the same CSS/derived-state formulas (R7.8).
- All decay transitions are skipped under `prefers-reduced-motion` (R7.9), matching the existing `@media (prefers-reduced-motion: reduce)` block in `decay.css`.
- All decay colors route through existing theme variables (R7.10); no new hex literals are introduced.

### 8. Machine fix (`src/director/machine.ts`)

```ts
// before
let last = prev.lastLuminanceMs
// after
let last = next.lastLuminanceMs !== null && prev.lastLuminanceMs !== null
  ? Math.max(next.lastLuminanceMs, prev.lastLuminanceMs)
  : (next.lastLuminanceMs ?? prev.lastLuminanceMs)
```

This is the only line changed in `finalize`. Everything downstream (the luminance-effect spacing loop) already reads/writes `last` and is unaffected in shape; it now starts from the correct seed. No other story, timeline or reducer output changes (R8.5).

## Data Models

```ts
// src/compositor/types.ts (extended)
export interface Compositor {
  shade(target: Img, shot1: Img, depth: Depth): Promise<Img>   // A1: shot1 added
  setMirrorDelay(ms: number): Promise<void>
  freezeMirror(): Promise<void>
  unfreezeMirror(): Promise<void>
  pushMirrorFrame(frame: Img, atMs: number): void              // new: feeds the ring buffer
  currentMirrorFrame(nowMs: number): Img | null                // new: reads the selection for rendering
  develop(frames: readonly FrameSpec[]): Promise<Blob>
  receipt(lines: readonly string[]): Promise<Img>
}

// src/compositor/mirror.ts
export interface MirrorFrame { img: Img; atMs: number }
export interface MirrorBuffer { /* as above */ }

// src/compositor/develop.ts
export interface TreatmentLevel { desaturate: number; pixelSize: number; edgeTrace: boolean }

// src/director/types.ts: unchanged (FrameSpec, ShadeRef already present)
// src/director/machine.ts: DirectorState.lastLuminanceMs semantics corrected, shape unchanged (number | null)
```

No persisted data model is introduced; nothing crosses a network boundary (R9.5, R9.6). `Img` remains the existing `src/booth` type (`CanvasImageSource`-compatible). The Compositor continues to avoid importing anything from `src/director` (R2.6, R9.2): `FrameSpec`/`ShadeRef`-shaped types stay declared independently in `src/compositor/types.ts`.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Per A11, this spec is limited to five property-based tests, matching the Test Plan Constraints list. All other acceptance criteria are covered by unit/example tests (see Testing Strategy).

### Property 1: Shade size strictly increases with depth

For any Shot_One image, Target_Shot image and canvas size, the Shade's bounding-box width at depth 1 is strictly less than at depth 2, which is strictly less than at depth 3.

**Validates: Requirements 2.4**

### Property 2: Shade determinism

For any Shot_One image, Target_Shot image, depth and canvas size, calling `shade` twice with identical inputs produces images with identical pixel data.

**Validates: Requirements 2.5**

### Property 3: Mirror delay clamp and delayed frame selection

For any requested delay value (including values below 0 and above 350) and any sequence of pushed frames with timestamps, the Mirror_Buffer clamps the applied delay to the range 0 to 350, and the frame shown at any time equals the buffer's frame selected by `now - clampedDelay`.

**Validates: Requirements 3.2, 3.3**

### Property 4: Develop treatment level increases monotonically across frames

For any sequence of frame specs of length `n`, the treatment level computed for frame `k+1` is strictly greater than the level computed for frame `k` for every consecutive pair, and a frame whose computed level is 0 leaves its pixels unchanged.

**Validates: Requirements 5.2, 5.3, 5.4**

### Property 5: Decay overlay strength is monotonic in decay

For any two decay values `d1 <= d2` in the range 0 to 1, the computed grain opacity and vignette strength at `d2` are each greater than or equal to their values at `d1`.

**Validates: Requirements 7.6**

## Error Handling

- **Missing shot 1 / missing target image**: `resolveImage` in `runtime.ts` already throws if a captured shot is missing; `buildShade` treats a zero-width/zero-height source the same way `drawCover` currently does (falls back to the canvas's own size), so `shade()` never throws on a degenerate image — it degrades to an undetailed shade rather than crashing the session.
- **Canvas context unavailable**: every draw function (`drawShade`, `drawReceipt`, the new `applyTreatment`) already follows the existing pattern of checking `ctx` for null and returning the untouched canvas/image rather than throwing, matching `stub.ts`'s current behavior.
- **Mirror buffer empty on freeze**: `freeze()` is a no-op when no frame has ever been pushed (R3.9); `currentFrame` falls through to the live-preview case instead of returning `null` into a render path that expects an image.
- **Extra feed rejects with `AbortError`**: `ReceiptScreen`'s scheduled `feed()` calls catch and discard `AbortError` specifically (matching the existing `.catch()` on the first `feed()` call), and any other rejection is also swallowed to avoid an unhandled promise rejection surfacing as a console error during an already-imperfect teardown; no further feed is scheduled either way.
- **Exit mid-sequence**: exiting (Esc or exit button) clears the Mirror_Buffer, cancels the blob animation state (already reset via `initialState` on `exit`) and cancels any pending `ReceiptScreen` feed timers (R9.10); each of these three cleanups is independent so a failure in one (e.g. a timer already fired) does not block the others.
- **`finalize` seed with both `lastLuminanceMs` null**: the corrected seed expression returns `null` only when both `prev.lastLuminanceMs` and `next.lastLuminanceMs` are `null`, matching the pre-existing initial-state contract (`lastLuminanceMs: null` before any luminance effect has occurred).

## Testing Strategy

**Unit and integration tests** (Vitest) cover every acceptance criterion not selected as one of the five properties above, including:
- Shade: luminance ≤ 12% and max channel delta ≤ 8 on 2-3 representative source images (R1.2, R1.3); no readable facial-detail run-length scan on a sharp-edged synthetic source (R1.6); blur implementation does not set `ctx.filter` (R1.4); grain/soft-edge alpha gradient present on one rendered shade (R1.5).
- Depth placement examples for depths 1, 2 and 3 (R2.1–2.3); pixels outside the shade bounding box unchanged, on 2-3 images (R2.7); frame 4 (`shade: null`) returns target pixels unchanged (R2.8); `Compositor.shade` signature takes shot 1 and the compositor module imports nothing from `src/director` (R2.6, extends `boundary.test.ts`).
- Mirror buffer caps at 30 frames (R3.1, A5); freeze/unfreeze example sequence around "shot 3" (R3.4, R3.5); exit clears the buffer and releases the held frame (R3.8); freeze before any frame leaves the preview live (R3.9).
- Blob rendering has no eyes/mouth shapes (R4.2); step `of` touches the preview edge (R4.4); animation duration ≤ 600ms (R4.5) and instant jump under reduced motion (R4.6); blob color is `--plum-black` with no red/pure-black (R4.7); eyes rotate toward blob position for a few sample positions (R4.8) and reset forward (R4.9); same step renders identical output on repeat (R4.10); monotonic step-to-position example sweep (R4.3).
- Strip reveal wiring (top-to-bottom clip-path) with a mocked printer (R5.1); edge trace stroke width ≤ 2px (R5.5); `shade` depth vs `null` compositing (R5.6); live camera path untouched (R5.7, asserted by checking `PreviewStage` is not modified / has no new dependency on treatment code); `develop()` resolves to a `Blob` with `type: 'image/png'` (R5.8); no hard-coded hex colors in the treatment code (R5.9, static scan).
- Receipt background/grain/font/dashed-rule checks (R6.1–6.3); exact fixed content plus `YYYY-MM-DD` date for 2-3 fixed dates (R6.4); fake-timer test for the two scheduled feeds at +3s/+6s with no image argument (R6.5, R6.6); feed cancellation on unmount/exit (R6.7); `AbortError` swallowed with no further feed (R6.8); feeds skipped under reduced motion (R6.9).
- Decay band examples at representative `--decay` values for caption scribble + marker star (R7.1, R7.2), extra eye sticker count across the 0.3-0.6 band (R7.3), address bar text above/at/below 0.6 (R7.4, R7.5), overlay selectors never target the camera/preview area (R7.7), full restore on decay return to 0 (R7.8), no transitions under reduced motion (R7.9), no hard-coded decay colors (R7.10, static scan).
- The one new Machine regression test (R8.1, R8.2, R8.4, R8.6): dispatch `enter`/`start` to reach a playing phase, dispatch `{ type: 'flash' }`, assert `state.lastLuminanceMs` is at least the clock time of the flash; this test fails against the current code (confirmed above) and passes once the `finalize` seed fix lands. Existing `machine.test.ts`/`properties.test.ts` coverage of luminance-effect spacing (R8.3) and of all other reducer outputs (R8.5) continues to run unmodified as the non-regression check.
- Boundary checks extended to include `src/compositor` alongside the existing `src/booth`/`src/audio` checks (R9.1, R9.2, R9.3); exactly four shots captured per session (R9.4, existing); no new image/audio assets added (R9.5, repo diff review); no network calls carrying media data (R9.6, existing `privacy.test.ts`); no `alert`/`confirm` (R9.7, existing); no exclamation marks in the new Other Side copy strings, including `RECEIPT_LINES` and the A9 address bar text (R9.8); no existing character/mascot/brand (R9.9, design review); Esc/exit stops the mirror buffer, blob animation and pending feed timers together (R9.10).

**Property-based tests** (fast-check, already the project's existing PBT library per `tech.md`) implement exactly the five properties above, each as a single test tagged with its design property number and run at a minimum of 100 iterations:
- **Feature: spirit-compositor, Property 1: Shade size strictly increases with depth** — generates random source/target image sizes and pixel content, builds the shade at all three depths, asserts strict width ordering.
- **Feature: spirit-compositor, Property 2: Shade determinism** — generates random inputs, calls `shade` twice, asserts identical pixel buffers.
- **Feature: spirit-compositor, Property 3: Mirror delay clamp and delayed frame selection** — generates random requested delay values (including out-of-range) and random frame-timestamp sequences, asserts the clamp and the selection rule.
- **Feature: spirit-compositor, Property 4: Develop treatment level increases monotonically across frames** — generates random frame-spec sequences, asserts strictly increasing levels and the level-0 no-op case.
- **Feature: spirit-compositor, Property 5: Decay overlay strength is monotonic in decay** — generates random pairs of decay values in [0, 1], asserts non-decreasing grain opacity and vignette strength.

Each property test imports pure functions directly (`buildShade`'s size/determinism logic, `MirrorBuffer`'s clamp/selection logic, `levelForFrame`, and the overlay strength formula extracted as a plain function of `--decay` rather than read from computed CSS) so that no DOM/canvas mocking is required for the generative core, keeping iteration cost low per the workflow's PBT cost guidance.
