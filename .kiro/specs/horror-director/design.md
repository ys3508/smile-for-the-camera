# Design Document: horror-director

## Overview

horror-director plays Chapter 01 "The Fourth Frame" inside the existing booth. The story is a pure reducer, the Director. A thin Runtime feeds it clock ticks, booth events and signals, and performs the effects it returns. The story text is `.kiro/steering/chapter-01-beats.md` and is not changed by this spec.

Design decisions and their reasons:

| Decision | Reason |
|---|---|
| The Director is `(state, input) -> { state, effects }` with no timers. Effects carry a `delayMs` offset. | The reducer stays deterministic, and a test can replay a whole session on a virtual clock. |
| Effects are plain JSON data. Images are named, never carried. For example `{ shade: 2 }` or `{ clean: true }`. | Requirement 1.6 and 7. The Runtime resolves the names to images through the Booth and the Compositor. |
| Beat timings, gates, volume caps and step intervals are data in `timeline.ts`. | Requirement 2. Timing changes need no logic change. |
| One file per Horror_Event. `timeline.ts` lists the event ids of each beat. | Requirement 8. An event has no knowledge of time. The timeline decides when it runs. |
| Booth additions are optional parameters and one new method. Existing calls behave as before. | Requirement 14.7. The Sweet Side is unchanged. |
| The Compositor is an injected interface with a stub in `src/compositor`. | Requirement 13.9. A later spec swaps the implementation. |
| `docs/EVENTS.md` is rendered by a pure function in `src/director/catalog.ts`. A script writes the file and a test compares it. | Requirement 16. Script and test share one renderer. |

### Choices made without asking (assumptions)

1. **Chapter clock.** The chapter clock `clockMs` is set to 8000 when `start` arrives (the 0:08 beat). CONSENT holds with no clock. This matches the beat sheet, where CONSENT is 0:00 to 0:08.
2. **Shot beats are shot-driven.** The beats 0:22 and 0:30 are entered as soon as shot 1 and shot 2 are recorded (the "countdown" advance), and the clock jumps forward to the beat's target time if it is behind. Beats never run earlier than their data allows by more than a signal or shot, and a late shot never skips a beat.
3. **Gates.** A beat can require a minimum shot count to be entered (`entryShots`). The 1:13 beat also requires the blob to have arrived. If the user is slow, the story waits and the clock keeps running.
4. **`phase` of an event may be a list.** `kaomoji-mood` (UNEASE, BREACH) and `mirror-freeze` (BREACH, TAKEN) run in two phases, so `phase` is `Phase | readonly Phase[]`. The catalog prints the list joined by `, `.
5. **"Sudden effect" counting.** Peak-blackout emits two effects, a fade and a silence. Requirement 5.6 and 17.5 count them as one sudden effect per session. The design counts sudden event runs: `state.suddenRuns <= 1`, and every effect of that run carries `sudden: true`.
6. **Four captures.** Requirement 17.6 says "exactly four capture effects". Shots 1 to 3 are made by the user through `runSequence` (requirement 14.4), so they reach the Director as `shot` inputs, not as capture effects. The property is therefore: three `shot` inputs from the user plus exactly one capture effect, and that effect comes from `auto-fourth-shot`. The requirement text could be tightened later. This design does not change it.
7. **Luminance spacing.** The spacing rule applies to full-screen luminance effects the Director schedules (the peak fade or dim, and the shutter flash of the auto shot). User-triggered flashes for shots 1 to 3 are spaced by the Booth (`MIN_FADE_GAP_MS`, already 1000 ms). The Director also records every `flash` input, and moves the peak later if a flash happened less than 1000 ms before.
8. **Shade image.** `Compositor.shade(source, depth)` returns the source photo with the shade composited in. The stub draws a dark blurred circle in `--plum-black` with grain. The position and size depend on depth only. The stub's blur is done by drawing small and back, not `ctx.filter` (Safari parity, same as `filters.ts`).
9. **Countdown override timing.** The shot 3 countdown starts 1000 ms after shot 2 is recorded (`MIN_FADE_GAP_MS`) and runs 3, 2, 1 at 1000 ms steps. The events anchor their effects to the shot-2 entry of the 0:30 beat with these constants from `timeline.ts`. The Runtime hook `beforeShutter(2)` waits `HOLD_ZERO_EXTRA_MS` so the shutter fires one beat after 0 appears.
10. **The -1 label.** `countdown-minus-one` shows `-1` 300 ms before the capture (in both intensities). The capture itself is at the instant requirement 10.11 states.
11. **Shot 4 sound.** The Booth plays the shutter itself for every capture. For shot 4 the Runtime calls `capture({ silent: true })`, and the Director's `shutter` audio effect (louder in Full) plays the sound. The Gentle volume cap applies to Director audio effects. The Booth's own shutter for shots 1 to 3 is unchanged.
12. **Receipt and strip.** The "develop" slide is done by the UI. The Compositor stub returns the PNG strip, the UI reveals it top to bottom with a CSS clip driven by the existing `booth.printer` progress.
13. **Out of scope here.** Decay-driven filter bands on the camera image (desaturation, coarse pixels, posterization, marker edges) are not built. Requirement 12.6 only permits them. They belong to the later Compositor spec. The live preview in this spec changes only through the 50% dim and the 200 ms fade.

## Architecture

```mermaid
flowchart LR
  subgraph UI[src/ui - wiring only]
    Landing --> OtherSide
    OtherSide --> useDirector
    OtherSide --> SweetSide
  end
  useDirector --> Runtime
  Runtime -->|input| Director[director/machine.ts<br/>pure reducer]
  Director -->|effects as data| Runtime
  Signals[signals/timed.ts] -->|signal inputs| Runtime
  Runtime -->|ui| View[ui view store]
  Runtime -->|decay| Root[document root --decay]
  Runtime -->|audio| Synth[audio/synth.ts]
  Runtime -->|booth| Booth[booth/index.ts]
  Runtime -->|compositor| Comp[compositor/stub.ts]
  Booth -->|onShot, onFlash| Runtime
  Director -.reads.-> Timeline[timeline.ts data]
  Director -.runs.-> Registry[registry.ts + events/*.event.ts]
```

Import rules, checked by tests:

- `src/booth` and `src/audio` never import `src/director` (existing boundary test).
- `src/director/machine.ts`, `timeline.ts`, `registry.ts` and `events/*` import nothing from `src/ui`, `src/audio` or `src/booth` at runtime. `import type` is allowed. They use no timer, DOM or audio global.
- `src/signals` imports no face-model package.
- `src/compositor` may import `src/booth` (public API) and never `src/director`.
- The Runtime is the only module that touches Booth, Synth, Compositor and the DOM root. The UI creates it and holds no story logic.

### Layout

