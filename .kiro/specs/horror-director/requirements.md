# Requirements Document

## Introduction

horror-director implements The Other Side: Chapter 01 "The Fourth Frame", a ~90-second interactive horror short played inside the existing photo booth. The user poses for three photos, and the booth takes the fourth by itself. The chapter follows `.kiro/steering/chapter-01-beats.md` exactly, together with `horror-direction.md`, `safety-privacy.md` and `visual-style.md`.

The Director is a pure reducer `(state, input) -> { state, effects }` in `src/director/machine.ts`. A thin runtime (`runtime.ts`) feeds it clock ticks and signals and performs the effects it returns. Effects are plain data. Beat timings live in `timeline.ts`. Each horror event is one file in `src/director/events/`. A `Signals` interface in `src/signals` supplies smile, blink and face-present values; this spec ships only a timed fallback, so the chapter is fully playable on timers. A `Compositor` interface covers shade images, mirror delay and freeze, strip developing and the receipt. The interface and its stub live in `src/compositor`, as `structure.md` states; this spec ships the stub and a later spec replaces it.

The Director drives the booth-core Booth API (`capture`, `runSequence`, `onShot`, `onFlash`, `setThumbnail`, `setPrint`). `src/booth` never imports `src/director`, and The Sweet Side behaves exactly as before.

## Glossary

- **Director**: the pure reducer in `src/director/machine.ts` that holds the story state and returns effects.
- **Runtime**: the module `src/director/runtime.ts` that feeds clock ticks and signals to the Director and performs effects.
- **Timeline**: the beat timings from `chapter-01-beats.md`, held as data in `src/director/timeline.ts`.
- **Phase**: one of IDLE, CONSENT, SWEET, UNEASE, BREACH, TAKEN, DEVELOP, RECEIPT, in that order.
- **Mode**: `sweet` or `other`. Mode `sweet` means The Sweet Side is running and the Director is not started.
- **Input**: a user action (enter, start, exit, setIntensity), a booth event (shot, flash), a clock tick, or a signal.
- **Effect**: a plain-data object returned by the Director. Kinds: ui, decay, audio, booth, compositor, and stop-camera.
- **Horror_Event**: one module in `src/director/events/*.event.ts` exporting `{ id, phase, intensity, sudden, describe, run }`.
- **Registry**: `src/director/registry.ts`, which collects every Horror_Event.
- **Intensity**: `gentle` or `full`. Gentle is the default.
- **Sudden effect**: an effect produced by a Horror_Event whose `sudden` flag is true. Only the event peak-blackout is sudden.
- **Peak beat**: the moment at 1:13 before shot 4. In Full it is peak-blackout (fade to dark, one second of silence); in Gentle it is peak-dim (dim to 50%, no silence gap). Shot 4 itself is fired by auto-fourth-shot in both intensities and is never sudden.
- **Full-screen luminance effect**: any effect that changes the brightness of the whole screen or the whole preview, including fades to dark and shutter flashes.
- **Decay**: the CSS variable `--decay` on the document root, from 0 to 1.
- **Signals**: the interface `{ smile, blink, facePresent }` in `src/signals`.
- **Timed_Fallback**: the Signals implementation that produces signals from the clock only.
- **Compositor**: the interface that produces shade images at depth 1-3, mirror delay and freeze, strip developing and the receipt.
- **Compositor_Stub**: the shipped Compositor implementation: a plain dark blurred circle for the shade, a no-op mirror, the existing strip for developing, and a simple receipt.
- **Shade**: the darkened, desaturated, blurred, grainy second participant. It has no face or features.
- **Thumbnail image / Print image**: what a tray slot displays / what the strip prints, as defined in booth-core.
- **Booth**: the booth-core Booth API in `src/booth`.
- **UI_Layer**: the React components in `src/ui` that wire the Booth, the Runtime and the Director together.
- **Event_Catalog**: the file `docs/EVENTS.md`.

## Requirements

### Requirement 1: Director reducer

**User Story:** As a developer, I want the story logic in one pure reducer, so that I can test every path without timers, a DOM or audio.

