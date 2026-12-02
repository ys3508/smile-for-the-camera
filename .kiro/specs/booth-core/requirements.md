# Requirements: booth-core

## Introduction
booth-core is the photo booth engine and The Sweet Side: a photo booth that takes four photos and produces one printable vertical strip. Its look follows `.kiro/steering/visual-style.md` (Y2K digital scrapbook), applied through CSS variables. It is a static front-end feature with no backend. It exposes a small API so a later spec (the director, The Other Side) can drive the shot sequence. booth-core must not import from `src/director`, and the Sweet Side must run with the director never started.

## Glossary
- **Session**: one run from camera start to camera release, producing at most four shots.
- **Shot**: one captured frame, indexed 0 to 3.
- **Tray**: the 2x2 grid of four thumbnail slots on the booth screen.
- **Strip**: the vertical four-photo composite, with the chosen frame, filter and date, exported as PNG.
- **Frame**: a border and decoration style with its own palette and texture, drawn procedurally on canvas.
- **Filter**: a photo look (Soft Glow, Vintage, B&W, None) applied to the preview and to captured pixels.
- **Thumbnail image**: what a tray slot displays. **Print image**: what the strip prints for a shot.
- **Ring**: the outer 20% of the photo on every side. The **centre** is the inner 60% by 60%.
- **Printer**: the controller that feeds the strip out of the print slot step by step.

## Requirements

### 1. Landing screen
**User story:** As a visitor, I want a charming landing screen with two entries, so I can choose a side.
1. WHEN the app loads, THE app SHALL show one large retro application window centred in the viewport, with the title bar "smile-for-the-camera.exe" and window buttons. Everything else on the screen SHALL sit inside it, over the collage background.
2. THE window SHALL contain, top to bottom: a Pixel-type small-caps line "A LITTLE PHOTO STUDIO"; the logo "Smile for the Camera" in Display serif italic, outlined, with a `--pink-milk` offset layer and a small heart, dot-matrix wings clearly visible behind it, and a few stars on the letters; two entries; a Pixel-type footer "EST. 2003 · PRIVATE PHOTO STUDIO"; and a tiny "made with Kiro for Kiroween 2026".
3. THE two entries SHALL be tilted polaroid photos, not rectangular cards.
4. THE "The Sweet Side" polaroid SHALL have a pink photo area with a simple SVG camera, the caption "♡ enter the studio ♡", a bow and tape.
5. THE "The Other Side" polaroid SHALL have a dark plum photo area with a simple SVG door left slightly open, the caption "enter if you dare...", greyer paper and no stickers.
6. WHEN the user activates "The Sweet Side", THE app SHALL go to the booth screen.
7. WHEN the user activates "The Other Side", THE app SHALL show a small notepad note "the door is still locked ( . . )", and SHALL NOT start a session, request the camera, or navigate. The note SHALL be announced to assistive technology.
8. THE "The Other Side" entry SHALL be exposed as unavailable (`aria-disabled`) and SHALL remain keyboard focusable.
9. THE window corners SHALL carry sticker clusters (lace strip, bows, glossy hearts, stars, butterflies, a pixel cat silhouette, a ":3" bubble) that overlap the window edge.
10. THE landing screen SHALL fit 1280x720 without scrolling and SHALL be fully operable by keyboard.

### 2. Camera access and live preview
**User story:** As a user, I want to see myself before shooting, so I can pose.
1. WHEN the user enters The Sweet Side, THE booth SHALL request video-only camera access (`getUserMedia`, no audio) after a user gesture.
2. WHEN access is granted, THE booth SHALL show a live, horizontally mirrored preview with the selected filter applied.
3. THE booth SHALL NOT send any video or image data over the network.
4. WHILE the camera is starting, THE booth SHALL show a loading state.
5. THE live preview SHALL show a "● LIVE" badge, the selected frame drawn over the image, a "SHOT 01 / 04" counter under it, and a Hand-type prompt "smile for the camera (>ᴗ<)".
6. THE camera image SHALL NOT be affected by UI grain, tint or overlays. Only the selected filter and the frame ring SHALL change it.

### 3. Booth screen layout
**User story:** As a user, I want everything in one studio window.
1. THE booth screen SHALL be one straight (not tilted) main window titled "♥ THE SWEET SIDE — photo studio.exe" that contains everything.
2. THE left area SHALL hold the largest element, the live preview. A large Pixel-type countdown SHALL be centred on the image during a countdown.
3. THE right panel "Your photos ♡" SHALL hold the four tray slots in a 2x2 grid, then a round retro camera shutter button labelled "START SHOOTING", then a line "Sound ♫ · Timer 3s" where Sound is a toggle.
4. THE bottom SHALL hold one horizontal toolbar with two groups: "Frames:" (four frames) and "Filter:" (Soft Glow, Vintage, B&W, None). Frame thumbnails SHALL be large enough to tell apart at a glance.
5. THE Back control SHALL be a small old-OS button in the title bar area.
6. ALL buttons SHALL have pixel borders and pressed states.
7. THE booth screen SHALL fit 1280x720 without scrolling. On narrow screens THE right panel SHALL move under the preview.
8. Main windows SHALL NOT be tilted. Only polaroids, stickers, tape and at most one small decorative window per screen MAY be tilted.