```
src/director/
  types.ts        Input, Effect, DirectorState, Beat, HorrorEvent, Intensity, Phase
  timeline.ts     BEATS, constants (caps, intervals, hold times). Plain data.
  machine.ts      initialState, reduce(state, input)
  registry.ts     EVENTS (14), byId
  events/*.event.ts   one file per event (14)
  catalog.ts      renderCatalog(events): string
  runtime.ts      createRuntime(deps)
  index.ts        public exports
  testkit.ts      (test only) virtual-clock simulator, fast-check arbitraries
src/signals/
  types.ts        Signals, SignalSample
  timed.ts        createTimedSignals()
  index.ts
src/compositor/
  types.ts        Compositor interface and argument types
  shade.ts        stub shade (dark blurred circle + grain)
  develop.ts      stub develop (existing strip via injected buildStrip)
  receipt.ts      stub receipt canvas
  stub.ts         createStubCompositor(deps)
  index.ts
src/audio/
  sounds.ts       SoundName list (type + const)
  synth.ts        + play(name, opts), stopAll(), shutter(volume?)   (additions)
src/ui/
  OtherSide.tsx   shell: consent, booth, receipt, exit button, Esc
  ConsentCard.tsx
  OtherBooth.tsx  booth screen for the Other Side (reuses PreviewStage, Tray, Window, FrameOverlay)
  BlobOverlay.tsx, ReceiptScreen.tsx
  useDirector.ts  creates the Runtime, exposes the view with useSyncExternalStore
  otherView.ts    pure presentational reducer: ui effects -> view model
  decay.css       decay bands, variables only
scripts/gen-events.ts   writes docs/EVENTS.md
docs/EVENTS.md          generated
```

## Components and Interfaces

### Director types (`src/director/types.ts`)

```ts
export type Phase = 'IDLE' | 'CONSENT' | 'SWEET' | 'UNEASE' | 'BREACH' | 'TAKEN' | 'DEVELOP' | 'RECEIPT'
export type Intensity = 'gentle' | 'full'
export type Mode = 'sweet' | 'other'

export type Input =
  | { type: 'enter' }
  | { type: 'start' }
  | { type: 'exit' }
  | { type: 'setIntensity'; intensity: Intensity }
  | { type: 'shot'; index: number }          // from Booth.onShot
  | { type: 'flash' }                        // from Booth.onFlash
  | { type: 'tick'; dtMs: number }           // dtMs >= 0
  | { type: 'signal'; name: 'smile' | 'blink' | 'facePresent'; value: boolean }

export type SoundName =                      // mirrors src/audio/sounds.ts
  | 'jingle' | 'jingle-flat' | 'jingle-detuned' | 'room-tone' | 'drone'
  | 'tick' | 'knock' | 'shutter' | 'printer-hum' | 'dim-hum' | 'silence' | 'stop'

export type ShadeRef = { shade: 1 | 2 | 3 } | { clean: true }

export type UiOp =
  | { op: 'consent'; intensity: Intensity; lines: readonly string[] }
  | { op: 'prompt'; text: string; fiction?: boolean }
  | { op: 'chip'; text: string | null }
  | { op: 'kaomoji'; text: string }
  | { op: 'countdown'; values: readonly number[]; stepMs: number; holdLastMs: number }
  | { op: 'progress'; value: number }                       // 0..1
  | { op: 'blob'; step: number; of: number }                // 0 = tray window border, of = on the preview
  | { op: 'eyes'; target: 'blob' | 'front' }
  | { op: 'fade'; level: 0 | 0.5; ms: number; holdUntil: 'shot' }   // luminance effect
  | { op: 'receipt-buttons' }
  | { op: 'navigate'; to: 'sweet' }

export type CompositorOp =
  | { op: 'setMirrorDelay'; ms: number }
  | { op: 'freezeMirror' } | { op: 'unfreezeMirror' }
  | { op: 'develop'; frames: readonly [FrameSpec, FrameSpec, FrameSpec, FrameSpec] }
  | { op: 'receipt'; lines: readonly string[] }
export type FrameSpec = { shade: 1 | 2 | 3 | null; pose?: 'own' }

export type BoothOp =
  | { op: 'capture'; shot: 4; silent: true }
  | { op: 'setThumbnail'; index: 0 | 1 | 2; image: ShadeRef }
  | { op: 'setPrint'; index: 0 | 1 | 2; image: ShadeRef }

export type Effect = { delayMs: number; source: string; sudden?: true } & (
  | { kind: 'ui' } & UiOp
  | { kind: 'decay'; value: number }
  | { kind: 'audio'; sound: SoundName; volume: number; durationMs?: number }
  | { kind: 'booth' } & BoothOp
  | { kind: 'compositor' } & CompositorOp
  | { kind: 'stop-camera'; reason: 'shot-4' | 'exit' }
)
```

`source` is an event id or `'core'`. `delayMs` is relative to the step that produced the effect. The absolute time of an effect is `state.clockMs + delayMs`. No effect holds a function or a class instance.

Sound names contain no burst or screamer sound (requirement 5.8). Effect `op` names contain nothing that imitates an OS dialog or a permission prompt (5.11). A test checks both vocabularies.

### Timeline (`src/director/timeline.ts`)

```ts
export interface Beat {
  id: '0:00' | '0:08' | '0:14' | '0:22' | '0:30' | '0:38' | '0:44' | '0:54' | '1:06' | '1:13' | '1:19' | '1:31'
  atMs: number
  phase: Phase
  decay: number
  advance: 'user' | 'timer' | 'shot' | 'smile' | 'blink' | 'auto'  // the "Advance when" column
  entryShots: number          // shots recorded before the beat can be entered
  needsBlobArrival?: true
  events: readonly string[]   // event ids run on entry
}
```

| id | atMs | phase | decay | advance (into this beat) | entryShots | events |
|---|---|---|---|---|---|---|
| 0:00 | 0 | CONSENT | 0 | user (`enter`, then `start`) | 0 | none |
| 0:08 | 8000 | SWEET | 0 | user (`start`) | 0 | none |
| 0:14 | 14000 | SWEET | 0 | timer | 0 | none |
| 0:22 | 22000 | SWEET | 0.05 | shot | 1 | none |
| 0:30 | 30000 | UNEASE | 0.2 | shot | 2 | countdown-holds-zero, faces-two-flicker |
| 0:38 | 38000 | UNEASE | 0.35 | smile | 3 | mirror-delay, kaomoji-mood |
| 0:44 | 44000 | UNEASE | 0.45 | timer | 3 | thumbnail-reveal, prompt-dont-move |
| 0:54 | 54000 | BREACH | 0.6 | timer | 3 | the-escape, stickers-watch, kaomoji-mood |
| 1:06 | 66000 | BREACH | 0.75 | timer | 3 | all-done-lie, mirror-freeze |
| 1:13 | 73000 | TAKEN | 0.9 | timer (and blob arrived) | 3 | peak-blackout, peak-dim, mirror-freeze, countdown-minus-one, auto-fourth-shot |
| 1:19 | 79000 | DEVELOP | 1.0 | timer | 4 | none |
| 1:31 | 91000 | RECEIPT | 1.0 | timer | 4 | none |

The column `advance` says what may bring the beat in before `atMs`. `timer` beats enter exactly when `clockMs >= atMs` and the gates hold. `shot` beats enter when `shots >= entryShots`, at any clock value. `smile` beats enter when a smile signal arrives and `shots >= entryShots`. The Timed_Fallback never raises a signal, so every `smile` and `blink` beat falls back to the timer (requirement 6.3). When a beat is entered early, `clockMs` is set to `max(clockMs, atMs)`, so later beats keep their spacing.

Core effects of a beat, written in `machine.ts` and not in events:

