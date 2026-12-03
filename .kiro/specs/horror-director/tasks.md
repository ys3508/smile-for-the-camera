# Implementation Plan: horror-director

## Overview

Implementation is bottom-up and fully sequential: Booth API additions, audio, signals and the compositor stub first, then the Director (types, timeline, machine, events, registry), the Runtime, the UI wiring and landing entry, exit handling, the event catalog generator, boundary scans, and a final checkpoint. All code is TypeScript, matching the design.

Rules that apply to every task in this plan:

- Every task ends with a verification step: run `npx vitest run` (single run), then `npm run build`. Fix every failure before moving on. Both must pass.
- Never use watch mode, never start the dev server, never drive a browser. Camera, canvas and AudioContext are mocked in tests.
- No test sub-task is optional. Property tests are required and each property has its own sub-task, at least 100 runs (`numRuns: 100` or more), tagged with `// Feature: horror-director, Property N: <title>`.
- Four-capture reading (requirement 17.6, design assumption 6): a full session has four captures in total, made of three user `shot` inputs (from `runSequence({ upTo: 3 })`) plus exactly one director capture effect. That capture effect comes from `auto-fourth-shot`, in both Gentle and Full.
- Do not change existing booth-core test expectations. `src/booth` never imports `src/director`.
- Files under `src/director/machine.ts`, `timeline.ts`, `registry.ts`, `events/*` import nothing from `src/ui`, `src/audio` or `src/booth` at runtime and use no timer, DOM or audio global.

## Tasks

- [x] 1. Booth API additions (additive only)
  - [x] 1.1 Add `RunOptions`, `CaptureOptions`, `stopCamera()` and `cameraLive` to `src/booth`
    - `runSequence(opts?: { upTo?, beforeShutter? })`: validate `upTo` as an integer 1..4 (throw `RangeError` otherwise), replace the `SHOT_COUNT` loop bound and the post-shot pause condition with `upTo`, await `beforeShutter(index)` between the last count and `capture()` while respecting the abort signal
    - `capture(opts?: { silent? })`: `silent` skips only `synth.shutter()`; flash, release and `onShot` are unchanged
    - `stopCamera()` calls the existing `releaseCamera()` and is idempotent; `cameraLive` is true from a successful start until tracks are stopped
    - Camera release in `capture()` still happens only when shots reach 4
    - Add unit tests next to the existing booth tests for each new option and for no-option calls behaving as before
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 14.1, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 15.3_

  - [x] 1.2 Write property test for `runSequence({ upTo })`
    - **Property 35: `runSequence({ upTo })` stops at exactly `upTo` shots**
    - For any `upTo` 1..4, shots length equals `upTo` and the camera is not released when `upTo < 4`
    - Verify: run `npx vitest run`, then `npm run build`
    - **Validates: Requirements 14.4**

  - [x] 1.3 Write property test for camera liveness from shot 3 to shot 4
    - **Property 36: The camera stays live from shot 3 to shot 4, then releases**
    - `runSequence({ upTo: 3 })` then `capture({ silent: true })`: no track stopped before the final capture resolves, all tracks stopped right after
    - Verify: run `npx vitest run`, then `npm run build`
    - **Validates: Requirements 14.5, 14.6**

  - [x] 1.4 Write property test for `cameraLive`
    - **Property 37: `cameraLive` is false only once every track is stopped**
    - For 1 to 4 mock tracks, `stopCamera()` leaves `cameraLive` false only after every track's `stop()` was called
    - Verify: run `npx vitest run`, then `npm run build`
    - **Validates: Requirements 15.3**

- [x] 2. Audio additions
  - [x] 2.1 Add `src/audio/sounds.ts` and `play`, `stopAll`, `shutter(volume?)` to the synth
    - `SOUND_NAMES` const and `SoundName` type exactly as in the design (no burst or screamer names)
    - Synthesize `jingle`, `jingle-flat`, `jingle-detuned`, `room-tone`, `drone`, `tick`, `knock`, `printer-hum`, `dim-hum`, `silence` (master gain duck for `durationMs`) and `stop` using oscillators and filters only; reuse the mute flag and `safe()` wrapper
    - `shutter(volume?)` keeps today's behavior when called without an argument
    - Add unit tests with the injected fake AudioContext factory, including `stopAll` clearing loops and the duck
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 5.8, 7.3, 15.4_