### 4. Frame and filter selection
**User story:** As a user, I want to choose how my photos look.
1. THE booth SHALL offer exactly four frames: Doodle Purikura, Ribbon Scrapbook, Digital Diary and Sweet Nightmare. Each SHALL have its own palette, texture and decoration placement, not only a different border colour.
2. Frame decorations SHALL NOT cover the centre 60% by 60% of the photo.
3. THE booth SHALL offer exactly four filters: Soft Glow, Vintage, B&W and None. Soft Glow SHALL be the default. The first frame SHALL be the default frame.
4. THE user SHALL be able to change frame and filter before the first shot, and again on the result screen (requirement 9). They SHALL be fixed while shots are being taken.
5. Frame and filter controls SHALL be operable by keyboard and SHALL expose their selected state to assistive technology.
6. Frame palettes SHALL apply inside the frame and strip only. The UI SHALL keep the main palette.

### 5. Photo filters
**User story:** As a user, I want what I see to be what I get.
1. Soft Glow SHALL apply slight bloom, lifted exposure and a faint pink tint. Vintage SHALL apply a warm fade, lowered contrast, light grain and a soft vignette. B&W SHALL apply neutral greyscale with slightly raised contrast. None SHALL leave pixels unchanged.
2. THE same filter code SHALL process the live preview and the captured pixels, so they match.
3. THE filter SHALL include a pixel-based path and SHALL NOT rely only on canvas `ctx.filter`, so Safari matches.
4. THE filter SHALL be deterministic for the same input and filter, so grain does not flicker in the preview.
5. THE original captured image SHALL be kept unfiltered, so the filter can be changed later.

### 6. Four-shot sequence
**User story:** As a user, I want a countdown and clear feedback for each photo.
1. WHEN the user starts the sequence, THE booth SHALL run four shots in order.
2. FOR each shot, THE booth SHALL show a 3, 2, 1 countdown, one number per second.
3. WHEN the countdown ends, THE booth SHALL capture the frame, play a synthesized shutter sound, and play a soft white fade.
4. THE soft white fade SHALL be a CSS opacity fade of at least 200 ms in and at least 200 ms out, with a peak opacity below 1, and SHALL NOT strobe.
5. THE booth SHALL start the next countdown no sooner than 1 second after the previous fade began, so there is at most one full-screen luminance change per second.
6. WHEN a shot is captured, THE booth SHALL animate a thumbnail dropping into the next free tray slot.
7. EACH session SHALL contain exactly four shots. A fifth capture SHALL be rejected, and no hidden capture SHALL ever occur.
8. IF the user has `prefers-reduced-motion`, THEN THE booth SHALL replace drop and slide animations with a fade or an instant change, and keep the countdown.
9. THE booth SHALL announce countdown numbers to assistive technology via a polite live region.
10. THE camera SHALL be released as soon as the fourth shot is captured.

### 7. Strip composition and export
**User story:** As a user, I want a designed keepsake I can save.
1. WHEN the fourth shot is captured, THE booth SHALL compose a vertical strip of four photos on a canvas with the chosen frame, the chosen filter and the current date.
2. THE strip SHALL use each shot's print image, which defaults to the captured image, and SHALL apply the chosen filter to it.
3. EACH photo SHALL have a small shot number (01 to 04). THE strip SHALL show the date in Pixel type, the logo in filled Display serif (never outlined under 24px), and a few stickers that match the frame.
4. THE strip paper, texture and palette SHALL come from the chosen frame and SHALL carry through the whole strip.
5. THE strip date SHALL be formatted `YYYY.MM.DD` from the device clock.
6. THE strip canvas SHALL have a fixed export size independent of screen size.
7. WHEN the user chooses "Save Photo Strip", THE booth SHALL download the strip as a PNG through a user-initiated download. Nothing else SHALL be stored.
8. THE booth SHALL be able to compose the strip again with a different frame and filter from the same four shots, without retaking.

### 8. Camera denied or unavailable
**User story:** As a user without camera access, I want a friendly explanation and a way forward.
1. IF permission is denied, THEN THE booth SHALL show a friendly screen explaining how to allow the camera and offering "Try again" and "Back".
2. IF no camera device exists, THEN THE booth SHALL show a distinct friendly screen offering "Try again" and "Back".
3. IF the camera is busy or fails for another reason, THEN THE booth SHALL show a generic friendly error with "Try again" and "Back".
4. THE error screens SHALL NOT use `alert()`, `confirm()`, or imitate browser or OS dialogs.
5. WHEN the user chooses "Try again", THE booth SHALL request the camera again.