| Beat | Core effects |
|---|---|
| 0:08 | prompt "Smile for the camera", kaomoji (>ᴗ<), decay 0 |
| 0:22 | decay 0.05 (the chip, the flat note and decay 0.05 on `shot` index 1, see below) |
| 0:30 | audio `stop` (music), audio `room-tone`, decay 0.2 |
| 1:19 | decay 1.0, audio `printer-hum`, compositor `develop` with `[{shade:1},{shade:2},{shade:3,pose:'own'},{shade:null}]` |
| 1:31 | decay 1.0, compositor `receipt` (Booth No. 4, PARTICIPANTS: 2, PHOTOS TAKEN: 5, see you again), ui `receipt-buttons`, audio `stop` |

Every beat entry emits a decay effect with the beat's value (requirement 2.6). Other constants in `timeline.ts`:

```ts
export const GENTLE_VOLUME_CAP = 0.3
export const BLOB_STEPS = 12
export const BLOB_STEP_MS = { gentle: 1500, full: 1200 }
export const FADE_MS = 200
export const SILENCE_MS = 1000
export const MIN_LUMINANCE_GAP_MS = 1000
export const FLICKER_MS = 400
export const SHOT3_ZERO_OFFSET_MS = 4000   // 1000 gap + 3 counts
export const HOLD_ZERO_EXTRA_MS = 1000
export const SHUTTER_VOLUME = { gentle: 0.3, full: 0.8 }
```

The file holds data only and no function (requirement 2.3).

### Director state and reducer (`src/director/machine.ts`)

```ts
export interface DirectorState {
  phase: Phase
  mode: Mode                    // 'sweet' only when phase is IDLE
  intensity: Intensity          // default 'gentle'
  clockMs: number               // sum of tick dtMs, plus forward jumps on early entry
  beat: number                  // index into BEATS, -1 in IDLE
  shots: number                 // 0..4, from `shot` inputs
  decay: number                 // highest decay emitted this session
  lastLuminanceMs: number | null
  suddenRuns: 0 | 1
  blob: { step: number; nextAtMs: number | null }
  captureScheduled: boolean
}
export const initialState: DirectorState
export function reduce(state: DirectorState, input: Input): { state: DirectorState; effects: Effect[] }
```

Rules, in the order the reducer applies them:

1. **`exit`**, in any phase (also IDLE): returns `initialState` and these effects, all with `delayMs: 0`: `stop-camera` (reason `exit`), decay 0, audio `stop`, ui `navigate` to `sweet`.
2. **`enter`** in IDLE: phase CONSENT, mode `other`, effects: ui `consent` (Gentle preselected, the six notice lines), audio `jingle`.
3. **`setIntensity`** in CONSENT: stores it, no effects. In any other phase it is invalid.
4. **`start`** in CONSENT: phase SWEET, `clockMs = 8000`, enters beat 0:08. It is the first input that can lead to a booth effect (requirement 5.3).
5. **`tick`** in SWEET and later: `clockMs += dtMs`, then the blob steps that are due, then the beat advance loop.
6. **`shot`** with `index === state.shots`: `shots += 1`, then shot effects, then the beat advance loop.
   - index 1: ui chip "faces: 1", audio `jingle-flat` (one note), decay 0.05.
   - index 3: audio `shutter` at `SHUTTER_VOLUME[intensity]`, then `stop-camera` (reason `shot-4`) in the same step (requirement 10.13, 10.14).
7. **`flash`** in a non-IDLE phase: records `lastLuminanceMs = clockMs`. No effects.
8. **`signal`** `blink` in BREACH: brings the next blob step forward (only while the blob has not arrived). `smile` is used by the beat advance loop. `facePresent` is stored nowhere and is accepted as a valid no-op.
9. Any other input in any other phase is invalid: the function returns the same state object and `effects: []` (requirement 3.8). Inputs in IDLE other than `enter` and `exit` are invalid.

**Beat advance loop.** While a next beat exists and its entry condition holds, the Director enters it. The loop enters beats one at a time and in order, so a beat is never skipped. The entry condition is:

- `shots >= entryShots`, and
- for `needsBlobArrival`, `blob.step === BLOB_STEPS`, and
- `clockMs >= atMs` or the beat's `advance` is `shot` or (`smile` and a smile signal is the current input).

Entering a beat sets `phase`, sets `clockMs = max(clockMs, atMs)`, emits the decay effect and core effects, then runs the listed events. The loop runs the events listed on the beat for which `intensityAllowed(event, intensity)` holds and `phaseMatches(event, beat.phase)` holds (requirement 8.7).

**Blob steps.** The `the-escape` event emits step 1 on entry (trigger `enter`) and sets `blob.nextAtMs = clockMs + BLOB_STEP_MS[intensity]`. On a tick with `clockMs >= nextAtMs`, or on a `blink` signal, the Director calls `the-escape.run` with trigger `step`, which emits the next `blob` ui effect and an audio `knock`. At `step === BLOB_STEPS` the blob touches the preview, and the 1:13 gate is open.

**Finalisation** (`finalize(state, effects)`, applied to every step):

1. Gentle: drop every effect with `sudden: true`, and clamp every audio `volume` to `GENTLE_VOLUME_CAP`.
2. Decay: raise a decay `value` below `state.decay` to `state.decay`. Exit resets the floor to 0.
3. Luminance: for each effect that is a full-screen luminance change (ui `fade`, and the capture of shot 4), compute its absolute time. If it is less than `MIN_LUMINANCE_GAP_MS` after `lastLuminanceMs`, shift it, and the effects chained to it (silence, `-1`, capture), later. Then store its time. Every `fade` has `ms >= FADE_MS`.
4. Sudden: set `suddenRuns` to 1 when a sudden event ran. The Director does not run a sudden event if `suddenRuns` is already 1.

The reducer calls only pure functions and reads no global. `elapsed` exists only as `clockMs` (requirement 1.7).

### Horror events (`src/director/events/`)

```ts
export interface EventContext {
  readonly intensity: Intensity
  readonly beat: Beat['id']
  readonly trigger: 'enter' | 'step'
  readonly state: Readonly<DirectorState>
}
export interface HorrorEvent {
  readonly id: string
  readonly phase: Phase | readonly Phase[]
  readonly intensity: 'both' | 'gentle' | 'full'
  readonly sudden: boolean
  readonly describe: string                       // one line, no line break
  readonly run: (ctx: EventContext) => Effect[]   // pure, plain data
}
```

Each file `src/director/events/<id>.event.ts` has one `export const event: HorrorEvent`. `registry.ts` imports all 14 explicitly, in the order of the table below, and exports `EVENTS: readonly HorrorEvent[]`.