#### Acceptance Criteria

1. THE Director SHALL expose a function `(state, input) -> { state, effects }` in `src/director/machine.ts`.
2. THE Director SHALL return the same state and the same effects for the same state and input pair.
3. THE Director SHALL contain no timers, no DOM access and no audio calls, and SHALL import nothing from `src/ui`, `src/audio` or `src/booth` at runtime.
4. THE Director SHALL hold the phases IDLE, CONSENT, SWEET, UNEASE, BREACH, TAKEN, DEVELOP and RECEIPT.
5. THE Director SHALL accept the inputs enter, start, exit, setIntensity, shot, flash, tick and signal.
6. THE Director SHALL return effects as plain serialisable data with no functions or class instances.
7. THE Director SHALL hold the elapsed time only from the `tick` inputs it receives.

### Requirement 2: Timeline data

**User Story:** As a developer, I want the beat timings as data, so that the chapter matches the beat sheet and I can change timing without touching logic.

#### Acceptance Criteria

1. THE Timeline SHALL hold, for each beat of `chapter-01-beats.md`, the target time, the phase, the `--decay` value and the advance condition.
2. THE Timeline SHALL hold these target times, phases and decay values: 0:00 CONSENT 0; 0:08 SWEET 0; 0:14 SWEET 0; 0:22 SWEET 0.05; 0:30 UNEASE 0.2; 0:38 UNEASE 0.35; 0:44 UNEASE 0.45; 0:54 BREACH 0.6; 1:06 BREACH 0.75; 1:13 TAKEN 0.9; 1:19 DEVELOP 1.0; 1:31 RECEIPT 1.0.
3. THE Timeline SHALL be plain data that contains no functions.
4. WHEN a signal named in the "Advance when" column arrives before the beat's target time, THE Director SHALL advance to the next beat at that point.
5. WHEN no signal arrives by the beat's target time, THE Director SHALL advance to the next beat at that target time.
6. THE Director SHALL emit a decay effect with the beat's `--decay` value on entering each beat.

### Requirement 3: Phase flow and user control

**User Story:** As a user, I want to enter The Other Side by consent and pace the first three photos, so that I control when the story begins.

#### Acceptance Criteria

1. WHEN the Director receives enter in IDLE, THE Director SHALL move to CONSENT and emit the consent card ui effect with Gentle preselected.
2. WHILE the phase is CONSENT, THE Director SHALL hold the phase until it receives start.
3. WHEN the Director receives start in CONSENT, THE Director SHALL move to SWEET.
4. WHEN the Director receives setIntensity in CONSENT, THE Director SHALL store the chosen intensity.
5. WHEN the Director receives setIntensity in a phase after CONSENT, THE Director SHALL keep the stored intensity unchanged.
6. THE Director SHALL move through phases in the order IDLE, CONSENT, SWEET, UNEASE, BREACH, TAKEN, DEVELOP, RECEIPT without skipping a phase after SWEET.
7. WHEN the Director receives shot for index 0, 1 or 2, THE Director SHALL record the shot, and the story clock SHALL keep running on tick inputs.
8. IF the Director receives an input that is not valid in the current phase, THEN THE Director SHALL return the state unchanged and an empty effects list.

### Requirement 4: Exit from any phase

**User Story:** As a user, I want to leave at any moment, so that I feel safe.

#### Acceptance Criteria

1. WHEN the Director receives exit in any phase, THE Director SHALL return to IDLE in one step.
2. WHEN the Director receives exit, THE Director SHALL emit in that same step a stop-camera effect, a decay effect with value 0, an audio stop effect and a navigation effect to The Sweet Side.
3. WHEN the user presses Esc or the exit button in any phase, THE UI_Layer SHALL send exit to the Director.
4. WHEN the Director has returned to IDLE after exit, THE Runtime SHALL cancel its scheduled work, stop audio and set `--decay` to 0.
5. WHEN the Director has returned to IDLE after exit, THE UI_Layer SHALL show The Sweet Side.
6. WHEN the Director receives exit in IDLE, THE Director SHALL still emit the stop-camera effect, the decay 0 effect and the audio stop effect.

