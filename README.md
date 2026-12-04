# Smile for the Camera

A Y2K sticker photo booth in the browser, with a second side you should not enter.

## Built with Kiro — Kiroween 2026

Kiro drove the original spec-first build: the camera/booth core, Y2K interface foundation, Horror Director architecture, safety boundaries, and the original automated test suite. The repository preserves the complete `.kiro/` evidence and its original Git history. The independently checkable record—including the verified **82 Horror Director tasks** and **39 correctness properties**, the source files they produced, and the later Claude Code and Codex work—is documented in [`docs/KIRO-USAGE.md`](docs/KIRO-USAGE.md).

- **The Sweet Side** — a cute 2003-style purikura booth. Pick a frame and a look, take four shots, print a strip, save it as a PNG.
- **Together, Apart** — an asynchronous two-person booth. Each person takes four photos, explicitly chooses to share them, and corresponding moments meet in one strip. It works with portable invitation files by default and private Supabase links when configured.
- **The Other Side** — the same booth with one fast, creepy-cute surprise sequence. One session entity interrupts the first three-shot timeline, the booth briefly claims it is finished, then `-1` appears and the fourth photo catches the reaction. Horror is presentation-only; every saved photo stays clean.

Built for **Kiroween 2026** (category: Costume Contest).

- Live: [LIVE URL]
- Demo video: [VIDEO URL]

## Features

- One guided setup for both worlds: strip or grid, camera or four local uploads, and 1.5 / 3 / 4.5 second timers.
- Live capture stays Original. After capture, 236 looks in 25 categories are available through the shared Result Preview, Review, Customize, Print and Export flow. Sweet defaults to Cold CCD; Other defaults to an existing Black & White look.
- The Other Side has one definitive experience with exactly three temporary mechanics: a first encounter, a one-second fake completion, and a larger final surprise followed by one automatic fourth capture after about 700ms.
- Every sound is synthesized with the Web Audio API. There are no audio files.

## Safety and privacy

- Solo Sweet Side and Other Side photos never leave your device. Their only saved output is the PNG you choose to download.
- Together, Apart serializes only the four selected still images after explicit consent. With no backend configured they travel in files you exchange yourself. With Supabase configured they are stored in a private bucket behind separate unguessable participant tokens and expire after seven days. Camera video and audio are never uploaded.
- Backend setup, retention, and limitations are documented in [`docs/TOGETHER_APART_SETUP.md`](docs/TOGETHER_APART_SETUP.md).
- The Other Side setup includes a concise notice about unexpected visuals, sound, and four automatic photographs. It has no intensity or difficulty selector.
- No strobe. Esc or Exit works at every moment and stops the camera.
- The app captures exactly four clean frames and does no face detection.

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

## Development attribution

See [`docs/KIRO-USAGE.md`](docs/KIRO-USAGE.md) for the evidence-backed Kiro audit and the boundary between the original Kiro build, the explicitly co-authored Claude Code revision, and later Codex features. Historical Kiro specs intentionally retain superseded concepts such as Gentle/Full; they are development records, not descriptions of the current UI.

## Credits and third-party code

- `vendor/photoditor/` is copied unchanged from [Photoditor Buddy](https://github.com/alwaysnelson/photoditor-buddy) (MIT). See `vendor/photoditor/LICENSE` and `vendor/photoditor/NOTICE.md`. This project adds the curation, categories, renamed labels and the booth integration on top of it.
- Background art was made by me with AI image tools.

## License

MIT — see [LICENSE](LICENSE).
