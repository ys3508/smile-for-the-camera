# Kiro usage and contribution record

## Built with Kiro — Kiroween 2026

Kiro was used extensively for the original, spec-first implementation of Smile for the Camera. Its commits were made with the project owner's Git identity, so GitHub's Contributors list cannot show Kiro as a separate author. This document makes that work visible using repository evidence that can be checked without rewriting authors, rebasing, or adding retrospective co-author trailers.

The complete original [`.kiro/`](../.kiro/) directory remains in place. Historical requirements and designs are intentionally not edited to match later product decisions.

## What the record proves

| Claim | Verification | Source |
|---|---:|---|
| Horror Director work items | **82** completed, numbered checklist lines | [`tasks.md`](../.kiro/specs/horror-director/tasks.md) |
| Kiro execution-history records | **82** task keys | [`tasks.meta.json`](../.kiro/specs/horror-director/tasks.meta.json) |
| Horror Director correctness properties | **39** unique, consecutive headings (Property 1–39) | [`design.md`](../.kiro/specs/horror-director/design.md) |
| Explicit property-run status entries in Kiro metadata | **12** `pbtResults` keys | [`tasks.meta.json`](../.kiro/specs/horror-director/tasks.meta.json) |

The counts above were rechecked directly from the committed records. “82 tasks” means all checked, numbered task and subtask lines in the Horror Director task plan—not 82 top-level features. “39 properties” means the 39 distinct correctness-property definitions in the design. The metadata does **not** contain 39 explicit `pbtResults` entries, so this project does not claim that it does; the full property suite is represented in the committed tests and can be run with `npm test`.

Reproducible checks:

```sh
rg '^\s*- \[x\] [0-9]+(\.[0-9]+)?\b' .kiro/specs/horror-director/tasks.md | wc -l
rg '^### Property [0-9]+:' .kiro/specs/horror-director/design.md
node -e "const m=require('./.kiro/specs/horror-director/tasks.meta.json'); console.log(Object.keys(m.executionHistory).length, Object.keys(m.pbtResults).length)"
```

## Original Kiro work

The Kiro record is requirements-first:

- Product and engineering steering: [`product.md`](../.kiro/steering/product.md), [`tech.md`](../.kiro/steering/tech.md), [`structure.md`](../.kiro/steering/structure.md), [`visual-style.md`](../.kiro/steering/visual-style.md), [`safety-privacy.md`](../.kiro/steering/safety-privacy.md), [`horror-direction.md`](../.kiro/steering/horror-direction.md), and the historical [`chapter-01-beats.md`](../.kiro/steering/chapter-01-beats.md).
- Booth core requirements, design, and task plan: [`requirements.md`](../.kiro/specs/booth-core/requirements.md), [`design.md`](../.kiro/specs/booth-core/design.md), and [`tasks.md`](../.kiro/specs/booth-core/tasks.md).
- Horror Director requirements, design, execution plan, and Kiro execution metadata: [`requirements.md`](../.kiro/specs/horror-director/requirements.md), [`design.md`](../.kiro/specs/horror-director/design.md), [`tasks.md`](../.kiro/specs/horror-director/tasks.md), and [`tasks.meta.json`](../.kiro/specs/horror-director/tasks.meta.json).
- Additional preserved specs: [`filter-engine`](../.kiro/specs/filter-engine/), [`photoditor-looks`](../.kiro/specs/photoditor-looks/), and the design-only [`spirit-compositor`](../.kiro/specs/spirit-compositor/).

The implementation commits matching those records are independently inspectable:

- [`4a6feb1` — Add steering docs](https://github.com/ys3508/smile-for-the-camera/commit/4a6feb1eec0b1b6052d26a85459738eaaaaa7958)
- [`af1ff75` — booth-core: spec](https://github.com/ys3508/smile-for-the-camera/commit/af1ff75fd98f28fbc4adf74464de3f8c7a642570)
- [`c5fb05f` — booth-core: Sweet Side photo booth](https://github.com/ys3508/smile-for-the-camera/commit/c5fb05fe53fbd4af5e8009d45c5725cd4b1c7727)
- [`ce0ee21` — Redesign: steering and spec](https://github.com/ys3508/smile-for-the-camera/commit/ce0ee219203e0d4fb7c7318abd61cbc9f0c26d7b)
- [`9a29f37` — Redesign: landing and booth](https://github.com/ys3508/smile-for-the-camera/commit/9a29f37decf4010cc11f71b2ebedcb6fbe371ea9)
- [`f5109ee` — Redesign: frames, filters, strip and result](https://github.com/ys3508/smile-for-the-camera/commit/f5109ee29a62ab53af29a26da0effa5431126ab6)
- [`987fd70` — horror-director: The Fourth Frame](https://github.com/ys3508/smile-for-the-camera/commit/987fd7083aeb9f0f0e220353c178487418c2d736)

Representative Kiro-produced implementation and tests include the camera/session core ([`src/booth/booth.ts`](../src/booth/booth.ts), [`camera.ts`](../src/booth/camera.ts), [`session.ts`](../src/booth/session.ts), [`strip.ts`](../src/booth/strip.ts), and [`booth.test.ts`](../src/booth/booth.test.ts)); synthesized audio ([`src/audio/synth.ts`](../src/audio/synth.ts)); the original Director reducer/runtime/event catalog ([`src/director/`](../src/director/)); UI foundations ([`Window.tsx`](../src/ui/Window.tsx), [`Stickers.tsx`](../src/ui/Stickers.tsx), [`Tray.tsx`](../src/ui/Tray.tsx)); and architectural/safety checks ([`boundary.test.ts`](../src/boundary.test.ts), [`privacy.test.ts`](../src/privacy.test.ts), [`style-lint.test.ts`](../src/style-lint.test.ts)).

## What remains in the shipped product

The final product still relies directly on Kiro-designed foundations:

- `Booth` owns camera opening, raw frame capture, the 3–2–1 sequence, the four-shot invariant, camera release, printing, and export composition.
- The Kiro-added `runSequence({ upTo: 3 })` seam lets The Other Side take the first three normal photographs while keeping the camera live for one reaction capture.
- `capture({ silent: true })`, synthesized sound, abort/cleanup behavior, and the original “booth must not depend on director” boundary remain useful in the simplified experience.
- The chrome window, photo tray, sticker primitives, theme tokens, and the broad Y2K scrapbook language remain visible throughout the current interface.
- The original Director reducer, runtime, 14-event catalog, properties, and tests remain preserved and runnable as historical architecture. The final Other Side does **not** activate that full historical chapter; it reuses the booth seams and safety ideas in a lightweight presentation-only overlay with a smaller Gentle/Full presentation choice.

The current Horror overlay never enters the camera or export compositor. The four captured images remain the original camera frames; the selected photographic look is applied in the shared post-capture workflow.

## Later Claude Code and Codex work

Attribution is limited to evidence present in the repository:

- [`02b8054` — Photoditor looks, Y2K polish, specs and README](https://github.com/ys3508/smile-for-the-camera/commit/02b8054fb31d651d8b91020fffe13c4e33e71166) contains an explicit `Co-Authored-By: Claude Opus 5.5` trailer. It introduced the Photoditor-based look pipeline and further UI/spec work. Git does not establish a reliable line-by-line split inside that commit, so this document does not invent one.
- [`39f9af0` — Together, Apart](https://github.com/ys3508/smile-for-the-camera/commit/39f9af0b3fdbd9d596ec66200294203d86001e3b) is explicitly identified as Codex-authored in [its implementation record](../.kiro/specs/together-apart/tasks.md). It builds on the existing Kiro booth architecture and preserves the earlier evidence.
- [`c60e6e3` — homepage and session-flow redesign](https://github.com/ys3508/smile-for-the-camera/commit/c60e6e35502c3dc89083820f770ad3fc4e87ef0d) is subsequent Codex work on navigation and shared setup.
- Commits [`6af11b9`](https://github.com/ys3508/smile-for-the-camera/commit/6af11b9), [`bff164b`](https://github.com/ys3508/smile-for-the-camera/commit/bff164b), and [`b69636b`](https://github.com/ys3508/smile-for-the-camera/commit/b69636b) unify the themed booth flows and refine the active presentation-only Horror experience; later commits finish the landing-page polish.

The `.kiro/` directory is therefore preserved evidence, but not every later file inside it was generated by Kiro: the Together, Apart record explicitly says Codex authored that implementation.

## Claims intentionally not made

- No author identities were rewritten, and no retrospective co-author trailer was added to an old commit.
- No Kiro hooks, MCP integration, or custom-agent usage is claimed. The repository contains no committed hook or MCP configuration proving such use. [`docs/idea-backlog.md`](idea-backlog.md) is a planning/backlog document, not execution evidence.
- No claim is made that the full historical two-intensity Director chapter is the current user experience. The current setup reuses the Gentle/Full names for two scale, timing, and sound configurations in a much smaller three-beat overlay; the original Director remains preserved as historical architecture and runnable tests.