### Requirement 5: Consent and safety

**User Story:** As a user, I want a clear notice and a gentle default, so that I can decide to play with full knowledge.

#### Acceptance Criteria

1. WHEN the phase is CONSENT, THE UI_Layer SHALL show a notice card in the scrapbook style that states: horror themes, sudden sounds or images, no strobe, the camera may take a photo on its own, photos never leave the device, and Esc exits at any time.
2. WHEN the notice card is shown, THE UI_Layer SHALL offer an intensity toggle with Gentle preselected and Full as the other choice.
3. THE Director SHALL NOT start the camera or emit a booth effect before it receives start in CONSENT.
4. WHILE the intensity is Gentle, THE Director SHALL emit no effect produced by a Horror_Event whose `sudden` flag is true.
5. WHILE the intensity is Gentle, THE Director SHALL cap every audio effect volume at the Gentle limit defined in the Timeline data.
6. THE Director SHALL emit at most one sudden effect per session in any intensity, and the only sudden event SHALL be peak-blackout, which runs in Full only.
7. WHERE the intensity is Full, THE Director SHALL change only the following relative to Gentle: slightly faster blob steps, a louder shutter at shot 4, and peak-blackout (fade to dark and one second of silence) in place of peak-dim.
8. THE Director SHALL emit no noise-burst audio effect and no screamer visual effect in any intensity.
9. THE Director SHALL schedule full-screen luminance effects with at least 1000 ms between any two of them, and SHALL implement every full-screen luminance change as a fade of at least 200 ms.
10. WHILE the intensity is Gentle, THE Director SHALL run peak-dim at 1:13 in place of peak-blackout, and SHALL still run auto-fourth-shot.
11. THE Director SHALL emit no effect that imitates an OS dialog, a browser permission prompt, a security alert or a camera leak, and the UI_Layer SHALL call neither `alert()` nor `confirm()`.

### Requirement 6: Signals and timed fallback

**User Story:** As a developer, I want sensing behind an interface with a timer fallback, so that the chapter is always playable and a face model can be added later.

#### Acceptance Criteria

1. THE Signals interface SHALL expose `smile`, `blink` and `facePresent`.
2. THE Timed_Fallback SHALL implement Signals using the clock only.
3. WHEN a beat lists a signal in its "Advance when" column, THE Timed_Fallback SHALL not raise that signal, and THE Director SHALL advance at the beat's target time.
4. THE Director SHALL contain no reference to a specific Signals implementation.
5. THE Runtime SHALL accept any object that implements Signals.
6. THE chapter SHALL be playable from CONSENT to RECEIPT with the Timed_Fallback only and no face model loaded.
7. THE src/signals module SHALL import no face-model package in this spec.

### Requirement 7: Effects as data

**User Story:** As a developer, I want effects to be plain data, so that the UI and tests can read them without running anything.

#### Acceptance Criteria

1. THE Director SHALL emit ui effects that carry prompt text, chip text, kaomoji, a countdown override, a progress bar value or a blob position.
2. THE Director SHALL emit decay effects that carry the value for `--decay`, from 0 to 1.
3. THE Director SHALL emit audio effects that carry a sound name and a volume.
4. THE Director SHALL emit booth effects of kind capture, setThumbnail or setPrint.
5. THE Director SHALL emit compositor effects that carry the operation name and its arguments.
6. WHEN the Runtime receives an effect, THE Runtime SHALL perform it by calling the matching module: the UI_Layer for ui, the root style for decay, the Synth for audio, the Booth for booth, and the Compositor for compositor.
7. IF performing an effect throws, THEN THE Runtime SHALL log the error and continue with the next effect.

### Requirement 8: Horror events and registry

**User Story:** As a developer, I want one file per event, so that each scare is small, named and testable.

#### Acceptance Criteria