| id | phase | intensity | sudden | beat | what `run` returns |
|---|---|---|---|---|---|
| countdown-holds-zero | UNEASE | both | no | 0:30 | ui `countdown` `{values:[3,2,1,0], stepMs:1000, holdLastMs: 2000}` at `delayMs` 1000 |
| faces-two-flicker | UNEASE | both | no | 0:30 | chip "faces: 2" at `SHOT3_ZERO_OFFSET_MS`, chip "faces: 1" at `+ FLICKER_MS` (400 ms) |
| mirror-delay | UNEASE | both | no | 0:38 | compositor `setMirrorDelay` 0 to 350 in steps (0, 70, 140, 210, 280, 350 at 400 ms intervals), audio `drone` at low volume |
| kaomoji-mood | UNEASE, BREACH | both | no | 0:38, 0:54 | kaomoji `(o_o)` at 0:38, `( . . )` at 0:54 |
| thumbnail-reveal | UNEASE | both | no | 0:44 | per thumbnail i = 0, 1, 2, at 0, 1500, 3000 ms: `setThumbnail` shade i+1, `setPrint` shade i+1, audio `tick` |
| prompt-dont-move | UNEASE | both | no | 0:44 | prompt "don't move." |
| the-escape | BREACH | both | no | 0:54, step | `setThumbnail` index 2 `{clean:true}` (no `setPrint`), blob step, audio `knock` |
| stickers-watch | BREACH | both | no | 0:54 | ui `eyes` target `blob` |
| mirror-freeze | BREACH, TAKEN | both | no | 1:06, 1:13 | 1:06 compositor `freezeMirror`. 1:13 compositor `unfreezeMirror` just before the capture |
| all-done-lie | BREACH | both | no | 1:06 | prompt "All done! Printing your strip..." (`fiction: true`), ui `progress` rising 0 to 0.9 over the beat, audio `jingle-detuned` |
| peak-blackout | TAKEN | full | **yes** | 1:13 | ui `fade` level 0, 200 ms, `sudden`. Audio `silence` 1000 ms at `delayMs` 200, `sudden` |
| peak-dim | TAKEN | gentle | no | 1:13 | ui `fade` level 0.5, 200 ms. Audio `dim-hum` at low volume. No silence effect |
| countdown-minus-one | TAKEN | both | no | 1:13 | ui `countdown` `{values:[-1], stepMs:600, holdLastMs:0}` at capture time minus 300 ms |
| auto-fourth-shot | TAKEN | both | no | 1:13 | booth `capture` `{shot:4, silent:true}`. Full: at `200 + 1000` ms. Gentle: at `1000` ms |

`peak-blackout` is the only event with `sudden: true`. Because `peak-blackout` is `full` and the Director does not run `gentle`-only events in Full, exactly one of `peak-blackout` and `peak-dim` runs in any session that reaches TAKEN. `auto-fourth-shot` is the only source of the capture effect and the user has no control that fires shot 4.

Fiction text (`faces: 2`, "All done! ...", the receipt) is text only. No event or core effect calls `capture` for it and no effect claims a detection (requirement 11.9). From UNEASE on, all non-fiction prompt and chip text is lowercase with no `!` (requirement 9.11).

### Runtime (`src/director/runtime.ts`)

```ts
export interface RuntimeDeps {
  booth: () => Booth | null                 // null before the booth exists
  synth: () => Synth | null
  compositor: Compositor
  signals: Signals
  root?: { style: { setProperty(name: string, value: string): void } }  // default document.documentElement
  scheduler?: Scheduler                     // default: window timers + performance.now
  tickMs?: number                           // default 100
  onView?: (effect: Effect & { kind: 'ui' }) => void
  log?: (e: unknown) => void                // default console.error
}
export interface Scheduler {
  now(): number
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(h: unknown): void
  setInterval(fn: () => void, ms: number): unknown
  clearInterval(h: unknown): void
}
export interface Runtime {
  readonly state: DirectorState
  dispatch(input: Input): void
  /** Wires booth events and signals. Returns a disposer. */
  attach(booth: Booth): () => void
  destroy(): void
}
```

Behaviour:

- `dispatch(input)` calls `reduce`, stores the state, and schedules each effect at `delayMs` with `scheduler.setTimeout` (0 runs at once). Handles are kept so they can be cancelled.
- A ticker (`setInterval`, 100 ms) dispatches `{type:'tick', dtMs}` from `scheduler.now()` differences. It runs only while the phase is not IDLE and not CONSENT.
- `attach(booth)` subscribes `booth.onShot((i) => dispatch({type:'shot', index:i}))` and `booth.onFlash(() => dispatch({type:'flash'}))`. It subscribes to `signals` and dispatches `signal` inputs.
- `perform(effect)` by kind:
  - `ui`: `onView(effect)` (the UI_Layer view store).
  - `decay`: `root.style.setProperty('--decay', String(value))`.
  - `audio`: `synth.play(sound, { volume, durationMs })`, and `stop` calls `synth.stopAll()`. The `shutter` sound calls `synth.shutter(volume)`.
  - `booth`: `capture` calls `booth.capture({ silent: true })`. `setThumbnail` and `setPrint` resolve `ShadeRef` to an image: `{clean:true}` is `booth.state.shots[index].captured`, `{shade:n}` is `await compositor.shade(captured, n)`. The resolution is async and never blocks the next effect (requirement 13.10).
  - `compositor`: calls the matching Compositor method. `develop` and `receipt` publish their result to the view store through `onView`-like callbacks `onDeveloped(blob)` and `onReceipt(img)`.
  - `stop-camera`: reason `shot-4` calls `booth.stopCamera()`. Reason `exit` calls `booth.end()`.
- Every `perform` is wrapped in try/catch with `await` for async work. A thrown or rejected effect is logged and the next effect still runs (requirement 7.7).
- When the state returns to IDLE after `exit` the Runtime cancels every scheduled handle and the ticker, calls `synth.stopAll()`, sets `--decay` to `0`, and calls `compositor.setMirrorDelay(0)` and `compositor.unfreezeMirror()` (requirement 4.4).
- The first shot-1 to shot-3 flow does not go through `perform`: the UI starts it with `booth.runSequence({ upTo: 3, beforeShutter })`. `beforeShutter(index)` resolves after `HOLD_ZERO_EXTRA_MS` (scheduler timer) when `index === 2`, otherwise at once.
- The Runtime sends no image, video or audio data over a network. It uses no `fetch`, `XMLHttpRequest`, `WebSocket` or `sendBeacon` (requirement 15.1). A test scans `src` for these names.

### Booth API additions (`src/booth`)

All additions are optional parameters or new members. No existing signature changes, so `SweetSide` and every booth-core test remain valid.

```ts
export interface RunOptions {
  /** Total number of shots after which the run stops. 1..4, default 4. */
  upTo?: number
  /** Awaited after the count reaches 1 and before the shutter. Lets a caller hold the count. */
  beforeShutter?: (index: number) => Promise<void>
}
export interface CaptureOptions {
  /** Skip the shutter sound. The flash and the onShot event still fire. */
  silent?: boolean
}
interface Booth {
  runSequence(opts?: RunOptions): Promise<void>      // was runSequence()
  capture(opts?: CaptureOptions): Promise<ImageBitmap> // was capture()
  /** Stops every camera track now, without ending the booth. Idempotent. */
  stopCamera(): void
  /** True from a successful start() until the tracks are stopped. */
  readonly cameraLive: boolean
}
```

Behaviour:

- `runSequence({ upTo })` validates `upTo` as an integer from 1 to 4 and throws `RangeError` otherwise. The loop condition `state.shots.length < SHOT_COUNT` becomes `state.shots.length < upTo`. The pause `MIN_FADE_GAP_MS` after a shot runs only when `state.shots.length < upTo`. `beforeShutter` is awaited between the last count and `capture()`, with the abort signal respected. With no options the run is identical to today's.
- After shot 3 with `upTo: 3` the phase is `ready` and `releaseCamera()` has not run, so the camera stays live. Release in `capture()` still happens only when `state.shots.length >= SHOT_COUNT`, right after the fourth shot, as today. The camera is therefore live from the start of shot 3 until shot 4 is recorded and released immediately after it (requirement 14.5, 14.6).
- `capture()` already accepts phase `ready`, so the Runtime can call `capture({ silent: true })` for shot 4 after the `upTo: 3` run has ended. The existing guard still rejects a fifth capture and a capture while one is in progress.
- `silent` skips only `synth.shutter()`. `dispatch`, `onFlash`, release and `onShot` are unchanged.
- `stopCamera()` calls the existing `releaseCamera()`. `cameraLive` is `camera !== null`. The UI shows "camera off" only when `cameraLive` is false (requirement 15.3), which is after `camera.stop()` has stopped every track.
- The Sweet Side calls `runSequence()` and `capture()` without options and is unchanged. Booth tests for the new options sit beside the existing ones. No existing assertion changes.

