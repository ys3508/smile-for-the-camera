# Smile for the Camera

> **A machine designed to capture happy memories now has another job: creating a little chaos.**

Smile for the Camera is a browser photo booth inspired by Japanese purikura, Heisei-era scrapbooks, Y2K personal desktops, early internet weirdness, and cute horror. Choose a world, take four photos, then turn them into a strip or grid that feels like it came from a well-loved computer in 2003.

The central idea is not simply to make photos look different. It is to make **taking photos feel different**—personal, playful, and just unpredictable enough to become a memory of its own.

**Built for Kiroween 2026 · Costume Contest**<br>
**Development evidence:** [Built with Kiro](#built-with-kiro) · [Full Kiro contribution record](docs/KIRO-USAGE.md) · [Run locally](#getting-started)

## Step Inside

The landing page opens onto four visual worlds. Sweet and Other are the main two sides of the booth; Christmas and Halloween are independent limited editions. Each keeps the same camera, editing, printing, and export foundation while changing the atmosphere around it.

1. Pick a world and choose **Just Me** or, where available, **Together, Apart**.
2. Use the camera or upload exactly four JPEG, PNG, or WebP images.
3. Choose a strip or 2 × 2 grid and a 1.5, 3, or 4.5 second timer.
4. Review, reorder, replace, filter, frame, decorate, and export the result as a PNG.

The camera is the point, not an obstacle course. Setup fits the real decisions into one compact screen; the primary action stays close to the preview; and every world returns to the same understandable post-capture flow.

## Why I Built This

Purikura makes the process of taking a picture as expressive as the picture itself. Early personal websites did something similar: every cursor, texture, window, and tiny sound could reveal a personality.

Smile for the Camera brings those two ideas together. It is a love letter to decorated photo strips, strange little desktop applications, seasonal rituals, and the mischievous feeling that an old website might be looking back. The result is a creative tool, but also a small piece of entertainment—something to play alone, share with someone far away, or bring out for an occasion.

## What Makes It Different

- **The booth is part of the photograph.** The countdown, printer, interface, sound, and world transitions create an experience rather than a plain camera utility.
- **Four worlds have four personalities.** They share a reliable photography engine without collapsing into cosmetic skins.
- **Cute horror stays playful and bounded.** The Other Side uses sudden presentation-layer encounters while keeping the captured photographs clean.
- **Editing is visual, not abstract.** Real photo thumbnails preview filters; the complete composition stays visible; and the same renderer powers preview and export.
- **Distance can become part of the strip.** Together, Apart lets two people contribute four photos asynchronously, with explicit consent before anything is shared.

It is for people who miss the handmade internet, love nostalgic photography, collect visual subcultures, enjoy seasonal celebrations, or simply want a camera experience with more personality than a gray “Capture” button.

## Features

- Four-photo camera sessions using `MediaDevices.getUserMedia`, plus a local four-file upload path.
- Classic vertical strip and square 2 × 2 grid layouts.
- 1.5, 3, and 4.5 second countdown options.
- A curated Photoditor catalog of 237 filters and effects across 25 categories, rendered through WebGL2 when available.
- Six illustrated frames, adjustable filter intensity, background colors, and movable decorative stickers.
- Review tools for reordering, replacing, retaking, or restarting photographs.
- A deterministic Canvas 2D compositor: the saved PNG uses the same layout, look, frame, color, and stickers shown in the editor.
- PNG download plus native file sharing when the browser supports the Web Share API.
- Synthesized shutter, printer, and encounter sounds through the Web Audio API; no prerecorded audio files.
- Responsive layouts, keyboard-accessible controls, sound controls, Escape/Exit cleanup, and reduced-motion handling.
- Camera errors for denied permission, missing devices, and interrupted streams are handled inside the interface rather than with blocking popups.

## Four Worlds, Four Personalities

### The Sweet Side

The soft, bright heart of the studio: pink desktop ephemera, doodled purikura framing, ribbons, stars, and a cool CCD-style default finish. Sweet supports both solo sessions and Together, Apart.

### The Other Side

The same nostalgic machine after corrupted-kawaii visitors get in. A seeded session selects one creature and keeps it consistent: it can burst into the live interface during the first three photographs, disappear behind a convincing completion message, then return closer when the countdown slips to `-1`. The fourth photograph is captured after the surprise.

The creature, countdown anomaly, and interface effects are DOM overlays only. They never enter the camera canvas, thumbnails, print compositor, or exported image. The setup currently offers Gentle and Full presentation intensities; both preserve four clean photographs, sound controls, reduced-motion behavior, and immediate Escape/Exit cleanup. Together, Apart is intentionally unavailable in this world.

### Christmas Edition

An independent holiday booth with a ribbon-wrapped vintage desktop, warm Film Gold 200 default look, and Christmas Keepsake frame. It has its own welcome experience and supports solo and Together, Apart sessions without inheriting Horror behavior.

### Halloween Edition

A moonlit seasonal booth with playful ghosts, pumpkins, a Cinestill 800T-style default look, and a dedicated Moonlit Halloween frame. It is spooky in appearance, not a second Horror mode, and supports solo and Together, Apart sessions.

## Built with Kiro

Kiro was used extensively during the original spec-first build. Those commits were made under the project owner's Git identity, so Kiro does not appear as a separate GitHub contributor. The repository therefore preserves the complete [`.kiro/`](.kiro/) directory, its execution metadata, the implementation it shaped, and the original commit history so the contribution can be evaluated without rewriting authors or adding retrospective co-author trailers.

| Kiro capability | How it was used | Repository evidence |
|---|---|---|
| Persistent steering | Turned a loose creative direction into durable product, technical, visual, structural, privacy, and horror constraints. | [Product](.kiro/steering/product.md), [technology](.kiro/steering/tech.md), [structure](.kiro/steering/structure.md), [visual style](.kiro/steering/visual-style.md), [safety and privacy](.kiro/steering/safety-privacy.md), [horror direction](.kiro/steering/horror-direction.md) |
| Spec-driven development | Defined requirements, technical designs, and executable task plans before implementation. | [Booth core spec](.kiro/specs/booth-core/), [Horror Director spec](.kiro/specs/horror-director/), [filter engine spec](.kiro/specs/filter-engine/), [Photoditor looks spec](.kiro/specs/photoditor-looks/) |
| Task execution records | Broke the Horror Director into checked, numbered work items and retained machine-readable execution history. | [82 completed task lines](.kiro/specs/horror-director/tasks.md), [82 execution-history records](.kiro/specs/horror-director/tasks.meta.json) |
| Correctness properties | Converted timing, determinism, cleanup, safety, and state-machine expectations into testable invariants. | [39 property definitions](.kiro/specs/horror-director/design.md), [Director property tests](src/director/properties.test.ts), [story properties](src/director/story.properties.test.ts) |
| Architectural guardrails | Kept the booth independent from horror direction, protected local photos, and enforced the visual token boundary. | [Boundary tests](src/boundary.test.ts), [privacy tests](src/privacy.test.ts), [style lint](src/style-lint.test.ts) |
| Iterative implementation | Built the camera/session core, strip renderer, synthesized audio, Director runtime, event catalog, and original Y2K UI foundations in traceable stages. | [Booth](src/booth/booth.ts), [session](src/booth/session.ts), [Director](src/director/), [audio](src/audio/synth.ts), [original Kiro commit record](docs/KIRO-USAGE.md#original-kiro-work) |

### Three strong Kiro-assisted examples

**1. From “a haunted photo booth” to a safe camera architecture.** The creative premise was ambiguous: the interface should feel unreliable without making image capture unreliable. Kiro's booth and Horror Director specs separated raw camera capture from theatrical direction, then enforced that boundary in tests. The final product still uses that separation—Horror lives above the preview, while the camera produces clean frames.

**2. From a sequence of scares to properties that can fail.** The historical Horror Director design names 39 correctness properties covering state order, determinism, timing, volume, cleanup, and accessibility. The task record contains 82 completed numbered items and 82 corresponding execution-history keys. The metadata has 12 explicit `pbtResults` entries—not 39—and the documentation keeps that distinction instead of inflating the evidence.

**3. From a visual mood board to reusable product rules.** Steering files turned “Y2K haunted scrapbook” into constraints for typography, chrome windows, tokenized colors, photo-safe overlays, motion, and privacy. Those rules remain visible in the four shipped worlds and are guarded by automated style, privacy, and dependency-boundary tests.

### Attribution boundary

The original Kiro work includes the booth core, early interface system, Director architecture and events, synthesized audio, safety boundaries, and the initial automated test foundation. Later work is not retroactively attributed to Kiro:

- Commit [`02b8054`](https://github.com/ys3508/smile-for-the-camera/commit/02b8054fb31d651d8b91020fffe13c4e33e71166) has an explicit Claude Code co-author trailer and introduced the Photoditor-based look pipeline plus later UI/spec work.
- Commit [`39f9af0`](https://github.com/ys3508/smile-for-the-camera/commit/39f9af0b3fdbd9d596ec66200294203d86001e3b) and its [implementation record](.kiro/specs/together-apart/tasks.md) identify Together, Apart as subsequent Codex work.
- Later Codex commits redesigned navigation and shared session flows, added seasonal editions, simplified and then refined the active Horror presentation, and completed the final UI polish.

Historical specs are evidence of the development process, not a promise that every early concept appears unchanged in the final interface. The detailed audit, original commits, reproducible counts, and what remains in the shipped product are documented in [`docs/KIRO-USAGE.md`](docs/KIRO-USAGE.md).

## Behind the Camera

| Layer | Implementation |
|---|---|
| UI | React 19, TypeScript, semantic HTML, shared themed components |
| Build | Vite 8 and TypeScript project builds |
| Camera | browser Media Capture API with video-only constraints and explicit track cleanup |
| Image pipeline | Canvas 2D capture/composition plus the MIT-licensed Photoditor WebGL2 renderer |
| Sound | lazily unlocked Web Audio synthesis with a shared mute state and gain caps |
| Themes | one global theme state controls wallpaper, default look, frame, palette, and world behavior |
| State | small React state machines around a framework-independent booth/session core |
| Quality | Vitest, Testing Library, jsdom, fast-check, boundary/privacy/style tests, and production TypeScript builds |

The shared journey is:

```text
Landing → Setup → Capture or Upload → Result Preview → Review → Customize → PNG
```

The Other Side inserts temporary presentation events during Capture. Christmas and Halloween change configuration and visual identity without copying the booth engine. Together, Apart reuses the same capture core, prepares only the four consented stills, and combines matching host/guest photos into four shared rows.

### Together, Apart architecture

The feature is fully usable without a backend through portable invitation and completion files. Those files contain the selected still images, so participants must exchange them through a channel they trust.

Optional private links are prepared for Supabase using a private Storage bucket, minimal metadata, separate creator/guest tokens, seven-day expiry checks, an Edge Function boundary, and an early-delete action. They activate only when a project URL and public anon key are configured; no service-role key is exposed to frontend code. See [`docs/TOGETHER_APART_SETUP.md`](docs/TOGETHER_APART_SETUP.md), the [migration](supabase/migrations/202612030001_together_apart.sql), and the [Edge Function](supabase/functions/together-apart/index.ts).

## Design Philosophy

**People come here to have fun, not to fill out a form.**

- Keep the main decision—Sweet or Other—obvious, with limited editions visually secondary.
- Ask only for layout, source, and timer before opening the camera.
- Keep Start, Continue, Done, Exit, and sound controls visible near the work they affect.
- Reuse one photography journey across worlds so visual personality does not create interaction debt.
- Use chrome, pixel type, scrapbook layers, handwritten notes, and custom illustrated assets instead of generic dashboard cards.
- Let scares invade the interface, never the user's saved face.
- Respect reduced motion and keep Horror escapable at every stage.

## Testing & Quality

The committed product baseline used for this documentation audit (`d17c95e`) was verified with:

```sh
npm test
# 42 test files passed · 466 tests passed

npm run lint
# completed with no errors; existing warnings remain

npm run build
# TypeScript build and Vite production bundle passed
```

The suite covers camera lifecycle and permission failures, four-shot invariants, countdown behavior, filters and frames, printing/export, review and customization, Horror session consistency and cleanup, Together, Apart file validation, app navigation, privacy boundaries, and property-based Director behavior.

## Privacy

- Solo photos and ordinary uploads are processed in the browser. The camera requests video only; microphone capture is disabled.
- The camera stream is stopped on Exit and session cleanup. Camera video and audio are never included in Together, Apart.
- Together, Apart prepares only the four selected still images after an explicit consent checkbox. The local invitation/completion fallback embeds those photos in files the participants exchange themselves.
- If Supabase is configured, the browser sends those consented still images to the project-specific Edge Function; they are not placed in a public bucket. Expired data still requires the documented scheduled cleanup job for physical deletion.
- Ordinary uploads accept exactly four JPEG, PNG, or WebP files, up to 12 MB each. Invitation parsing applies stricter format, count, expiry, and image-size checks.
- No face detection, recognition, account registration, advertising tracker, social feed, or chat is implemented.

## Getting Started

```sh
git clone https://github.com/ys3508/smile-for-the-camera.git
cd smile-for-the-camera
npm install
npm run dev
```

Open the local Vite URL in a modern browser and allow camera access, or choose four local images in Session Setup. WebGL2 is required for the full Photoditor look catalog; the rest of the booth remains usable if the renderer is unavailable.

For camera-free development checks, append `?mock=1` to the local URL. Mock mode generates labeled test frames and is excluded from production behavior by Vite's development guard.

Optional private-link setup for Together, Apart is documented in [`docs/TOGETHER_APART_SETUP.md`](docs/TOGETHER_APART_SETUP.md). Without those credentials, the portable invitation workflow remains functional.

## Credits

- Created as a solo project for the **Kiroween 2026 Costume Contest**.
- Original spec-driven implementation and testing were developed extensively with **Kiro**; later contributions from Claude Code and Codex are separated above and in the [full attribution record](docs/KIRO-USAGE.md).
- [`vendor/photoditor/`](vendor/photoditor/) is copied unchanged from [Photoditor Buddy](https://github.com/alwaysnelson/photoditor-buddy) under the MIT License. See [`vendor/photoditor/LICENSE`](vendor/photoditor/LICENSE) and [`vendor/photoditor/NOTICE.md`](vendor/photoditor/NOTICE.md).
- Background and thematic artwork was created by the project author with AI image tools. Horror asset notes and provenance records are preserved beside the relevant files.

## License

MIT — see [`LICENSE`](LICENSE).

The photo strip is the souvenir. The booth is the story.