1. THE Registry SHALL collect exactly these Horror_Events: countdown-holds-zero, faces-two-flicker, mirror-delay, thumbnail-reveal, prompt-dont-move, the-escape, mirror-freeze, all-done-lie, countdown-minus-one, peak-blackout, peak-dim, auto-fourth-shot, kaomoji-mood, stickers-watch (14 events in total).
2. THE Horror_Event module for each event SHALL live in `src/director/events/<id>.event.ts` and SHALL export `{ id, phase, intensity, sudden, describe, run }`.
3. THE `describe` field SHALL hold a one-line description with no line break.
4. THE `intensity` field SHALL hold `both`, `gentle` or `full`, where `both` means the event runs in Gentle and in Full, `gentle` means Gentle only (peak-dim) and `full` means Full only (peak-blackout).
5. THE Registry SHALL contain no two Horror_Events with the same `id`.
6. THE Registry SHALL mark only peak-blackout as sudden, and SHALL mark every other event, including auto-fourth-shot and peak-dim, as not sudden.
7. WHEN the Director enters a phase, THE Director SHALL run the Horror_Events of that phase whose `intensity` is allowed at the current intensity and whose beat time has been reached.
8. THE `run` function of each Horror_Event SHALL be pure and SHALL return effects as plain data.

### Requirement 9: Beat behaviour, SWEET and UNEASE

**User Story:** As a user, I want the first photos to feel normal and then slightly wrong, so that the unease builds slowly.

#### Acceptance Criteria

1. WHILE the phase is SWEET, THE UI_Layer SHALL show the booth exactly as The Sweet Side, with the prompt "Smile for the camera" and the kaomoji (>ᴗ<).
2. WHEN shot 2 is recorded, THE Director SHALL emit a ui chip effect with the text "faces: 1", an audio effect for one slightly flat jingle note, and a decay effect of 0.05.
3. WHEN shot 3 is counted down, THE countdown-holds-zero event SHALL emit a countdown override showing 3, 2, 1, 0 and hold 0 one beat longer than the other counts before the shutter.
4. WHEN shot 3 is counted down, THE faces-two-flicker event SHALL emit a chip effect "faces: 2" for 400 ms (tolerance ±50 ms), then a chip effect "faces: 1".
5. WHEN the phase becomes UNEASE, THE Director SHALL emit an audio effect that stops the music and starts room tone, and a decay effect of 0.2.
6. WHEN the beat at 0:38 starts, THE mirror-delay event SHALL emit compositor effects that ramp the mirror delay from 0 to 350 ms, SHALL emit a very low drone audio effect, and THE kaomoji-mood event SHALL change the kaomoji to (o_o).
7. WHEN the beat at 0:44 starts, THE thumbnail-reveal event SHALL emit setThumbnail effects one at a time: shade depth 1 on thumbnail 1, depth 2 on thumbnail 2, and depth 3 on thumbnail 3, each with one soft tick audio effect.
8. WHEN the thumbnail-reveal event runs, THE Director SHALL emit the matching setPrint effects so that the printed frames 1, 2 and 3 carry shade depths 1, 2 and 3.
9. WHEN the beat at 0:44 starts, THE prompt-dont-move event SHALL change the prompt to "don't move."
10. THE Director SHALL show no abnormal element in the live preview during shots 1 and 2.
11. WHILE the phase is UNEASE or later, THE Director SHALL write all prompt and chip copy in short lowercase sentences without exclamation marks.

### Requirement 10: Beat behaviour, BREACH, TAKEN and shot 4

**User Story:** As a user, I want the booth to take the fourth photo by itself after a peak beat, so that the scare comes from the booth, not from noise, and so that Gentle still tells the whole story.

#### Acceptance Criteria

