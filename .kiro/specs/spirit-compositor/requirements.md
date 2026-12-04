# Requirements Document

## Introduction

This feature replaces the stub in `src/compositor` with a real Compositor and finishes the Other Side visuals that the horror-director spec left out. It covers the shade built from the user's own first shot, the delayed and freezable mirror, the sooty blob on the page, the strip develop and receipt sequence, the decay visuals on the UI, and one check of the Director's luminance bookkeeping.

The Director stays pure. It does not change story, timeline or reducer behaviour. The Booth never imports the Director. The Compositor never imports the Director and declares its own `FrameSpec` shape. The app captures exactly four shots per session. No image or audio assets are added. All visuals are procedural, use theme variables, and follow the steering files for horror direction, visual style, chapter 01 beats and safety and privacy.

## Assumptions

- A1: The shade source is shot 1 as an `Img`. The Compositor interface gains shot 1 as an extra input to `shade`, and the caller (UI layer) supplies it. The Director is not involved.
- A2: The "central figure region" is the centre 50% of the width and the full height of shot 1, cover-fitted into the target frame size.
- A3: Shade size is measured as the shade's bounding-box width divided by the frame width. Depth 1 is about 0.15, depth 2 about 0.40 and depth 3 about 0.75. Only the strict ordering is required.
- A4: "Deterministic" means the same inputs and the same canvas size always give identical pixels. Grain comes from a position-hashed function and never from `Math.random`.
- A5: The mirror ring buffer holds the frames of the most recent 400 ms at the preview frame rate, capped at 30 frames. A delay request above 350 ms is clamped to 350 ms and below 0 is clamped to 0.
- A6: "Feeds two more times, a few seconds apart" means feed 1 happens 3 s after the receipt appears and feed 2 happens 3 s after feed 1.
- A7: The date on the receipt is the local date of receipt creation, formatted `YYYY-MM-DD`.
- A8: Decay values are read from the existing `--decay` CSS variable. Decay-driven UI changes are CSS or markup changes under `src/ui` and do not alter Director output.
- A9: The address bar rewrite uses short lowercase sentences, with no exclamation marks, for example "you are already here".
- A10: Thumbnails use the same shade routine as prints, but never show the shade after The Escape. Thumbnail #3 is clean after The Escape.
- A11: Property-based tests are limited to five in this spec. All other criteria are covered by example tests.
- A12: The suspected bug in item 6 is a likely real defect and is treated as conditional on the check. In `reduce`, the `flash` input returns a state with an updated `lastLuminanceMs`, and `finalize` then starts from `prev.lastLuminanceMs`, which overwrites that update.

## Glossary

- **Compositor**: The module in `src/compositor` that draws shades, the mirror buffer, the developed strip and the receipt.
- **Shade**: The darkened, desaturated, heavily blurred, grainy silhouette made from the user's own shot 1. It has no readable facial detail.
- **Shot_One**: The first captured photo of the session, supplied to the Compositor as an `Img`.
- **Target_Shot**: The captured photo onto which the Compositor composites the Shade.
- **Depth**: An integer 1, 2 or 3. 1 is far corner and small, 2 is behind the shoulder, 3 is directly behind and close to the user's size.
- **Director**: The pure module in `src/director` that turns inputs into effects.
- **Booth**: The module in `src/booth` that owns the camera, capture and printer.
- **Printer**: The `booth.printer` object with `feed(steps?)`.
- **Mirror_Buffer**: The ring buffer of recent preview frames held by the Compositor.
- **Mirror_Delay**: The time in milliseconds, 0 to 350, by which the Other Side preview lags the live camera.
- **Other_Side_Preview**: The live preview shown during UNEASE, BREACH and TAKEN phases.
- **Sweet_Side_Preview**: The live preview shown on The Sweet Side.
- **Blob**: The soft sooty spray shape drawn on the page that travels along window edges toward the preview.
- **Blob_Renderer**: The UI component that draws the Blob on canvas or SVG.
- **Eye_Sticker**: A hand-drawn eyes sticker in the booth UI.
- **Strip**: The vertical photo strip of four shots.
- **Develop_Sequence**: The animation that reveals the Strip from paper white to image, top to bottom.
- **Receipt**: The receipt image drawn after the Strip is developed.
- **Decay**: The CSS variable `--decay` from 0 to 1.
- **Caption**: A hand-written sticker caption in the Hand font.
- **Address_Bar**: The Pixel-type address text in the booth window title area.
- **UI_Overlay**: The grain and vignette layers applied to UI surfaces only.
- **Camera_Image**: The live preview and captured photo pixels.
- **Luminance_Effect**: A `fade` ui effect or a `capture` booth effect.
- **Machine**: `src/director/machine.ts`, containing `reduce` and `finalize`.
- **Marker**: The `--marker` theme color, #FF7FC6.