- [x] 3. Signals
  - [x] 3.1 Create `src/signals` with `Signals`, `SignalSample` and `createTimedSignals()`
    - `types.ts`, `timed.ts`, `index.ts`; the timed fallback has `smile` 0, `blink` false, `facePresent` false, never notifies, and `start`/`stop`/`subscribe` work with a disposer
    - Import no face-model package
    - Add unit tests: never notifies, subscribe disposer works
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 6.1, 6.2, 6.3, 6.5, 6.7_

- [x] 4. Compositor interface and stub in `src/compositor`
  - [x] 4.1 Implement `types.ts`, `shade.ts`, `develop.ts`, `receipt.ts`, `stub.ts`, `index.ts`
    - `Compositor` interface and `createStubCompositor(deps)` as in the design
    - `shade`: cover-fit source, dark blurred circle in `--plum-black` (blur by small draw and scale up, no `ctx.filter`), position-hashed grain, no facial features, size and position depend on depth only
    - `setMirrorDelay`, `freezeMirror`, `unfreezeMirror` are no-ops that resolve; `develop` calls the injected `buildStrip()` and returns its blob; `receipt` draws a 360 x 420 canvas with the given lines
    - Use mock 2D contexts; the compositor may import the public `src/booth` API and never `src/director`
    - Add unit tests for no-ops, `develop` calling `buildStrip`, and receipt lines
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 15.4, 15.5_

  - [x] 4.2 Write property test for shade depth
    - **Property 34: Shade size increases monotonically with depth and is deterministic**
    - Same `(source, depth)` gives identical output; shaded region size strictly grows from depth 1 to 2 to 3
    - Verify: run `npx vitest run`, then `npm run build`
    - **Validates: Requirements 13.5, 15.5**

- [x] 5. Checkpoint - Booth, audio, signals, compositor
  - Ensure all tests pass, ask the user if questions arise.
  - Verify: run `npx vitest run`, then `npm run build`

- [x] 6. Director types and timeline
  - [x] 6.1 Create `src/director/types.ts`
    - `Phase`, `Intensity`, `Mode`, `Input`, `SoundName` (re-declared as type mirroring `src/audio/sounds.ts`, no runtime import), `ShadeRef`, `UiOp`, `CompositorOp`, `FrameSpec`, `BoothOp`, `Effect`, `Beat`, `EventContext`, `HorrorEvent`, `DirectorState`
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 1.4, 1.5, 1.6, 7.1, 7.2, 7.3, 7.4, 7.5_

  - [x] 6.2 Create `src/director/timeline.ts` as plain data
    - `BEATS` with the 12 beats, times, phases, decay values, advance conditions, `entryShots`, `needsBlobArrival` and event ids from the design table
    - Constants: `GENTLE_VOLUME_CAP`, `BLOB_STEPS`, `BLOB_STEP_MS`, `FADE_MS`, `SILENCE_MS`, `MIN_LUMINANCE_GAP_MS`, `FLICKER_MS`, `SHOT3_ZERO_OFFSET_MS`, `HOLD_ZERO_EXTRA_MS`, `SHUTTER_VOLUME`, and the six consent notice lines
    - No functions in the file
    - Add unit tests: exact times, phases and decay values from requirement 2.2, no function values anywhere in the exports, event ids listed in beats exist in the final 14-id set
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 2.1, 2.2, 2.3, 5.5, 5.9_