### Audio additions (`src/audio`)

```ts
// sounds.ts
export const SOUND_NAMES = ['jingle','jingle-flat','jingle-detuned','room-tone','drone','tick','knock','shutter','printer-hum','dim-hum','silence','stop'] as const
export type SoundName = (typeof SOUND_NAMES)[number]
// synth.ts additions
interface Synth {
  play(name: SoundName, opts?: { volume?: number; durationMs?: number }): void
  stopAll(): void
  shutter(volume?: number): void     // optional volume, default as today
}
```

All sounds are synthesized (oscillators and filtered noise only for the booth shutter and printer, as now). `jingle` is a short pentatonic phrase. `jingle-flat` is one note a quarter tone low. `jingle-detuned` is the phrase detuned by about 40 cents. `room-tone` and `drone` are low looped oscillators with a lowpass. `knock` is a short low sine thump. `dim-hum` is a quiet low sine. `silence` ducks the master gain to 0 for `durationMs`. `stopAll` stops loops and clears the duck. No sound is a noise burst or a screamer, and all use the mute flag and the try/catch silent fallback of `synth.ts`.

### Signals (`src/signals`)

```ts
export interface SignalSample { smile: number; blink: boolean; facePresent: boolean }   // smile in 0..1
export interface Signals {
  readonly smile: number
  readonly blink: boolean
  readonly facePresent: boolean
  /** Called when a value changes. Returns a disposer. */
  subscribe(listener: (name: 'smile' | 'blink' | 'facePresent', value: boolean) => void): () => void
  start(): void
  stop(): void
}
export function createTimedSignals(): Signals    // smile 0, blink false, facePresent false, never notifies
```

The Timed_Fallback uses no sensor and never raises a signal, so the story advances by its timers. The Director has no reference to a Signals implementation. The Runtime accepts any `Signals`. `src/signals` imports no `@mediapipe` package, and there is no `face.ts` in this spec.

### Compositor (`src/compositor`)

```ts
export type Depth = 1 | 2 | 3
export interface Compositor {
  /** The source photo with the shade composited in, depth 1 (far corner) to 3 (right behind). */
  shade(source: Img, depth: Depth): Promise<Img>
  setMirrorDelay(ms: number): Promise<void>
  freezeMirror(): Promise<void>
  unfreezeMirror(): Promise<void>
  /** Develops the strip from the Booth's current print images. Returns the strip PNG. */
  develop(frames: readonly FrameSpec[]): Promise<Blob>
  /** Returns the receipt image. */
  receipt(lines: readonly string[]): Promise<Img>
}
export interface StubDeps {
  buildStrip: () => Promise<Blob>      // the composition's `booth.buildStrip`
  palette?: () => Palette              // default readPalette
  createCanvas?: () => HTMLCanvasElement
}
export function createStubCompositor(deps: StubDeps): Compositor
```

Stub behaviour (requirement 13):

- `shade`: draws the source cover-fit to a scratch canvas. Then draws the shade: a filled circle in `--plum-black` (read through the palette), blurred by drawing a small copy and scaling it up, with a deterministic position-hashed grain on its edge. Depth sets position and size: depth 1 small in the far corner, depth 2 larger and nearer the centre, depth 3 large and right behind the middle of the frame. No eyes, mouth or any feature. Output is the same size as the source and is never filtered with UI grain. The shade comes from procedural shapes only (requirement 15.4, 15.5).
- `setMirrorDelay`, `freezeMirror`, `unfreezeMirror`: resolve at once and do nothing.
- `develop`: calls `buildStrip()` and returns its blob. The prints were already set by the setPrint effects, so this is the existing strip composition from `src/booth`. The UI does the top-to-bottom reveal.
- `receipt`: draws a 360 x 420 canvas in `--paper-warm` with `--plum-black` Pixel type, one line per entry, centred, with a dashed `--grey-soft` rule above and below.

The Director and the Registry never await Compositor work. The Runtime starts each operation and moves on (requirement 13.10). A later spec swaps `createStubCompositor` for a better implementation at the composition root, with no change to the Director or the Runtime.

### UI layer (`src/ui`)

- `Landing`: the "The Other Side" polaroid becomes an enabled, keyboard-focusable `<button>` that calls a new `onOther` prop. The `locked` state and the "the door is still locked ( . . )" note are removed.
- `App`: adds the screen `'other'`. `onOther` shows `OtherSide`. The Director's `navigate: sweet` effect (after exit) calls `setScreen('sweet')`, which mounts a fresh `SweetSide`.
- `useDirector(makeBooth)`: creates the Runtime and the view store once, builds the booth only after the phase is SWEET or later (so the camera never starts before `start`), calls `runtime.attach(booth)`, and returns `{ view, state, dispatch }`.
- `otherView.ts`: a small presentational reducer, `(view, uiEffect) -> view`. Fields: `prompt`, `kaomoji`, `chip`, `countdownOverride`, `progress`, `blob`, `eyes`, `fade`, `consentOpen`, `receiptButtons`. It only stores what the Director said.
- `OtherSide`: while the phase is CONSENT it shows `ConsentCard`. In SWEET and later it shows `OtherBooth`. In RECEIPT it shows `ReceiptScreen`. It has a visible "Exit" button and a `keydown` listener on `window` for `Escape`, both sending `{type:'exit'}`. It calls neither `alert()` nor `confirm()`.
- `ConsentCard`: a scrapbook window listing: horror themes, sudden sounds or images, no strobe, the camera may take a photo on its own, photos never leave the device, Esc exits at any time. It has a two-option toggle (Gentle preselected, Full) that sends `setIntensity`, and a "Start" button that sends `start`.
- `OtherBooth`: the Sweet Side layout with the prompt, kaomoji and chip from the view, `PreviewStage`, `Tray`, and a `BlobOverlay` positioned along the window edges from `blob.step`. The shutter button calls `booth.runSequence({ upTo: 3, beforeShutter })`. The countdown glyph shows the override when present, else `state.countdown`. The `fade` effect sets an opacity on the preview wrapper with a CSS transition of at least 200 ms, and it is held until the next flash. There is no shutter control for shot 4. The `camera off` label shows when `booth.cameraLive` is false and shots exist.
- `ReceiptScreen`: shows the developed strip (revealed top to bottom with a CSS `clip-path` driven by `booth.printer.progress`, and `booth.printer.feed()` started by the DEVELOP effect), then the receipt image, and the buttons "Save strip" (downloads the PNG the user starts) and "Back to the sweet side" (sends `exit`).
- UI components hold wiring and presentation only. They read `state.phase` to pick a screen and never decide story logic.

### Decay styling (`src/ui/decay.css` and `theme.css`)