## Requirements

### Requirement 1: Build the shade from the user's own first shot

**User Story:** As a player, I want the second participant to be made from my own first photo, so that the print feels personal and nothing drawn appears.

#### Acceptance Criteria

1. WHEN the Compositor receives Shot_One, THE Compositor SHALL extract the central figure region defined in A2.
2. WHEN the Compositor builds a Shade, THE Compositor SHALL darken the figure region so that the mean luminance of the Shade is at most 12% of full scale.
3. WHEN the Compositor builds a Shade, THE Compositor SHALL desaturate the figure region so that the maximum difference between the red, green and blue channels of any Shade pixel is at most 8 of 255.
4. WHEN the Compositor builds a Shade, THE Compositor SHALL blur the figure region by downscaling to at most 1/8 of its width and scaling back up, without using `ctx.filter`.
5. WHEN the Compositor builds a Shade, THE Compositor SHALL add position-hashed grain and a soft sooty edge.
6. WHEN the Compositor builds a Shade, THE Compositor SHALL leave no readable facial detail, meaning that the Shade contains no horizontal run of fewer than 4 source pixels whose luminance differs from its neighbours by more than 10% of full scale.
7. THE Compositor SHALL build the Shade only from Shot_One pixels and procedural drawing, with no embedded image data and no drawn character art.

### Requirement 2: Composite the shade at three depths

**User Story:** As a player, I want the shade to come closer in each photo, so that I can see something approach me across the strip.

#### Acceptance Criteria

1. WHEN `shade` is called with a Target_Shot, Shot_One and Depth 1, THE Compositor SHALL draw the Shade small in the far corner of the Target_Shot.
2. WHEN `shade` is called with Depth 2, THE Compositor SHALL draw the Shade behind the shoulder position of the Target_Shot.
3. WHEN `shade` is called with Depth 3, THE Compositor SHALL draw the Shade directly behind the centre of the Target_Shot at a width close to the user's size, as set in A3.
4. THE Compositor SHALL draw a Shade whose bounding-box width strictly increases from Depth 1 to Depth 2 to Depth 3.
5. WHEN `shade` is called twice with identical inputs and identical canvas size, THE Compositor SHALL return images with identical pixel data.
6. THE Compositor interface SHALL accept Shot_One as an extra input to `shade`, and the Compositor SHALL NOT import from `src/director`.
7. WHEN `shade` is called, THE Compositor SHALL leave the pixels of the Target_Shot outside the Shade bounding box unchanged.
8. WHEN a frame has no shade, THE Compositor SHALL return the Target_Shot pixels unchanged, as in frame 4.

### Requirement 3: Delayed and freezable mirror

**User Story:** As a player, I want the Other Side preview to lag and then freeze on my smile, so that the booth feels wrong before anything is visible.

#### Acceptance Criteria

1. WHILE the Other Side is active, THE Compositor SHALL push every preview frame into the Mirror_Buffer.
2. WHEN `setMirrorDelay(ms)` is called, THE Compositor SHALL clamp `ms` to the range 0 to 350 and show the Other_Side_Preview delayed by the clamped value.
3. WHILE the Mirror_Delay is 0, THE Other_Side_Preview SHALL show the most recent frame of the Mirror_Buffer.
4. WHEN `freezeMirror()` is called, THE Compositor SHALL hold the Mirror_Buffer frame captured at shot 3 and show it until `unfreezeMirror()` is called.
5. WHEN `unfreezeMirror()` is called, THE Compositor SHALL return the Other_Side_Preview to the live frame at the current Mirror_Delay.
6. THE Other_Side_Preview SHALL draw from the Mirror_Buffer.
7. THE Sweet_Side_Preview SHALL continue to draw directly from the live camera, with behaviour unchanged.
8. WHEN the Other Side exits, THE Compositor SHALL clear the Mirror_Buffer and release the held frame.
9. IF `freezeMirror()` is called before any frame is stored, THEN THE Compositor SHALL leave the Other_Side_Preview live.