- [x] 7. Director machine (core, with an empty registry placeholder)
  - [x] 7.1 Create `src/director/registry.ts` placeholder and `src/director/testkit.ts`
    - `registry.ts` exports `EVENTS: readonly HorrorEvent[] = []` and `byId`; events fill it in later tasks
    - `testkit.ts`: `runDirector(inputs)` folding `reduce` over a list with no timers; arbitraries `arbIntensity`, `arbValidInputSequence(maxLen)`, `arbEventContext(event)`, and a helper that drives a full session through to RECEIPT with three user shots
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 1.1, 17.1_

  - [x] 7.2 Implement `src/director/machine.ts` core reducer
    - `initialState`, `reduce(state, input)` with rules for `exit`, `enter`, `setIntensity`, `start`, `tick`, `shot`, `flash`, `signal`, and invalid inputs returning the same state object and empty effects
    - Beat advance loop (one beat at a time, in order, `clockMs = max(clockMs, atMs)` on early entry, gates for `entryShots` and blob arrival), decay effect on every beat entry, core effects per beat (0:08 prompt and kaomoji, shot 2 chip, flat note and decay 0.05, 0:30 stop music and room tone, 1:19 develop, 1:31 receipt and buttons and audio stop)
    - Shot 4 core effects: `shutter` audio at `SHUTTER_VOLUME[intensity]` and `stop-camera` reason `shot-4` in the same step
    - `finalize`: Gentle drops sudden effects and clamps audio volume, decay floor, luminance spacing and fade minimum, `suddenRuns` budget
    - No timers, DOM or audio imports; exit emits `stop-camera`, decay 0, audio `stop` and `navigate` to `sweet` in one step, including from IDLE
    - Add unit tests for the CONSENT hold, start jumping to 0:08, exit from every phase, receipt lines, develop frame spec
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 4.1, 4.2, 4.6, 5.3, 5.4, 5.5, 5.9, 9.1, 9.2, 9.5, 10.13, 10.14, 11.1, 11.3, 11.4, 11.5, 11.7, 11.8, 12.2_

  - [x] 7.3 Write property test for reducer determinism
    - **Property 1: Reducer determinism**
    - **Validates: Requirements 1.2**

  - [x] 7.4 Write property test for plain-data effects
    - **Property 2: Effects are plain data**
    - **Validates: Requirements 1.6**

  - [x] 7.5 Write property test for the CONSENT hold
    - **Property 5: CONSENT holds until start or exit**
    - **Validates: Requirements 3.2**

  - [x] 7.6 Write property test for intensity storage
    - **Property 6: Chosen intensity is stored and then frozen**
    - **Validates: Requirements 3.4, 3.5**

  - [x] 7.7 Write property test for phase monotonicity
    - **Property 7: Phase monotonicity**
    - **Validates: Requirements 3.6, 17.2**

  - [x] 7.8 Write property test for invalid inputs
    - **Property 8: Invalid inputs are no-ops**
    - **Validates: Requirements 3.8**

  - [x] 7.9 Write property test for exit
    - **Property 9: Exit always returns to IDLE with its four effects**
    - Over every phase, both intensities, including IDLE
    - **Validates: Requirements 4.1, 4.2, 4.6, 17.3**

  - [x] 7.10 Write property test for no booth effect before start
    - **Property 10: No booth effect before start**
    - **Validates: Requirements 5.3**

  - [x] 7.11 Write property test for sweet mode
    - **Property 38: Sweet mode emits no horror effect**
    - **Validates: Requirements 17.9**

- [x] 8. Checkpoint - Director core
  - Ensure all tests pass, ask the user if questions arise.
  - Verify: run `npx vitest run`, then `npm run build`