`--decay` is set on `:root` by the Runtime. `theme.css` (the only file allowed literals and `color-mix`) defines derived tokens such as `--decay-pink: color-mix(in srgb, var(--pink-milk), var(--grey-soft) calc(var(--decay) * 100%))` and `--decay-bar: color-mix(in srgb, var(--pink-milk), var(--plum-black) calc(max(0, var(--decay) - 0.6) * 250%))`. `decay.css` uses only `var()` tokens and `calc()`:

- 0 to 0.3: window title bars and secondary fills use `--decay-pink`. Sparkle animation duration grows with `--decay`.
- 0.3 to 0.6: kaomoji come from the view. A scribble layer on captions uses `opacity: calc((var(--decay) - 0.3) * 3.3)`. Extra eye stickers render when `--decay >= 0.3` (a CSS class set by the view, which compares the value from the decay effect).
- 0.6 to 1.0: panel text uses `filter: blur(calc((var(--decay) - 0.6) * 12px))`. Windows drift with a transform that grows with `--decay`. Title bars use `--decay-bar`.
- The filters and drift apply to chrome elements only. They are never applied to `.preview-wrap`, the preview canvas or the captured pixels (requirement 12.6).
- `@media (prefers-reduced-motion: reduce)` removes the decay-driven ambient motion.

### Event catalog (`src/director/catalog.ts`, `scripts/gen-events.ts`, `docs/EVENTS.md`)

```ts
export function renderCatalog(events: readonly HorrorEvent[]): string
```

The output is, in order: a first line `<!-- Generated by scripts/gen-events.ts from src/director/registry.ts. Do not edit by hand. -->`, a blank line, a title, a blank line, then one Markdown table with the columns `id | phase | intensity | sudden | description` and one row per event in registry order. `phase` is the phase list joined by `, `. `sudden` is `yes` or `no`. `description` is `describe` with `|` escaped as `\|`. The string ends with one newline. The function is pure and holds no clock value, so two calls give identical output.

`scripts/gen-events.ts` imports `EVENTS` and `renderCatalog` (with `.ts` extensions, which Node 24 loads directly) and writes `docs/EVENTS.md`. `package.json` gets `"gen:events": "node scripts/gen-events.ts"`. It is run once by hand and committed.

`src/director/catalog.test.ts` reads `docs/EVENTS.md` and fails with the message "docs/EVENTS.md is stale: run `npm run gen:events`" when it differs from `renderCatalog(EVENTS)`.

## Data Models

```ts
// Effect examples (all JSON)
{ kind: 'decay', value: 0.6, delayMs: 0, source: 'core' }
{ kind: 'booth', op: 'setThumbnail', index: 2, image: { clean: true }, delayMs: 0, source: 'the-escape' }
{ kind: 'booth', op: 'setPrint', index: 0, image: { shade: 1 }, delayMs: 0, source: 'thumbnail-reveal' }
{ kind: 'audio', sound: 'silence', volume: 0, durationMs: 1000, delayMs: 200, source: 'peak-blackout', sudden: true }
{ kind: 'booth', op: 'capture', shot: 4, silent: true, delayMs: 1200, source: 'auto-fourth-shot' }
{ kind: 'compositor', op: 'receipt', lines: ['Booth No. 4', 'PARTICIPANTS: 2', 'PHOTOS TAKEN: 5', 'see you again'], delayMs: 0, source: 'core' }
```

Image handling: `setThumbnail` changes only what the tray shows, and `setPrint` changes only what the strip prints (booth-core). `the-escape` sets thumbnail 3 to `{clean:true}` and emits no `setPrint` for index 2, so print 3 keeps shade depth 3 from `thumbnail-reveal`. The shade depth is 1, 2, 3 for frames 1, 2, 3, and frame 4 has none.

Consent notice lines (constant in `timeline.ts`, as data):

```
horror themes
sudden sounds or images
no strobe
the camera may take a photo on its own
photos never leave the device
Esc exits at any time
```

View model (`otherView.ts`): `{ prompt, kaomoji, chip, countdownOverride | null, progress, blob: {step, of} | null, eyes: 'front' | 'blob', fade: 1 | 0.5 | 0, consentOpen, receiptButtons }`. It is UI state only and never read by the Director.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The prework above classified every acceptance criterion. Many are EXAMPLE, INTEGRATION or SMOKE (UI content, static import scans, specific constants, Runtime wiring to mocks) and are covered in the Testing Strategy, not here. The properties below are the PROPERTY-classified criteria, after removing redundancy: several criteria describe the same universal statement from different angles (for example 5.6 and 17.5, or 10.1/10.2 and 17.12) and are merged into one property with every requirement it validates listed together.

### Property 1: Reducer determinism

*For any* `DirectorState` and `Input`, calling `reduce(state, input)` twice returns deep-equal `{ state, effects }` pairs.

**Validates: Requirements 1.2**

### Property 2: Effects are plain data

*For any* input sequence, every effect the Director ever returns is JSON-safe: it round-trips through `JSON.parse(JSON.stringify(effect))` without loss, and contains no function or class instance.

**Validates: Requirements 1.6**

### Property 3: Signal arriving before a beat's target time advances early

*For any* delay less than the gap between `entryShots` being met and a signal-gated beat's `atMs`, sending that beat's signal after the delay enters the beat immediately, with the beat's own decay value, instead of waiting for `atMs`.

**Validates: Requirements 2.4**

### Property 4: Every beat entry carries its decay value

*For any* input sequence, each step that enters a new beat includes a decay effect whose value equals that beat's table value (or the session's current decay floor, whichever is higher).

**Validates: Requirements 2.6**

### Property 5: CONSENT holds until start or exit

*For any* sequence of inputs other than `start` and `exit` sent while the phase is CONSENT, the phase remains CONSENT.

**Validates: Requirements 3.2**

### Property 6: Chosen intensity is stored and then frozen

*For any* intensity chosen with `setIntensity` while in CONSENT, the stored intensity after `start` equals that choice; and for any further `setIntensity` sent after CONSENT, the stored intensity is unchanged.

**Validates: Requirements 3.4, 3.5**

### Property 7: Phase monotonicity

*For any* input sequence, the phase visited over time never moves to an earlier phase in the order IDLE, CONSENT, SWEET, UNEASE, BREACH, TAKEN, DEVELOP, RECEIPT, except through `exit`, and once past SWEET it never advances by more than one phase in a single step.

**Validates: Requirements 3.6, 17.2**

### Property 8: Invalid inputs are no-ops

*For any* `DirectorState` and `Input` that is not valid for that state's phase, `reduce` returns a state deep-equal to the input state and an empty effects list.

**Validates: Requirements 3.8**

### Property 9: Exit always returns to IDLE with its four effects

*For any* `DirectorState` (including IDLE) and any intensity, applying `exit` returns phase IDLE and, in that same step, emits a `stop-camera` effect, a decay effect of 0, an audio `stop` effect and a `navigate` ui effect to `sweet`.

**Validates: Requirements 4.1, 4.2, 4.6, 17.3**

### Property 10: No booth effect before start

*For any* input sequence confined to IDLE and CONSENT (no `start`), the Director never emits an effect of kind `booth` or `stop-camera`.

**Validates: Requirements 5.3**

### Property 11: Gentle suppresses every sudden effect

*For any* input sequence while intensity is Gentle, the Director emits no effect with `sudden: true`.

**Validates: Requirements 5.4, 17.4**

### Property 12: Gentle caps every audio volume