### 9. Result screen and printing
**User story:** As a user, I want to see my strip print and choose what to do next.
1. WHEN the fourth shot is captured, THE app SHALL show a window titled "print-studio.exe". The tray SHALL NOT be shown.
2. THE left side SHALL show the print slot with the whole strip visible, scaled to fit the viewport height, with no scrolling.
3. THE right side SHALL show the headline "You're picture perfect!" in Display serif italic, the subline "Your little memory is ready.", and four stacked buttons: "Save Photo Strip", "Change Frame", "Take Another", "Back to Home".
4. WHEN the user chooses "Change Frame", THE app SHALL offer the frame and filter choices and re-compose the strip from the same four shots without retaking.
5. WHEN the user chooses "Take Another", THE app SHALL end the session and start a new one.
6. THE strip SHALL feed out of the slot slowly in small steps, with a synthesized mechanical printer sound for each step.
7. THE booth SHALL expose the printer so another module can trigger extra feeds (requirement 10.8).
8. IF the user has `prefers-reduced-motion`, THEN THE strip SHALL appear fully fed without animation or printer sound.

### 10. Module API for external drivers
**User story:** As the future director module, I want to drive the sequence without changing booth internals.
1. THE booth SHALL expose `capture(): Promise<ImageBitmap>` that takes one shot now, with shutter sound, fade and tray drop, and resolves with the shot's bitmap.
2. THE booth SHALL expose `onShot(listener: (index: number, bitmap: ImageBitmap) => void): () => void`, which calls the listener after every shot with its index 0 to 3, and returns an unsubscribe function.
3. THE booth SHALL expose `setThumbnail(index, image)`, which changes only the thumbnail image shown in the tray for that shot.
4. THE booth SHALL expose `setPrint(index, image)`, which changes only the print image the strip uses for that shot.
5. NEITHER `setThumbnail` NOR `setPrint` SHALL change the shot count or emit `onShot`.
6. IF `setThumbnail` or `setPrint` is called for a shot not yet captured or an index outside 0 to 3, THEN THE booth SHALL throw a `RangeError`.
7. THE booth SHALL expose `runSequence(): Promise<void>`, `setFrame`, `setFilter`, `buildStrip(): Promise<Blob>` and `end(): void`.
8. THE booth SHALL expose `printer` with `feed(steps?: number): Promise<void>`, `progress`, `onChange` and `onFeed`, so another module can trigger extra feeds. `feed` beyond a full strip SHALL still play the step sound and emit `onFeed`, and progress SHALL stay at 1.
9. THE API SHALL be consumable without importing React.
10. `src/booth` SHALL NOT import from `src/director`, directly or transitively. This SHALL be enforced by an automated check.
11. WHEN the Sweet Side runs, THE app SHALL work with no director code loaded.

### 11. Camera lifecycle
1. WHEN a session ends, THE booth SHALL call `stop()` on every track of the camera stream and detach the stream from the video element.
2. THE session SHALL end when the user exits (Back, Back to Home, or leaving the Sweet Side), when the user takes another, when the component unmounts, and on `pagehide`.
3. WHEN the camera tracks end unexpectedly (device unplugged), THE booth SHALL show the camera-unavailable screen and release resources.
4. AFTER `end()`, `capture()` SHALL reject.
5. `end()` SHALL be idempotent.

### 12. Audio
1. ALL sounds SHALL be synthesized with the Web Audio API. No audio files SHALL be added.
2. THE AudioContext SHALL be created or resumed only after a user gesture.
3. THE shutter sound SHALL be a short noise burst with a fast click envelope. A countdown tick MAY be a short sine blip. THE printer step sound SHALL be a short soft mechanical click and rattle.
4. THE user SHALL be able to mute sound, and the mute control SHALL be keyboard operable.
5. IF Web Audio is unavailable, THEN THE booth SHALL continue silently.

### 13. Background and ambient motion
1. EVERY screen SHALL sit over a full-page collage background: paper grain, hard-edged halftone dot fields, a faint repeating lace/doily pattern, engraved ornament line art, blossoms and translucent butterflies.
2. THE background SHALL NOT use blurred gradient blobs.
3. THE background SHALL be behind content and SHALL NOT overlay the camera image.
4. THREE to five decorations SHALL drift or bob slowly on 20 to 40 second loops. THEY SHALL be off under `prefers-reduced-motion`.

### 14. Quality and constraints
1. No image or audio asset files SHALL be added to the repo. Visuals are CSS, SVG or canvas.
2. EVERY color, border radius, shadow and font family used by the UI SHALL be defined as a CSS custom property in `src/ui/theme.css`, and no other CSS file or component SHALL contain a literal color, shadow, radius or font-family value. Canvas painters SHALL read their colors and fonts from those variables at draw time.
3. THE app SHALL use no existing characters, mascots, brands or product designs. All motifs SHALL be generic and drawn in code.
4. THE app SHALL support the latest Chrome, Safari and Edge on desktop, and mobile Safari SHALL NOT crash (bounded canvas sizes, bitmaps closed when discarded).
5. THE default variable values SHALL meet WCAG AA contrast for text.
6. THE app SHALL NOT use `alert()` or `confirm()`.