- [x] 9. Horror events
  - [x] 9.1 Implement the UNEASE events in `src/director/events/`
    - `countdown-holds-zero`, `faces-two-flicker`, `mirror-delay`, `kaomoji-mood`, `thumbnail-reveal`, `prompt-dont-move`, each `<id>.event.ts` exporting `event: HorrorEvent` with pure `run`, one-line `describe`, correct `phase` (kaomoji-mood is `['UNEASE','BREACH']`), `intensity: 'both'`, `sudden: false`
    - Add each to `EVENTS` in `registry.ts`
    - Add unit tests for outputs: countdown `[3,2,1,0]` with hold, chip 400 ms flicker, mirror delay ramp 0 to 350 plus drone, kaomoji `(o_o)` and `( . . )`, setThumbnail and setPrint shade depths 1, 2, 3 with ticks, prompt "don't move."
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 8.2, 8.3, 8.4, 8.8, 9.3, 9.4, 9.6, 9.7, 9.8, 9.9, 11.9_

  - [x] 9.2 Implement the BREACH events and blob stepping
    - `the-escape` (enter and `step` triggers, `setThumbnail` index 2 clean, no `setPrint` for index 2, blob step plus `knock`), `stickers-watch`, `all-done-lie` (text "All done! Printing your strip...", progress, detuned jingle, `fiction: true`), `mirror-freeze` (freeze at 1:06, unfreeze at 1:13)
    - Wire blob stepping into `machine.ts`: step on tick at `BLOB_STEP_MS[intensity]` or on `blink`, arrival at `BLOB_STEPS` opens the 1:13 gate
    - Add each to `EVENTS`
    - Add unit tests for outputs and blob stepping
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 8.2, 8.3, 8.4, 8.8, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 11.9_

  - [x] 9.3 Implement the TAKEN events
    - `peak-blackout` (full, sudden, fade 200 ms then 1000 ms silence, both effects `sudden: true`), `peak-dim` (gentle, dim to 0.5 over 200 ms, low volume `dim-hum`, no silence), `countdown-minus-one` (-1, 300 ms before the capture), `auto-fourth-shot` (booth `capture` shot 4 `silent: true`, at 1200 ms in Full and 1000 ms in Gentle, not sudden)
    - Add each to `EVENTS`
    - Make the machine run only events allowed at the current intensity and phase, and chain luminance shifting through `finalize`
    - Add unit tests for both intensities
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 5.6, 5.7, 5.8, 5.10, 8.2, 8.3, 8.4, 8.6, 8.7, 8.8, 10.9, 10.10, 10.11, 10.12_

- [x] 10. Registry finalisation and registry properties
  - [x] 10.1 Finalise `src/director/registry.ts`
    - Import all 14 events explicitly, in the design table order; export `EVENTS` and `byId`
    - Add unit tests: exactly 14 events, expected id list, only `peak-blackout` sudden, `peak-dim` gentle, `auto-fourth-shot` both
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 8.1, 8.5, 8.6_

  - [x] 10.2 Write property test for unique ids and describe
    - **Property 21: Registry events have unique, non-empty, single-line `describe`**
    - **Validates: Requirements 8.3, 8.5, 17.13**

  - [x] 10.3 Write property test for the sudden flag
    - **Property 22: Only peak-blackout is marked sudden**
    - **Validates: Requirements 8.6**

  - [x] 10.4 Write property test for pure events
    - **Property 20: Each Horror_Event's `run` is pure and JSON-safe**
    - **Validates: Requirements 8.8**

  - [x] 10.5 Write property test for capture sources
    - **Property 29: No event other than auto-fourth-shot ever captures**
    - **Validates: Requirements 10.12**

- [x] 11. Checkpoint - Events and registry
  - Ensure all tests pass, ask the user if questions arise.
  - Verify: run `npx vitest run`, then `npm run build`