*For any* input sequence while intensity is Gentle, every audio effect's `volume` is at most `GENTLE_VOLUME_CAP`.

**Validates: Requirements 5.5**

### Property 13: At most one sudden effect per session, and only from peak-blackout in Full

*For any* input sequence and either intensity, the Director emits sudden effects from at most one event run per session, and that run is `peak-blackout`, which only runs in Full.

**Validates: Requirements 5.6, 17.5**

### Property 14: Closed effect vocabulary excludes burst and screamer kinds

*For any* effect the Director emits, its `audio.sound` is a member of `SOUND_NAMES` and its `ui.op` is a member of the known `UiOp` union; neither name matches `/burst|scream/i`.

**Validates: Requirements 5.8, 5.11**

### Property 15: Luminance effects are spaced and faded

*For any* input sequence, no two full-screen luminance effects (a `ui.fade` or the shot-4 capture) are scheduled less than `MIN_LUMINANCE_GAP_MS` apart, and every `ui.fade` has `ms >= FADE_MS`.

**Validates: Requirements 5.9, 17.10**

### Property 16: Gentle still completes the peak beat with peak-dim

*For any* input sequence that reaches TAKEN while intensity is Gentle, the Director has emitted `peak-dim` effects and no `peak-blackout` effects, and `auto-fourth-shot` has still fired.

**Validates: Requirements 5.10, 10.10, 17.7**

### Property 17: Full completes the peak beat with peak-blackout

*For any* input sequence that reaches TAKEN while intensity is Full, the Director has emitted `peak-blackout` effects (the 200 ms fade and the 1000 ms silence) and no `peak-dim` effects.

**Validates: Requirements 10.9, 17.8**

### Property 18: Timed fallback never short-circuits a signal-gated beat

*For any* session driven only by ticks (the Timed_Fallback never raises `smile` or `blink`), a signal-gated beat is entered exactly when `clockMs` reaches its `atMs`, never earlier.

**Validates: Requirements 6.3**

### Property 19: The chapter is fully playable on timers alone

*For any* session that sends `enter`, `start`, the three user shots at arbitrary valid times, and then only `tick` inputs with the Timed_Fallback, the Director reaches RECEIPT and has emitted exactly one capture effect along the way.

**Validates: Requirements 6.6**

### Property 20: Each Horror_Event's `run` is pure and JSON-safe

*For any* Horror_Event in the Registry and any valid `EventContext`, calling `run(ctx)` twice returns deep-equal, JSON-safe effect arrays.

**Validates: Requirements 8.8**

### Property 21: Registry events have unique, non-empty, single-line `describe`

*For all* events in the Registry, no two share an `id`, every `describe` is non-empty, and no `describe` contains a line break.

**Validates: Requirements 8.3, 8.5, 17.13**

### Property 22: Only peak-blackout is marked sudden

*For all* events in the Registry, `event.sudden` is true if and only if `event.id === 'peak-blackout'`.

**Validates: Requirements 8.6**

### Property 23: No abnormal element before shot 2

*For any* input sequence, while fewer than 2 shots have been recorded, the Director emits no `compositor` effect of op `setMirrorDelay`/`freezeMirror`, no `ui` effect of op `blob`/`eyes`, and no `setThumbnail`/`setPrint` effect carrying a shade image.

**Validates: Requirements 9.10**

### Property 24: Non-fiction copy is lowercase with no exclamation marks from UNEASE on

*For any* `ui.prompt` or `ui.chip` effect emitted from UNEASE onward that is not marked `fiction`, its text equals its own lowercase form and contains no `!`.

**Validates: Requirements 9.11**

### Property 25: The-escape clears the thumbnail but keeps the print shaded

*For any* input sequence that runs `the-escape`, thumbnail index 2 is set to the clean image, no `setPrint` effect for index 2 follows, and print 3 keeps the shade depth set by `thumbnail-reveal`.

**Validates: Requirements 10.1, 10.2, 17.12**

### Property 26: Blob steps are sequential, one knock per step

*For any* input sequence that progresses the blob during BREACH, the emitted step indices are exactly 1, 2, ..., `BLOB_STEPS` with no repeat or skip, and each step carries exactly one audio `knock` effect.

**Validates: Requirements 10.3**

### Property 27: Blob step interval is bounded by intensity

*For any* input sequence progressing the blob, the time between consecutive blob steps is at most `BLOB_STEP_MS[intensity]`, and a `blink` signal before that bound is reached still advances the step.

**Validates: Requirements 10.4**

### Property 28: Exactly one capture effect per session, from auto-fourth-shot only

*For any* input sequence that reaches RECEIPT, in either intensity, the Director has emitted exactly one effect of kind `booth` with op `capture`, and its `source` is `auto-fourth-shot`.

**Validates: Requirements 10.12, 11.9, 14.9, 17.6**

### Property 29: No event other than auto-fourth-shot ever captures

*For any* Horror_Event other than `auto-fourth-shot` and any valid `EventContext`, `run(ctx)` contains no effect of kind `booth` with op `capture`.

**Validates: Requirements 10.12**

### Property 30: Shot 4 gets the right shutter volume and immediate camera stop

*For any* session that reaches the fourth shot, the Director emits exactly one audio `shutter` effect with `volume === SHUTTER_VOLUME[intensity]`, and the same step emits a `stop-camera` effect with reason `shot-4`.

**Validates: Requirements 10.13, 10.14**

### Property 31: Decay is non-decreasing within a session

*For any* input sequence, the sequence of decay values the Director emits is non-decreasing from `enter` until `exit` or re-`enter` resets it to 0.

**Validates: Requirements 12.2, 17.11**

### Property 32: Decay stays at 1.0 through DEVELOP and RECEIPT

*For any* input sequence that reaches DEVELOP, every decay effect emitted from that point on has value exactly 1.0.

**Validates: Requirements 11.8**

### Property 33: No sound after RECEIPT other than stop

*For any* input sequence that reaches RECEIPT, every further input produces no audio effect other than `stop`.

**Validates: Requirements 11.7**

### Property 34: Shade size increases monotonically with depth and is deterministic

*For any* source image, `Compositor_Stub.shade(source, depth)` is deterministic for a fixed `(source, depth)` pair, and the shaded region's size strictly increases from depth 1 to depth 2 to depth 3.

**Validates: Requirements 13.5, 15.5**

### Property 35: `runSequence({ upTo })` stops at exactly `upTo` shots

*For any* `upTo` from 1 to 4, `runSequence({ upTo })` on the test harness ends with `state.shots.length === upTo`, and the camera is not released when `upTo < 4`.

**Validates: Requirements 14.4**

### Property 36: The camera stays live from shot 3 to shot 4, then releases

*For any* session that runs `runSequence({ upTo: 3 })` followed by one more `capture()`, no camera track is stopped between the start of that run and the resolution of the later `capture()`, and every track is stopped immediately after it resolves.

**Validates: Requirements 14.5, 14.6**

### Property 37: `cameraLive` is false only once every track is stopped

*For any* number of mock tracks from 1 to 4, `stopCamera()` leaves `cameraLive` false only after every track's `stop()` has been called.

**Validates: Requirements 15.3**

### Property 38: Sweet mode emits no horror effect

*For any* input sequence that never includes `enter`, the mode stays `sweet` and every effect list is empty or limited to the exit-cleanup effects; no effect carries a `source` matching a Registry event id.