1. WHEN the beat at 0:54 starts, THE the-escape event SHALL emit a setThumbnail effect that sets thumbnail 3 to the clean image, and SHALL NOT emit a setPrint effect for index 2.
2. WHEN the-escape has run, THE Director SHALL keep print 3 carrying the shade.
3. WHEN the-escape runs, THE Director SHALL emit ui blob-position effects that move a sooty blob from the tray window border along window edges toward the preview in steps, with an audio knock per step.
4. WHEN the blink signal arrives or 1500 ms (Gentle) pass since the previous step, THE Director SHALL emit the next blob step; WHERE the intensity is Full, THE Director SHALL use a step interval shorter than 1500 ms.
5. WHEN the-escape runs, THE stickers-watch event SHALL emit ui effects that turn the eye stickers toward the blob, and THE kaomoji-mood event SHALL change the kaomoji to ( . . ).
6. WHEN the beat at 1:06 starts, THE all-done-lie event SHALL emit ui effects with the text "All done! Printing your strip..." and a progress bar, and an audio effect for the detuned jingle.
7. WHEN the beat at 1:06 starts, THE mirror-freeze event SHALL emit a compositor freeze effect on the preview that holds the user's smile from shot 3.
8. WHEN the blob touches the preview at 1:13, THE Director SHALL move to TAKEN.
9. WHERE the intensity is Full, WHEN the phase becomes TAKEN, THE peak-blackout event (sudden) SHALL emit a ui effect that fades the preview to dark over 200 ms, followed by a silence audio effect lasting 1000 ms.
10. WHILE the intensity is Gentle, WHEN the phase becomes TAKEN, THE peak-dim event (not sudden) SHALL emit a ui effect that dims the preview to 50% over 200 ms and an audio effect at low volume, and SHALL emit no silence audio effect.
11. WHEN the peak beat has run, THE countdown-minus-one event SHALL emit a countdown override reading -1, and THE auto-fourth-shot event SHALL emit a booth capture effect for shot 4, in Gentle and in Full: in Full when the 1000 ms of silence end, and in Gentle 1000 ms after the dim starts.
12. THE auto-fourth-shot event SHALL be not sudden, SHALL be the only source of the fourth capture effect in both intensities, and the user SHALL have no control that fires shot 4.
13. WHEN the fourth shot is recorded, THE Director SHALL emit a plain shutter audio effect, with a louder shutter WHERE the intensity is Full.
14. THE Director SHALL emit a stop-camera effect immediately after the fourth shot is recorded.

### Requirement 11: Beat behaviour, DEVELOP and RECEIPT

**User Story:** As a user, I want the strip to develop with the shades in my photos and a receipt at the end, so that the story closes.

#### Acceptance Criteria

1. WHEN the phase becomes DEVELOP, THE Director SHALL emit decay 1.0, a printer hum audio effect and a compositor develop effect.
2. WHEN the develop effect is performed, THE Compositor SHALL slide the strip out and develop it from top to bottom.
3. THE develop effect SHALL carry print images for frame 1 with a far shade, frame 2 with a nearer shade, frame 3 with the shade right behind the user in the user's own pose, and frame 4 with only the user's reaction and no shade.
4. WHEN the phase becomes RECEIPT, THE Director SHALL emit a compositor receipt effect with the lines "Booth No. 4", "PARTICIPANTS: 2", "PHOTOS TAKEN: 5" and "see you again".
5. WHEN the phase becomes RECEIPT, THE UI_Layer SHALL show the buttons "Save strip" and "Back to the sweet side".
6. WHEN the user activates "Back to the sweet side", THE UI_Layer SHALL send exit to the Director.
7. WHEN the phase becomes RECEIPT, THE Director SHALL emit audio stop effects with no further sound.
8. THE Director SHALL emit decay 1.0 for the whole of DEVELOP and RECEIPT.
9. THE Director SHALL keep `faces: 2` and `PHOTOS TAKEN: 5` as text effects only, and SHALL emit no booth capture effect and no detection claim for them.

### Requirement 12: Decay and decay-driven look

**User Story:** As a user, I want the scrapbook to rot as the story advances, so that the wrongness is felt before it is understood.

#### Acceptance Criteria

1. WHEN the Director emits a decay effect, THE Runtime SHALL set the CSS variable `--decay` on the document root to that value.
2. THE Director SHALL never emit a decay value lower than the previous decay value in the same session, until exit or reset.
3. WHEN the Director emits a decay effect with value 0 after exit or reset, THE Runtime SHALL set `--decay` to 0.
4. THE UI_Layer SHALL derive the decayed look from `--decay` through CSS only, following the bands in `visual-style.md`, and SHALL use only palette tokens from `visual-style.md`.
5. WHEN the user has enabled prefers-reduced-motion, THE UI_Layer SHALL keep the decay-driven ambient motion off.
6. THE UI_Layer SHALL leave the live preview and captured pixels free of UI grain, tint and overlays, except the dim effect of Requirement 10 and the filter bands defined for the Other Side in `visual-style.md`.