- [x] 12. Director story and safety properties
  - [x] 12.1 Write property test for early signal advance
    - **Property 3: Signal arriving before a beat's target time advances early**
    - **Validates: Requirements 2.4**

  - [x] 12.2 Write property test for beat decay
    - **Property 4: Every beat entry carries its decay value**
    - **Validates: Requirements 2.6**

  - [x] 12.3 Write property test for Gentle sudden suppression
    - **Property 11: Gentle suppresses every sudden effect**
    - **Validates: Requirements 5.4, 17.4**

  - [x] 12.4 Write property test for the Gentle volume cap
    - **Property 12: Gentle caps every audio volume**
    - **Validates: Requirements 5.5**

  - [x] 12.5 Write property test for the sudden budget
    - **Property 13: At most one sudden effect per session, and only from peak-blackout in Full**
    - **Validates: Requirements 5.6, 17.5**

  - [x] 12.6 Write property test for the closed effect vocabulary
    - **Property 14: Closed effect vocabulary excludes burst and screamer kinds**
    - **Validates: Requirements 5.8, 5.11**

  - [x] 12.7 Write property test for luminance spacing
    - **Property 15: Luminance effects are spaced and faded**
    - **Validates: Requirements 5.9, 17.10**

  - [x] 12.8 Write property test for Gentle at the peak
    - **Property 16: Gentle still completes the peak beat with peak-dim**
    - Assert `peak-dim` effects, no `peak-blackout` effects, and the auto-fourth-shot capture still emitted
    - **Validates: Requirements 5.10, 10.10, 17.7**

  - [x] 12.9 Write property test for Full at the peak
    - **Property 17: Full completes the peak beat with peak-blackout**
    - **Validates: Requirements 10.9, 17.8**

  - [x] 12.10 Write property test for the timed fallback
    - **Property 18: Timed fallback never short-circuits a signal-gated beat**
    - **Validates: Requirements 6.3**

  - [x] 12.11 Write property test for timer-only playability
    - **Property 19: The chapter is fully playable on timers alone**
    - Reaches RECEIPT in both intensities with three user `shot` inputs plus exactly one director capture effect (four captures in total)
    - **Validates: Requirements 6.6**

  - [x] 12.12 Write property test for no abnormal element early
    - **Property 23: No abnormal element before shot 2**
    - **Validates: Requirements 9.10**

  - [x] 12.13 Write property test for lowercase copy
    - **Property 24: Non-fiction copy is lowercase with no exclamation marks from UNEASE on**
    - **Validates: Requirements 9.11**

  - [x] 12.14 Write property test for the-escape
    - **Property 25: The-escape clears the thumbnail but keeps the print shaded**
    - **Validates: Requirements 10.1, 10.2, 17.12**

  - [x] 12.15 Write property test for blob steps
    - **Property 26: Blob steps are sequential, one knock per step**
    - **Validates: Requirements 10.3**

  - [x] 12.16 Write property test for blob step interval
    - **Property 27: Blob step interval is bounded by intensity**
    - **Validates: Requirements 10.4**

  - [x] 12.17 Write property test for the four-capture rule
    - **Property 28: Exactly one capture effect per session, from auto-fourth-shot only**
    - For any sequence reaching RECEIPT, in Gentle and in Full: the session contains three `shot` inputs (indices 0, 1, 2) plus exactly one director `booth` `capture` effect, so four captures in total, and that effect's `source` is `auto-fourth-shot`
    - **Validates: Requirements 10.12, 11.9, 14.9, 17.6**

  - [x] 12.18 Write property test for shot 4 shutter and camera stop
    - **Property 30: Shot 4 gets the right shutter volume and immediate camera stop**
    - **Validates: Requirements 10.13, 10.14**

  - [x] 12.19 Write property test for decay monotonicity
    - **Property 31: Decay is non-decreasing within a session**
    - **Validates: Requirements 12.2, 17.11**

  - [x] 12.20 Write property test for decay at DEVELOP and RECEIPT
    - **Property 32: Decay stays at 1.0 through DEVELOP and RECEIPT**
    - **Validates: Requirements 11.8**

  - [x] 12.21 Write property test for silence after RECEIPT
    - **Property 33: No sound after RECEIPT other than stop**
    - **Validates: Requirements 11.7**

- [x] 13. Checkpoint - All Director properties
  - Ensure all tests pass, ask the user if questions arise.
  - Verify: run `npx vitest run`, then `npm run build`