**Validates: Requirements 17.9**

### Property 39: Catalog generation is idempotent

*For any* array of `HorrorEvent`-shaped records, calling `renderCatalog` on it twice produces identical strings.

**Validates: Requirements 16.7**

## Error Handling

- **Invalid Director input**: handled by the reducer itself (Property 8): the state and effects are unchanged, nothing throws.
- **`reduce` receiving a malformed index** (e.g. `shot` with an index that is not `state.shots`): treated as invalid for the current state and ignored, same as Property 8. The Director never throws.
- **Runtime effect execution failure** (a `perform` call throws or its promise rejects, for example a camera error during the auto capture, or a Compositor call throwing): caught per effect, logged with `deps.log` (default `console.error`), and the remaining effects in the batch still run (requirement 7.7). The Director's own state is unaffected, since effects are side-effect descriptions, not state.
- **`booth.capture()` rejecting for shot 4** (e.g. the camera track ended between shot 3 and shot 4): the Runtime logs the error. The phase stays TAKEN; no further shot-4 attempt is made automatically, since `auto-fourth-shot` only fires once per `reduce` call. A manual `exit` remains available at all times (Property 9) and returns to the Sweet Side cleanly.
- **Camera `ended` event during the Other Side**: the existing Booth `onEnded` handler (booth-core) sets a camera error phase; the UI's `OtherBooth` shows the existing `CameraErrorScreen` and offers Back, which dispatches `exit`.
- **Compositor operation rejecting** (`shade`, `develop`, `receipt`): caught the same way as any other effect; `develop` falls back to leaving the strip view empty rather than crashing the Receipt screen, and a retry is not attempted automatically in this spec.
- **Audio unavailable** (`AudioContext` throws, as `synth.ts` already handles): `play`, `stopAll` and `shutter(volume)` reuse the existing `safe()` try/catch wrapper, so the chapter is fully playable muted or with no Web Audio support.
- **Unknown `SoundName` or `ui.op`** reaching the Runtime: guarded by Property 14's closed vocabulary at the type level; a defensive `default` branch in `perform` logs and no-ops rather than throwing, so a future typo cannot crash the Runtime.
- **`EVENTS.md` staleness**: the generator test fails loudly with a message naming `npm run gen:events`, rather than silently passing or auto-fixing the file during a test run.

## Testing Strategy

**Tooling**: Vitest (`npx vitest run`, already configured in `vite.config.ts`) and fast-check (already a dependency). No new test runner is introduced.

**Testing rules (requirement 18)**:
- All tests run with `npx vitest run`. No script or doc in this spec adds or recommends a watch-mode command.
- No test starts the Vite dev server (`npm run dev`) or drives a real browser; `jsdom` (already configured) is the only DOM.
- The camera, canvas and `AudioContext` are mocked in every test that touches them:
  - Camera: `getUserMedia` is replaced by a fake returning mock `MediaStreamTrack`s, reusing and extending the existing `src/ui/testkit.ts` `makeTestBooth` helper for Director-level tests, and a lighter fake for pure Booth-API tests.
  - Canvas: `src/test-setup.ts` already nulls `HTMLCanvasElement.prototype.getContext`; Compositor and strip tests that need pixel assertions provide their own mock 2D context object (same pattern `filters.test.ts` and `frames.test.ts` already use), never a real `<canvas>` render.
  - `AudioContext`: `createSynth(factory)` takes an injected factory; tests pass a fake context exposing the handful of Web Audio nodes used (`createBufferSource`, `createBiquadFilter`, `createGain`, `createOscillator`), as `synth.test.ts` already does.
- `src/director/testkit.ts` adds a virtual-clock simulator: `runDirector(inputs: Input[]): { state, effects }[]` that folds `reduce` over a list with no real timer, and fast-check arbitraries: `arbIntensity`, `arbValidInputSequence(maxLen)` (biased toward reachable sequences: `enter`, optional `setIntensity`, `start`, interleaved `tick`/`shot`/`signal`/`flash`/`exit`), and `arbEventContext(event)`.
- The existing boundary test (`src/boundary.test.ts`) is extended to also fail if `src/director/machine.ts`, `timeline.ts`, `registry.ts` or `events/*.event.ts` import `react`, `src/ui`, `src/audio` or `src/booth`, or reference `setTimeout`, `setInterval`, `document`, `window` or `AudioContext` as bare identifiers; and if `src/signals/**` imports `@mediapipe`.
- A new scan test (`src/privacy.test.ts`) fails if `src/director`, `src/compositor` or `src/signals` contain `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `alert(`, `confirm(`, or the string `design-references`, or import a `.png`/`.jpg`/`.mp3`/`.wav` file.
- `npm test` (already `vitest run`) must pass for the new director/compositor/signals/catalog tests and the existing booth-core tests unchanged (requirement 18.6); the Booth API additions are additive, so no existing assertion is edited.

**Dual approach**:
- **Property tests** (fast-check, minimum 100 runs each, one test per design property above) check the universal rules: determinism, phase monotonicity, exit behavior, intensity gating, sudden-effect budget, luminance spacing, decay monotonicity, the-escape's thumbnail/print split, the single capture effect and its source, blob stepping, Registry invariants, catalog idempotence, and the Booth additions (`upTo`, camera liveness window, `cameraLive`).
- **Unit/example tests** cover the EXAMPLE and INTEGRATION items from the prework: specific beat content (consent card text, SWEET prompt and kaomoji, the 0:38/0:44/1:06 event outputs, the receipt lines, the develop frame spec), Runtime wiring (one example per effect kind dispatched through mocks), Esc/exit-button wiring, Landing's enabled focusable control, `stopAll`/no-ops for mirror delay and freeze, `develop` calling the injected `buildStrip`, and the fixed `EVENTS.md` content and header line.
- **Integration tests** (1-3 examples, not property-based) cover Runtime effect dispatch to each real-shaped mock module, Compositor no-op calls, and the deliberately-slow-Compositor non-blocking check (requirement 13.10).
- **Smoke tests** (single execution) cover the static/process checks: Registry has exactly 14 events, the boundary scans above, the style-lint-style scans for binary assets and network calls, and that `--decay`/palette tokens are the only literals (reusing the existing style-lint pattern for any new CSS).

**Property test tagging**: each property test includes a comment `// Feature: horror-director, Property N: <title>` referencing the numbered property above, and is configured with `fc.assert(fc.property(...), { numRuns: 100 })` or higher.

**EVENTS.md generator test**: `src/director/catalog.test.ts` reads `docs/EVENTS.md` from disk, calls `renderCatalog(EVENTS)`, and asserts the two strings are equal, failing with a message that names `npm run gen:events` (requirement 16.6). The idempotence property (Property 39) is a separate fast-check test against synthetic event arrays, independent of the committed Registry.

**Manual testing (by the user, not part of the automated suite)**: the full chapter end to end in Chrome and Safari with a real camera, both intensities, Esc at several points, prefers-reduced-motion on and off, and that the Sweet Side still behaves exactly as before.

## Out of Scope

Decay-driven procedural camera filters beyond the 50%/fade (future Compositor spec). A real face-tracking `Signals` implementation. The strip's visual top-to-bottom reveal animation implementation detail (left to the UI as CSS, only its data dependency on `printer.progress` is specified here). Chapters beyond Chapter 01. Any change to `chapter-01-beats.md` itself.