### Requirement 13: Compositor interface and stub

**User Story:** As a developer, I want a compositor interface with a working stub, so that the chapter is playable now and a better compositor can replace the stub later.

#### Acceptance Criteria

1. THE Compositor interface and the Compositor_Stub SHALL live in `src/compositor`, as `structure.md` states.
2. THE Compositor interface SHALL provide an operation `shade(source, depth)` for depth 1, 2 and 3 that returns an image.
3. THE Compositor interface SHALL provide operations for mirror delay (in ms), mirror freeze and mirror unfreeze.
4. THE Compositor interface SHALL provide an operation `develop` for the strip and an operation `receipt` for the receipt.
5. THE Compositor_Stub SHALL return, for `shade`, a plain dark blurred circle image in `--plum-black` with grain and no facial features.
6. THE Compositor_Stub SHALL implement mirror delay, freeze and unfreeze as no-ops that complete without error.
7. THE Compositor_Stub SHALL implement `develop` with the existing strip composition from `src/booth`.
8. THE Compositor_Stub SHALL implement `receipt` as a simple receipt image holding the lines of Requirement 11.
9. THE Runtime SHALL receive the Compositor as an injected dependency, so that a later spec replaces the stub without a change to the Director or the Runtime.
10. THE Director and the Registry SHALL not wait for any Compositor work to finish before the chapter continues.

### Requirement 14: Booth integration

**User Story:** As a developer, I want the Director to drive the existing Booth without breaking The Sweet Side, so that both sides share one camera engine.

#### Acceptance Criteria

1. THE Booth SHALL remain free of imports from `src/director`, and the boundary test SHALL keep checking it.
2. THE UI_Layer SHALL wire the Booth events `onShot` and `onFlash` into the Director as the inputs shot and flash.
3. WHEN the Director emits a booth effect, THE Runtime SHALL perform it through `capture`, `setThumbnail` or `setPrint`.
4. THE user SHALL pace shots 1 to 3, and THE Booth SHALL fire shot 4 only through a `capture()` call that the Runtime makes for the auto-fourth-shot effect.
5. THE Booth SHALL keep the camera live from the start of shot 3 until shot 4 is recorded.
6. WHEN the fourth shot is recorded, THE Booth SHALL release the camera right after it, as it does now.
7. WHERE booth driving must change so that shots 1 to 3 are user-paced and shot 4 is left to the Director, THE Booth SHALL expose that change as an addition to its API and SHALL leave the behaviour of The Sweet Side unchanged.
8. THE existing booth-core tests SHALL pass without change to their expectations about The Sweet Side.
9. THE app SHALL capture exactly four frames in every session.
10. WHEN the user activates "The Other Side" on the landing page, THE UI_Layer SHALL send enter to the Director and show the consent card, replacing the "the door is still locked" note from booth-core requirement 1.7.
11. WHEN the "The Other Side" entry is shown, THE UI_Layer SHALL expose it as an enabled, keyboard-focusable control.
12. THE UI_Layer SHALL hold all wiring between Booth and Director, and SHALL contain no story logic.

### Requirement 15: Privacy and honesty

**User Story:** As a user, I want a guarantee that the fiction is not real, so that I can enjoy it without worry.

#### Acceptance Criteria

1. THE Runtime SHALL send no image, video or audio data over the network.
2. THE Director SHALL store nothing except an optional PNG download that the user starts.
3. WHEN the camera is stopped, THE UI_Layer SHALL show "camera off" only after every camera track has been stopped.
4. THE Compositor_Stub and the Director SHALL use only procedural visuals and synthesized audio, with no audio files, no image files, and no reference to an existing film, series, manga, character or their sounds.
5. THE Compositor_Stub SHALL derive the Shade only from the user's own captured frame 1 or from procedural shapes.
6. THE design-references folder SHALL NOT be imported, copied or committed into `src`.