- [x] 14. Runtime
  - [x] 14.1 Implement `src/director/runtime.ts` and `src/director/index.ts`
    - `createRuntime(deps)` with injected `booth`, `synth`, `compositor`, `signals`, `root`, `scheduler`, `onView`, `log`
    - `dispatch` runs `reduce`, schedules each effect at `delayMs` and keeps handles; ticker dispatches `tick` only outside IDLE and CONSENT
    - `attach(booth)` wires `onShot`, `onFlash` and signals; returns a disposer
    - `perform` per kind: ui to `onView`, decay to `--decay` on the root, audio to `play`/`stopAll`/`shutter(volume)`, booth `capture` to `capture({ silent: true })`, `setThumbnail`/`setPrint` resolving `{clean}` and `{shade}` asynchronously, compositor ops, `stop-camera` reasons `shot-4` and `exit`
    - Each effect wrapped in try/catch with awaited async work; failures are logged and the next effect still runs; compositor work is never awaited by later effects
    - `beforeShutter(index)` helper that waits `HOLD_ZERO_EXTRA_MS` for index 2
    - On return to IDLE after exit: cancel handles and ticker, `stopAll`, set `--decay` 0, reset mirror delay and unfreeze
    - No network APIs
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 4.4, 6.5, 7.6, 7.7, 12.1, 12.3, 13.9, 13.10, 14.2, 14.3, 14.4, 15.1_

  - [x] 14.2 Write Runtime unit and integration tests
    - Fake scheduler and mock booth, synth, compositor, root: one example per effect kind, thrown effect logged and next effect still runs, `--decay` set and reset to 0, exit cleanup cancels scheduled work, slow compositor does not block later effects, `onShot` and `onFlash` become `shot` and `flash` inputs
    - A full virtual-clock session in both intensities ends with the booth mock receiving exactly one `capture` call after three user shots
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 4.4, 7.6, 7.7, 12.1, 12.3, 13.10, 14.2, 14.3, 14.9_

- [x] 15. Checkpoint - Runtime
  - Ensure all tests pass, ask the user if questions arise.
  - Verify: run `npx vitest run`, then `npm run build`

- [x] 16. UI wiring and landing entry
  - [x] 16.1 Add `src/ui/otherView.ts` and `src/ui/useDirector.ts`
    - `otherView.ts`: pure `(view, uiEffect) -> view` reducer with the fields from the design
    - `useDirector(makeBooth)`: creates the Runtime and view store once with the timed signals and the stub compositor, builds the booth only after the phase is SWEET or later, calls `runtime.attach(booth)`, returns `{ view, state, dispatch }`
    - Add unit tests for the view reducer and for the camera not starting before `start` (mocked camera)
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 5.3, 14.2, 14.12_

  - [x] 16.2 Add `ConsentCard`, `OtherBooth`, `BlobOverlay`, `ReceiptScreen` and `OtherSide`
    - `ConsentCard`: scrapbook window with the six notice lines, Gentle/Full toggle (Gentle preselected, sends `setIntensity`), "Start" button (sends `start`)
    - `OtherBooth`: Sweet Side layout with prompt, kaomoji, chip and countdown override from the view; shutter button calls `booth.runSequence({ upTo: 3, beforeShutter })`; no control fires shot 4; fade opacity transition of at least 200 ms on the preview wrapper; "camera off" only when `booth.cameraLive` is false and shots exist; camera error screen with Back
    - `ReceiptScreen`: developed strip revealed top to bottom with `clip-path` from `booth.printer.progress`, receipt image, "Save strip" (user-started PNG download) and "Back to the sweet side" (sends `exit`)
    - `OtherSide` picks the screen from `state.phase`; no `alert()` or `confirm()`; no story logic in UI
    - Add component tests with mocks for consent content, toggle default, receipt buttons, no shot-4 control
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 5.1, 5.2, 5.11, 9.1, 11.5, 11.6, 14.2, 14.4, 14.12, 15.2, 15.3_

  - [x] 16.3 Add decay styling
    - `src/ui/decay.css` using only `var()` tokens and `calc()`, plus derived tokens in `theme.css`; bands 0-0.3, 0.3-0.6, 0.6-1.0 from `visual-style.md`; chrome only, never `.preview-wrap` or captured pixels; `prefers-reduced-motion` turns decay ambient motion off
    - Make sure the existing style-lint test passes for the new CSS
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 12.1, 12.4, 12.5, 12.6_

  - [x] 16.4 Wire the landing entry and the `other` screen in `App`
    - `Landing`: "The Other Side" becomes an enabled, keyboard-focusable `<button>` calling `onOther`; remove the locked state and the "the door is still locked" note
    - `App`: add screen `'other'`; `onOther` mounts `OtherSide` and dispatches `enter`; the Director's `navigate: sweet` effect calls `setScreen('sweet')`, mounting a fresh `SweetSide`
    - Add tests: entry is enabled and focusable, activating it shows the consent card, Sweet Side unchanged
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 14.10, 14.11, 14.12_

