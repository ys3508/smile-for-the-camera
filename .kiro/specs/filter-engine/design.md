# Filter Engine Design

## Overview

The refactor moves `src/booth/filters.ts` into a `src/booth/filters/` directory. A typed registry owns filter metadata, while one engine owns buffer management, intensity mixing, and optional canvas finalization. Preview, tray, and strip code call that same engine.

The Director remains outside this dependency graph.

## Proposed structure

```text
src/booth/filters/
  index.ts                 # public exports
  types.ts                 # registry and render contracts
  registry.ts              # definitions, ordering, side queries
  engine.ts                # shared render pipeline and intensity mixing
  hash.ts                  # deterministic position hash
  original.ts
  ccd-2003.ts
  ascii.ts
  doll-print.ts
  bitmap-angel.ts
  xerox.ts
  misprint.ts
  manga-scan.ts
  colors-256.ts
  porcelain-exe.ts
  pretty-nightmare.ts
  spirit-film.ts
  phantom-vision.ts
  xray-kiss.ts
  broken-memory.ts
  __tests__/
    properties.ts          # reusable fast-check assertions
    *.test.ts              # one test file per filter or cohesive batch
```

`src/booth/index.ts` continues to re-export the public filter API so current consumers do not need to know the directory layout.

## Core contracts

```ts
type FilterSide = 'sweet' | 'other' | 'both'

interface FilterParams {
  intensity: number
  seed: number
  phase?: number
}

type PixelRenderer = (
  src: Uint8ClampedArray,
  out: Uint8ClampedArray,
  width: number,
  height: number,
  params: Readonly<FilterParams>,
) => void

interface FilterDefinition {
  id: FilterId
  label: string
  side: FilterSide
  render: PixelRenderer
  drawCanvas?: CanvasFinalizer
}
```

`render` is pure with respect to its arguments and environment. It never mutates `src`, reads a clock, calls `Math.random`, or accesses application state. It writes RGB and copies alpha.

`drawCanvas` is optional and intended only for deterministic text or vector output such as ASCII. It receives the rendered pixels and immutable parameters. The engine invokes it after pixel rendering for preview, tray, and strip alike. If ASCII can use a bundled bitmap glyph table instead, it may remain entirely inside `render` and omit this hook.

## Registry

`registry.ts` constructs a read-only map and ordered side collections from definitions. Registry construction checks duplicate IDs. Side collection functions preserve configured order and return definitions whose side matches the requested side or is `both`.

Existing IDs remain stable:

- Original: `none`
- CCD 2003: `digicam`
- ASCII: `ascii`

New IDs use lower-case kebab case. `FilterId` remains the serialized state type.

## Shared render pipeline

`engine.ts` exposes one operation used by all image destinations:

1. Validate dimensions and array lengths.
2. Clamp intensity to `0..1`.
3. Acquire a reusable full-strength scratch buffer for the dimensions.
4. Call the selected definition's `render(src, scratch, width, height, params)`.
5. Mix RGB from `src` and `scratch` into `out` using intensity.
6. Copy source alpha into `out` without interpolation.
7. Put `out` on the target canvas.
8. Invoke an optional deterministic canvas finalizer.

The identity filter copies `src` to the full-strength buffer. The engine may short-circuit intensity `0`, but the observable result must be the same as normal mixing.

Preview, tray, and strip adapters provide dimensions and parameters, then call this operation. They do not contain filter-specific branches.

## Buffer and performance strategy

The preview adapter keeps source, output, and scratch arrays keyed by dimensions. It reuses them until dimensions change. Render loops operate on numeric indices and avoid allocating arrays or objects per pixel.

Preview scheduling keeps at most one pending frame. If another camera frame arrives while work is pending, the stale frame is replaced rather than queued. Captured-photo rendering may run at full output size because it is not continuous.

Performance checks record render duration at 640×480 for every filter. The implementation should preserve the current preview cadence and flag filters that exceed a 33 ms frame budget on the supported development baseline.

## Deterministic noise

`hash.ts` exposes a stable integer hash based on `x`, `y`, and `seed`. Filters derive channel noise, block offsets, and dither thresholds from that hash. No filter calls `Math.random`.

Hash inputs must be based on output coordinates, not iteration timing, so resized tray and strip renders are deterministic for their dimensions.

## Spirit Film

Spirit Film is the only temporal filter. Its changing state is represented by an explicit quantized `phase` parameter. The preview controller may advance phase at a slow documented cadence. The filter does not read time directly.

At capture, the booth stores or derives a stable phase and seed for that shot. Tray and strip rendering reuse those values. This keeps captured output stable while allowing the live preview to evolve.

## Collection design

| Filter | ID | Side | Rendering direction |
|---|---|---|---|
| Original | `none` | both | Identity copy |
| CCD 2003 | `digicam` | sweet | Direct flash, cool shadows, color noise, date stamp |
| ASCII | `ascii` | sweet | Normalized character-art rendering |
| Doll Print | `doll-print` | sweet | Soft doll-like tonal compression and controlled highlights |
| Bitmap Angel | `bitmap-angel` | sweet | Cool pearlescent bitmap treatment and deterministic dither |
| Xerox | `xerox` | sweet | High-contrast photocopy threshold and paper texture |
| Misprint | `misprint` | sweet | Small deterministic channel and registration offsets |
| Manga Scan | `manga-scan` | sweet | Ink edges, grayscale tones, and screen pattern |
| 256 Colors | `colors-256` | sweet | Fixed palette quantization with deterministic dither |
| Porcelain.exe | `porcelain-exe` | other | Pale compressed tones with fine deterministic fracture lines |
| Pretty Nightmare | `pretty-nightmare` | other | Pink/plum tonal inversion without gore or flashing |
| Spirit Film | `spirit-film` | other | Phase-driven spectral persistence |
| Phantom Vision | `phantom-vision` | other | Soft spectral edge separation |
| X-Ray Kiss | `xray-kiss` | other | Controlled luminance inversion and cool highlights |
| Broken Memory | `broken-memory` | other | Deterministic block displacement and missing-row artifacts |

All effects preserve alpha and avoid rapid full-frame luminance changes.

## Selector UI

The selector receives `side` and asks the registry for its ordered collection. Button labels come from definitions. The current radio-group keyboard behavior remains.

An intensity control writes a filter parameter owned by booth UI state, not Director state. The selected ID remains booth filter state. Mouse clicks blur the clicked radio after selection; keyboard activation does not.

Original appears in both collections. Its intensity control is disabled or omitted.

## Testing

A reusable fast-check helper runs against every definition:

- Clone random source bytes and render twice with equal parameters; outputs must match.
- Assert source bytes were not mutated.
- Assert output and source lengths match.
- Assert every fourth byte is unchanged.
- Run edge dimensions, including zero-size and non-square images.

Additional example tests cover intensity endpoints, side ordering, duplicate ID rejection, canvas finalization, and Spirit Film phase behavior.

Integration tests verify that preview, tray, and strip adapters resolve the same definition and that selectors expose only the correct side collection.

## Migration

1. Introduce contracts, registry, engine, and compatibility exports.
2. Move existing Original, CCD 2003, and ASCII behavior into modules.
3. Route all current preview, tray, and strip calls through the engine.
4. Add new filters in batches with property tests.
5. Replace hard-coded selector IDs and labels with registry queries.
6. Remove the old monolithic implementation only after parity tests pass.