### Requirement 16: Event catalog

**User Story:** As a contributor, I want a catalog of events, so that I can see every scare at a glance.

#### Acceptance Criteria

1. THE Event_Catalog SHALL be a Markdown file at `docs/EVENTS.md` holding one table with a row for every Horror_Event in the Registry.
2. THE table SHALL have the columns id, phase, intensity, sudden and description, where description holds the event's `describe` value.
3. THE Event_Catalog SHALL hold 14 rows, SHALL mark peak-blackout as sudden with intensity `full`, and SHALL mark peak-dim as not sudden with intensity `gentle` and auto-fourth-shot as not sudden with intensity `both`.
4. THE repository SHALL provide a script that generates the Event_Catalog from the Registry, and the Event_Catalog SHALL be written by that script and not edited by hand, as stated in `structure.md`.
5. THE Event_Catalog SHALL begin with a line that states it is generated and names the script.
6. WHEN the test suite runs, THE test suite SHALL fail if `docs/EVENTS.md` differs from the output of the generator for the current Registry.
7. FOR ALL Registry contents, generating the catalog twice SHALL produce identical output (idempotence).

### Requirement 17: Correctness properties

**User Story:** As a developer, I want the story rules checked as properties over random input sequences, so that no sequence breaks the chapter.

#### Acceptance Criteria

1. THE test suite SHALL check each property below with fast-check, over generated sequences of Inputs of any length, with at least 100 runs per property.
2. FOR ALL input sequences, THE Director SHALL never move to an earlier phase except through exit (phase monotonicity).
3. FOR ALL states and intensities, WHEN the Director receives exit, THE Director SHALL return IDLE, emit a stop-camera effect and emit decay 0, all in that one step.
4. FOR ALL input sequences WHILE the intensity is Gentle, THE Director SHALL emit no effect from a sudden event.
5. FOR ALL input sequences and both intensities, THE Director SHALL emit at most one sudden effect per session, and that effect SHALL come from peak-blackout, which runs in Full only.
6. FOR ALL input sequences that reach RECEIPT, in Gentle and in Full, THE Director SHALL have emitted exactly four capture effects, and the fourth SHALL be emitted by the auto-fourth-shot event.
7. FOR ALL input sequences that reach TAKEN in Gentle, THE Director SHALL have emitted peak-dim effects and no peak-blackout effects, and auto-fourth-shot SHALL still have fired.
8. FOR ALL input sequences that reach TAKEN in Full, THE Director SHALL have emitted peak-blackout effects and no peak-dim effects.
9. FOR ALL input sequences WHERE mode is sweet, THE Director SHALL emit no horror effect.
10. FOR ALL input sequences, THE Director SHALL schedule no two full-screen luminance effects less than 1000 ms apart.
11. FOR ALL input sequences, THE emitted decay values SHALL be non-decreasing within a session until exit or reset.
12. FOR ALL input sequences that pass the-escape, THE Director SHALL have set thumbnail 3 to the clean image while print 3 keeps the shade.
13. FOR ALL Registry contents, THE Registry SHALL have unique ids and every event SHALL have a non-empty `describe`.

### Requirement 18: Testing rules

**User Story:** As the project owner, I want tests that run once and touch no real devices, so that I can run them safely and test the app by hand.

#### Acceptance Criteria

1. THE project SHALL run its tests with the single-run command `npx vitest run`.
2. THE test suite, its scripts and its documentation SHALL NOT use watch mode.
3. THE test suite SHALL NOT start the dev server and SHALL NOT drive a browser.
4. THE test suite SHALL replace the camera, canvas and AudioContext with mocks.
5. THE test suite SHALL include the boundary test that `src/booth` does not import `src/director`, and a boundary test that `src/director/machine.ts` contains no timers, DOM or audio imports.
6. WHEN the full test suite runs, THE test suite SHALL pass for both the new director tests and the existing booth-core tests.