- [x] 17. Exit handling
  - [x] 17.1 Add the exit button and Esc handling in `OtherSide`
    - Visible "Exit" button and a `window` `keydown` listener for `Escape`, both dispatching `{ type: 'exit' }` in every phase including CONSENT and RECEIPT; remove the listener on unmount
    - After exit, show The Sweet Side; camera error Back also dispatches `exit`
    - Add tests: Esc and the button from each phase dispatch `exit`, camera tracks stopped, `--decay` reset to 0, audio stopped, Sweet Side shown, "camera off" shown only after every track stopped
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 15.3_

- [x] 18. Checkpoint - UI and exit
  - Ensure all tests pass, ask the user if questions arise.
  - Verify: run `npx vitest run`, then `npm run build`

- [x] 19. Event catalog generator and staleness test
  - [x] 19.1 Implement `src/director/catalog.ts`, `scripts/gen-events.ts` and the `gen:events` script
    - `renderCatalog(events)` pure: first line `<!-- Generated by scripts/gen-events.ts from src/director/registry.ts. Do not edit by hand. -->`, blank line, title, blank line, one table with columns `id | phase | intensity | sudden | description`, one row per event in registry order, phase list joined by `, `, `|` escaped, one trailing newline
    - `scripts/gen-events.ts` writes `docs/EVENTS.md`; add `"gen:events": "node scripts/gen-events.ts"` to `package.json`
    - Run `npm run gen:events` once to write and keep `docs/EVENTS.md`
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5_

  - [x] 19.2 Write the staleness test in `src/director/catalog.test.ts`
    - Read `docs/EVENTS.md`, compare with `renderCatalog(EVENTS)`, fail with "docs/EVENTS.md is stale: run `npm run gen:events`"
    - Also assert 14 rows, the header line, and the sudden/intensity values for `peak-blackout`, `peak-dim` and `auto-fourth-shot`
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 16.3, 16.5, 16.6_

  - [x] 19.3 Write property test for catalog idempotence
    - **Property 39: Catalog generation is idempotent**
    - Over synthetic arrays of HorrorEvent-shaped records
    - Verify: run `npx vitest run`, then `npm run build`
    - **Validates: Requirements 16.7**