### Requirement 4: Sooty blob on the page

**User Story:** As a player, I want a dark shape to crawl toward my preview, so that the escape from the photo is visible on the page without showing a monster.

#### Acceptance Criteria

1. THE Blob_Renderer SHALL draw the Blob as a soft sooty spray with grain and an irregular edge, on canvas or SVG.
2. THE Blob_Renderer SHALL draw the Blob without eyes, mouth or any facial feature.
3. WHEN the Director emits a `blob` effect with step `n` of `of`, THE Blob_Renderer SHALL place the Blob along window edges at a position that moves monotonically from the tray window border at step 0 to the preview edge at step `of`.
4. WHEN the step is `of`, THE Blob_Renderer SHALL show the Blob touching the preview frame edge.
5. WHEN the step increases, THE Blob_Renderer SHALL animate the move to the new position over at most 600 ms.
6. WHILE the user prefers reduced motion, THE Blob_Renderer SHALL jump to the new position without animation.
7. THE Blob_Renderer SHALL draw the Blob in `--plum-black` with spray and grain, with no pure #000 and no red.
8. WHEN the Director emits an `eyes` ui effect with target `blob`, THE Eye_Sticker elements SHALL rotate to point toward the Blob position.
9. WHEN the Director emits an `eyes` ui effect with target `front`, THE Eye_Sticker elements SHALL rotate to point forward.
10. THE Blob_Renderer SHALL render the same Blob pixels for the same step on repeated renders.

### Requirement 5: Develop the strip

**User Story:** As a player, I want the strip to develop from blank paper into an image that gets stranger down the strip, so that the horror is revealed in the print.

#### Acceptance Criteria

1. WHEN `develop(frames)` runs, THE Compositor SHALL reveal the Strip top to bottom, starting from paper white and ending at the final image.
2. THE Compositor SHALL apply Other Side photo treatment to each frame that increases with frame index, in this order: desaturation, coarser pixels, and thin pixelated edges traced in Marker.
3. THE Compositor SHALL apply a higher treatment level to frame `k+1` than to frame `k` for every pair of consecutive frames.
4. WHEN the treatment level is 0, THE Compositor SHALL leave the frame pixels unchanged.
5. THE Compositor SHALL trace edges using Marker with a width of at most 2 pixels at the working resolution.
6. WHEN a frame spec has `shade` set to a depth, THE Compositor SHALL composite the Shade at that depth, and WHEN `shade` is null, THE Compositor SHALL composite no Shade.
7. THE Compositor SHALL apply the Other Side treatment to the Strip image only, and SHALL leave the live Camera_Image unchanged.
8. WHEN `develop` completes, THE Compositor SHALL return the Strip as a PNG Blob.
9. THE Compositor SHALL read colors from theme variables, with no image assets and no hard-coded hex values outside the theme.

### Requirement 6: Receipt and extra paper

**User Story:** As a player, I want a receipt that reports two participants and five photos, so that the fiction lands after the strip.

#### Acceptance Criteria

1. WHEN `receipt(lines)` is called, THE Compositor SHALL draw the Receipt on a `--paper-warm` background with grain.
2. THE Compositor SHALL draw all Receipt text in the Pixel font.
3. THE Compositor SHALL draw dashed rules between Receipt sections.
4. THE Receipt SHALL contain the lines "Booth No. 4", the date as defined in A7, "PARTICIPANTS: 2", "PHOTOS TAKEN: 5" and "see you again".
5. WHEN the Receipt appears, THE ReceiptScreen SHALL call `booth.printer.feed()` once after 3 s and once more 3 s after the first call, as set in A6.
6. THE ReceiptScreen SHALL treat the two extra feeds as blank paper pushed out, with no new image content.
7. WHEN the user exits or leaves the receipt screen, THE ReceiptScreen SHALL cancel any pending extra feed.
8. IF an extra feed rejects with an AbortError, THEN THE ReceiptScreen SHALL ignore the error and make no further feed calls.
9. WHILE the user prefers reduced motion, THE ReceiptScreen SHALL skip the extra feeds.
10. THE Compositor SHALL keep "PHOTOS TAKEN: 5" as fiction, with exactly four frames captured in the session.

