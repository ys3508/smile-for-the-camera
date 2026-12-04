# Smile for the Camera

A Y2K sticker photo booth in the browser, with a second side you should not enter.

- **The Sweet Side** — a cute 2003-style purikura booth. Pick a frame and a look, take four shots, print a strip, save it as a PNG.
- **Together, Apart** — an asynchronous two-person booth. Each person takes four photos, explicitly chooses to share them, and corresponding moments meet in one strip. It works with portable invitation files by default and private Supabase links when configured.
- **The Other Side** — the same booth, upside down. After a consent card, it plays **Chapter 01: "The Fourth Frame"**, a short interactive horror piece. You pose for three photos. The booth takes the fourth.

Built for **Kiroween 2026** (category: Costume Contest).

- Live: [LIVE URL]
- Demo video: [VIDEO URL]

## Features

- Live camera preview with 4 frames and 236 looks (filters and effects), grouped in 25 categories. The Sweet Side recommends soft, pretty looks first; the Other Side recommends retro and strange ones first.
- The same look pipeline renders the live preview, the tray thumbnails and the printed strip, so what you see is what prints.
- The Other Side is driven by a pure "Horror Director" reducer with 14 horror events, timed beats, and two intensities (Gentle by default, Full with exactly one peak).
- Every sound is synthesized with the Web Audio API. There are no audio files.

## Safety and privacy

- Solo Sweet Side and Other Side photos never leave your device. Their only saved output is the PNG you choose to download.
- Together, Apart serializes only the four selected still images after explicit consent. With no backend configured they travel in files you exchange yourself. With Supabase configured they are stored in a private bucket behind separate unguessable participant tokens and expire after seven days. Camera video and audio are never uploaded.
- Backend setup, retention, and limitations are documented in [`docs/TOGETHER_APART_SETUP.md`](docs/TOGETHER_APART_SETUP.md).
- The Other Side opens only after a consent card that lists what happens, including that the camera may take a photo on its own.
- No strobe. Esc or Exit works at every moment and stops the camera.
- "faces: 2" and "PHOTOS TAKEN: 5" are part of the fiction. The app captures exactly four frames and does no face detection.

## Run it

```sh
npm install
npm run dev
```

```sh
npm test        # Vitest + fast-check
npm run build   # type check + production build
```

Needs a modern desktop or mobile browser with a camera. Looks use WebGL2.

For local acceptance testing without a camera, development mode supports `?mock=1`; this uses generated smiley test frames and is removed from production behavior by Vite's `DEV` guard.

## How Kiro was used

The `.kiro/` folder holds the steering docs and specs that drove the build.

- **Steering** (`.kiro/steering/`): product, tech, structure, visual style, horror direction, the Chapter 01 beat sheet, and safety/privacy rules. Several rules are enforced by tests Kiro wrote: `privacy.test.ts` (no network APIs, `alert()` or `confirm()` in the story code), `boundary.test.ts` (`booth` never imports `director`; the director core uses no timers or browser globals) and `style-lint.test.ts` (visual values only in `theme.css`, nothing overlays the camera image).
- **Specs** (`.kiro/specs/`), all requirements-first:
  - `booth-core` — camera, countdown, capture, strip, The Sweet Side.
  - `horror-director` — The Other Side. 82 tasks executed by Kiro, with 39 correctness properties in the design.
  - `filter-engine` — the first filter system (later replaced).
  - `photoditor-looks` — the current look pipeline and picker.
  - `spirit-compositor` — requirements and design only; the shipped compositor is the simpler stub from `horror-director`.
- **Property-based testing**: fast-check properties for the director (determinism, phase order, Gentle never sudden, volume caps, luminance spacing, playable on timers alone). Kiro ran them and recorded the results in `tasks.meta.json`.
- **Spec-first history**: the git log shows a spec commit before each implementation commit (`booth-core: spec` → `booth-core: Sweet Side photo booth`; `Redesign: steering and spec` → the two redesign commits).

Kiro wrote the application code and its tests. I wrote the steering and the product direction. Later in the build I used Claude Code as a reviewer: it ran the tests and browser checks, drafted prompts for Kiro, converted the art to WebP, and vendored and curated the Photoditor looks. Hooks, MCP and custom agents were not used.

## Credits and third-party code

- `vendor/photoditor/` is copied unchanged from [Photoditor Buddy](https://github.com/alwaysnelson/photoditor-buddy) (MIT). See `vendor/photoditor/LICENSE` and `vendor/photoditor/NOTICE.md`. This project adds the curation, categories, renamed labels and the booth integration on top of it.
- Background art was made by me with AI image tools.

## License

MIT — see [LICENSE](LICENSE).