- [x] 20. Boundary and privacy tests
  - [x] 20.1 Extend `src/boundary.test.ts` and add `src/privacy.test.ts`
    - Boundary: `src/booth` never imports `src/director`; `machine.ts`, `timeline.ts`, `registry.ts` and `events/*.event.ts` import no `react`, `src/ui`, `src/audio` or `src/booth` at runtime and use no bare `setTimeout`, `setInterval`, `document`, `window` or `AudioContext`; `src/signals/**` imports no `@mediapipe`
    - Privacy: `src/director`, `src/compositor` and `src/signals` contain no `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `alert(`, `confirm(`, `design-references`, and import no `.png`, `.jpg`, `.mp3` or `.wav`
    - Confirm no test or script uses watch mode and none starts a dev server or browser
    - Verify: run `npx vitest run`, then `npm run build`
    - _Requirements: 1.3, 5.11, 6.4, 6.7, 14.1, 15.1, 15.4, 15.6, 18.1, 18.2, 18.3, 18.4, 18.5_

- [x] 21. Final checkpoint - Full suite and build
  - Run `npx vitest run` and `npm run build`; confirm the new director tests and the existing booth-core tests all pass with no edits to their Sweet Side expectations.
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- No task is optional. Property tests are required and each property has its own sub-task.
- Each task builds on the previous one and ends with `npx vitest run` and `npm run build`. Never use watch mode, never start the dev server, never drive a browser.
- Four captures per session means three user `shot` inputs plus one director `capture` effect from `auto-fourth-shot`, in both intensities.
- Manual end-to-end play in a real browser is left to the user.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["2.1"] },
    { "id": 5, "tasks": ["3.1"] },
    { "id": 6, "tasks": ["4.1"] },
    { "id": 7, "tasks": ["4.2"] },
    { "id": 8, "tasks": ["5"] },
    { "id": 9, "tasks": ["6.1"] },
    { "id": 10, "tasks": ["6.2"] },
    { "id": 11, "tasks": ["7.1"] },
    { "id": 12, "tasks": ["7.2"] },
    { "id": 13, "tasks": ["7.3"] },
    { "id": 14, "tasks": ["7.4"] },
    { "id": 15, "tasks": ["7.5"] },
    { "id": 16, "tasks": ["7.6"] },
    { "id": 17, "tasks": ["7.7"] },
    { "id": 18, "tasks": ["7.8"] },
    { "id": 19, "tasks": ["7.9"] },
    { "id": 20, "tasks": ["7.10"] },
    { "id": 21, "tasks": ["7.11"] },
    { "id": 22, "tasks": ["8"] },
    { "id": 23, "tasks": ["9.1"] },
    { "id": 24, "tasks": ["9.2"] },
    { "id": 25, "tasks": ["9.3"] },
    { "id": 26, "tasks": ["10.1"] },
    { "id": 27, "tasks": ["10.2"] },
    { "id": 28, "tasks": ["10.3"] },
    { "id": 29, "tasks": ["10.4"] },
    { "id": 30, "tasks": ["10.5"] },
    { "id": 31, "tasks": ["11"] },
    { "id": 32, "tasks": ["12.1"] },
    { "id": 33, "tasks": ["12.2"] },
    { "id": 34, "tasks": ["12.3"] },
    { "id": 35, "tasks": ["12.4"] },
    { "id": 36, "tasks": ["12.5"] },
    { "id": 37, "tasks": ["12.6"] },
    { "id": 38, "tasks": ["12.7"] },
    { "id": 39, "tasks": ["12.8"] },
    { "id": 40, "tasks": ["12.9"] },
    { "id": 41, "tasks": ["12.10"] },
    { "id": 42, "tasks": ["12.11"] },
    { "id": 43, "tasks": ["12.12"] },
    { "id": 44, "tasks": ["12.13"] },
    { "id": 45, "tasks": ["12.14"] },
    { "id": 46, "tasks": ["12.15"] },
    { "id": 47, "tasks": ["12.16"] },
    { "id": 48, "tasks": ["12.17"] },
    { "id": 49, "tasks": ["12.18"] },
    { "id": 50, "tasks": ["12.19"] },
    { "id": 51, "tasks": ["12.20"] },
    { "id": 52, "tasks": ["12.21"] },
    { "id": 53, "tasks": ["13"] },
    { "id": 54, "tasks": ["14.1"] },
    { "id": 55, "tasks": ["14.2"] },
    { "id": 56, "tasks": ["15"] },
    { "id": 57, "tasks": ["16.1"] },
    { "id": 58, "tasks": ["16.2"] },
    { "id": 59, "tasks": ["16.3"] },
    { "id": 60, "tasks": ["16.4"] },
    { "id": 61, "tasks": ["17.1"] },
    { "id": 62, "tasks": ["18"] },
    { "id": 63, "tasks": ["19.1"] },
    { "id": 64, "tasks": ["19.2"] },
    { "id": 65, "tasks": ["19.3"] },
    { "id": 66, "tasks": ["20.1"] },
    { "id": 67, "tasks": ["21"] }
  ]
}
```
