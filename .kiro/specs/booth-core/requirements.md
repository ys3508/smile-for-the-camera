# Requirements: booth-core

## Introduction
booth-core is the photo booth engine and The Sweet Side: a photo booth that takes four photos and produces one printable vertical strip. This spec implements structure and logic with minimal styling. The final Y2K Japanese sticker-booth look comes later from a `visual-style.md` steering file, so this spec invents no visual theme. It is a static front-end feature with no backend. It exposes a small API so a later spec (the director, The Other Side) can drive the shot sequence. booth-core must not import from `src/director`, and the Sweet Side must run with the director never started.

## Glossary
- **Session**: one run from camera start to camera release, producing at most four shots.
- **Shot**: one captured frame, indexed 0 to 3.
- **Tray**: the on-screen row of four thumbnails.
- **Strip**: the vertical four-frame composite, with the chosen frame and date, exported as PNG.
- **Frame**: a Halloween border/decoration style drawn procedurally on canvas.
- **Thumbnail image**: what a tray thumbnail displays.
- **Print image**: what the strip prints for a shot.

## Requirements

### 1. Landing screen
**User story:** As a visitor, I want a cute landing screen with two entries, so I can choose a side.
1. WHEN the app loads, THE app SHALL show a landing screen with minimal, neutral styling built only from CSS, SVG and canvas. No visual theme is invented here.
2. THE landing screen SHALL show exactly two entries: "The Sweet Side" and "The Other Side".
3. WHEN the user activates "The Sweet Side", THE app SHALL go to the camera setup screen.
4. THE "The Other Side" entry SHALL show a "coming soon" state and SHALL NOT start a session, request the camera, or navigate.
5. THE "The Other Side" entry SHALL be exposed to assistive technology as unavailable (`aria-disabled`) and SHALL remain keyboard focusable so its state can be read.
6. THE landing screen SHALL be fully operable by keyboard.

### 2. Camera access and live preview
**User story:** As a user, I want to see myself before shooting, so I can pose.
1. WHEN the user enters The Sweet Side, THE booth SHALL request video-only camera access (`getUserMedia`, no audio) after a user gesture.
2. WHEN access is granted, THE booth SHALL show a live preview that is mirrored horizontally.
3. THE booth SHALL NOT send any video or image data over the network.
4. WHILE the camera is starting, THE booth SHALL show a loading state.

### 3. Frame selection
**User story:** As a user, I want to pick a Halloween frame, so my strip looks the way I like.
1. THE booth SHALL offer exactly three Halloween frames, drawn procedurally (no image assets).
2. THE booth SHALL show a selectable preview of each frame and mark the selected one.
3. THE first frame SHALL be selected by default.
4. THE user SHALL be able to change the frame until the first shot starts, and the choice SHALL be fixed for the rest of the session.
5. Frame selection SHALL be operable by keyboard and expose its selected state to assistive technology.

### 4. Four-shot sequence
**User story:** As a user, I want a countdown and clear feedback for each photo.
1. WHEN the user starts the sequence, THE booth SHALL run four shots in order.
2. FOR each shot, THE booth SHALL show a 3, 2, 1 countdown, one number per second.
3. WHEN the countdown ends, THE booth SHALL capture the frame, play a synthesized shutter sound, and play a soft white fade.
4. THE soft white fade SHALL be a CSS opacity fade of at least 200 ms in and at least 200 ms out, with a peak opacity below 1, and SHALL NOT strobe.
5. THE booth SHALL start the next countdown no sooner than 1 second after the previous fade began, so there is at most one full-screen luminance change per second.
6. WHEN a shot is captured, THE booth SHALL animate a thumbnail dropping into the next free tray slot.
7. EACH session SHALL contain exactly four shots. A fifth capture SHALL be rejected, and no hidden capture SHALL ever occur.
8. IF the user has `prefers-reduced-motion`, THEN THE booth SHALL replace drop and slide animations with a fade or an instant change, and keep the countdown.
9. THE booth SHALL show the current shot number ("1 of 4") and SHALL announce countdown numbers to assistive technology via a polite live region.