### Requirement 7: Decay visuals on the UI

**User Story:** As a player, I want the page itself to go wrong as the booth decays, so that the scrapbook feels like it is rotting.

#### Acceptance Criteria

1. WHILE Decay is above 0.3, THE UI SHALL draw a scribble over each Caption in `--plum-black`.
2. WHILE Decay is above 0.3, THE UI SHALL leave a Marker star on top of each scribbled Caption.
3. WHILE Decay is between 0.3 and 0.6, THE UI SHALL add Eye_Stickers one at a time, up to 4 extra, without sound and without animated entrance.
4. WHILE Decay is above 0.6, THE Address_Bar SHALL show the rewritten text from A9 in place of the original text.
5. WHILE Decay is 0.6 or below, THE Address_Bar SHALL show the original text.
6. WHEN Decay rises, THE UI_Overlay grain opacity and vignette strength SHALL increase monotonically.
7. THE UI_Overlay SHALL be drawn on UI surfaces only and SHALL NOT overlap the Camera_Image area.
8. WHEN Decay returns to 0 on exit, THE UI SHALL restore Captions, Address_Bar text and Eye_Sticker count to their Sweet Side state.
9. WHILE the user prefers reduced motion, THE UI SHALL apply decay changes without transitions.
10. THE UI SHALL use theme variables for all decay colors.

### Requirement 8: Luminance bookkeeping after a flash input

**User Story:** As a player, I want at most one full-screen luminance change per second, so that the experience stays safe for photosensitive users.

#### Acceptance Criteria

1. WHEN the Machine reduces a `flash` input, THE Machine SHALL return a state whose `lastLuminanceMs` equals the clock time of that flash or later.
2. WHEN `finalize` runs after a `flash` input, THE Machine SHALL preserve the `lastLuminanceMs` set by that input.
3. WHEN `finalize` processes Luminance_Effects after a `flash` input, THE Machine SHALL space them at least 1000 ms after the flash time.
4. IF the check finds that `finalize` overwrites the `lastLuminanceMs` set by a `flash` input, THEN THE Machine SHALL carry the larger of the input's value and the value derived from the previous state.
5. THE Machine SHALL leave all other story, timeline and reducer outputs unchanged.
6. WHEN the check confirms a defect, THE test suite SHALL include exactly one new test that fails before the fix and passes after it.

### Requirement 9: Boundaries and privacy

**User Story:** As a maintainer, I want module boundaries and privacy rules to hold, so that the new code does not break the architecture or the safety promises.

#### Acceptance Criteria

1. THE Booth SHALL NOT import from `src/director`.
2. THE Compositor SHALL NOT import from `src/director`.
3. THE Director SHALL remain pure and SHALL NOT import from `src/compositor`.
4. THE session SHALL capture exactly four shots.
5. THE app SHALL NOT add image files or audio files.
6. THE app SHALL NOT send image, video or audio data in any network request.
7. THE app SHALL NOT use `alert()` or `confirm()` and SHALL NOT imitate OS dialogs.
8. THE UI and Compositor SHALL NOT use exclamation marks in Other Side copy.
9. THE app SHALL contain no existing character, mascot or brand.
10. WHEN the user presses Esc or the exit button, THE app SHALL stop the Mirror_Buffer, the Blob animation and pending feed timers.

## Test Plan Constraints

- Property-based tests: at most five, chosen from: shade size strictly increases with depth (R2.4), shade determinism (R2.5), mirror delay clamp and delayed frame selection (R3.2), develop treatment level monotonic across frames (R5.3), decay overlay strength monotonic (R7.6).
- The one new Machine test for R8 is an example test, not a property test.
- Later phases group work into at most 15 tasks, run only tests of touched files, avoid watch mode and avoid the dev server.