### 5. Strip composition and export
**User story:** As a user, I want a printable strip I can keep.
1. WHEN the fourth shot is captured, THE booth SHALL compose a vertical strip of four photos on a canvas, with the chosen frame and the current date.
2. THE strip SHALL use each shot's print image (see requirement 7), which defaults to the captured image.
3. THE booth SHALL animate the finished strip sliding out of a slot.
4. WHEN the user chooses "Save", THE booth SHALL download the strip as a PNG through a user-initiated download. Nothing else SHALL be stored.
5. THE strip date SHALL be formatted `YYYY.MM.DD` from the device clock.
6. THE strip canvas SHALL have a fixed export size independent of screen size (see design.md).
7. WHEN the user chooses "Retake", THE booth SHALL release the strip, clear the tray, and start a new session with the camera still running or restarted.

### 6. Camera denied or unavailable
**User story:** As a user without camera access, I want a friendly explanation and a way forward.
1. IF permission is denied, THEN THE booth SHALL show a friendly screen explaining how to allow the camera and offering "Try again" and "Back".
2. IF no camera device exists, THEN THE booth SHALL show a distinct friendly screen offering "Back".
3. IF the camera is busy or fails for another reason, THEN THE booth SHALL show a generic friendly error with "Try again" and "Back".
4. THE error screens SHALL NOT use `alert()`, `confirm()`, or imitate browser or OS dialogs.
5. WHEN the user chooses "Try again", THE booth SHALL request the camera again.

### 7. Module API for external drivers
**User story:** As the future director module, I want to drive the sequence without changing booth internals.
1. THE booth SHALL expose `capture(): Promise<ImageBitmap>` that takes one shot now, with shutter sound, fade and tray drop, and resolves with the shot's bitmap.
2. THE booth SHALL expose `onShot(listener: (index: number, bitmap: ImageBitmap) => void): () => void`, which calls the listener after every shot with its index 0 to 3, and returns an unsubscribe function.
3. THE booth SHALL expose `setThumbnail(index: number, image: ImageBitmap | HTMLCanvasElement): void`, which changes only the thumbnail image shown in the tray for that shot. It SHALL NOT change the print image.
4. THE booth SHALL expose `setPrint(index: number, image: ImageBitmap | HTMLCanvasElement): void`, which changes only the print image the strip uses for that shot. It SHALL NOT change the thumbnail image.
5. NEITHER `setThumbnail` NOR `setPrint` SHALL change the shot count or emit `onShot`.
6. IF `setThumbnail` or `setPrint` is called for a shot not yet captured or an index outside 0 to 3, THEN THE booth SHALL throw a `RangeError`.
7. THE booth SHALL expose `runSequence(): Promise<void>` for the standard countdown-and-capture flow, and `end(): void`.
8. THE API SHALL be consumable without importing React.
9. `src/booth` SHALL NOT import from `src/director`, directly or transitively. This SHALL be enforced by an automated check.
10. WHEN the Sweet Side runs, THE app SHALL work with no director code loaded.

### 8. Camera lifecycle
1. WHEN a session ends, THE booth SHALL call `stop()` on every track of the camera stream and detach the stream from the video element.
2. THE session SHALL end when the user exits (Back, Exit, or leaving the Sweet Side), when the user retakes, when the component unmounts, and on `pagehide`.
3. WHEN the camera tracks end unexpectedly (device unplugged), THE booth SHALL show the camera-unavailable screen and release resources.
4. AFTER `end()`, `capture()` SHALL reject.
5. `end()` SHALL be idempotent.

### 9. Audio
1. ALL sounds SHALL be synthesized with the Web Audio API. No audio files SHALL be added.
2. THE AudioContext SHALL be created or resumed only after a user gesture.
3. THE shutter sound SHALL be a short noise burst with a fast click envelope, and a countdown tick MAY be a short sine blip.
4. THE user SHALL be able to mute sound, and the mute control SHALL be keyboard operable.
5. IF Web Audio is unavailable, THEN THE booth SHALL continue silently.

### 10. Quality and constraints
1. No image or audio asset files SHALL be added to the repo. Visuals are CSS, SVG or canvas.
2. EVERY color, border radius, shadow and font family used by the UI SHALL be defined as a CSS custom property in `src/ui/theme.css`, and no other CSS file or component SHALL contain a literal color, shadow, radius or font-family value. Canvas painters (frames, strip) SHALL read their colors from those variables at draw time.
3. THE UI SHALL contain only structural layout (flex, grid, spacing) beyond those variables, so a later restyle changes `theme.css` and little else.
4. THE app SHALL support the latest Chrome, Safari and Edge on desktop, and mobile Safari SHALL NOT crash (bounded canvas sizes, bitmaps closed when discarded).
5. THE default variable values SHALL meet WCAG AA contrast.
6. THE app SHALL NOT use `alert()` or `confirm()`.
