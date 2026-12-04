# Photoditor Looks Design

## Overview

The application will replace `src/booth/filters/` with a thin Photoditor integration. The integration resolves a curated look ID, builds an unchanged vendor render state, and sends it to the vendor WebGL2 `Renderer`. Preview, tray, strip, and download all use this integration.

`curation/looks.json` controls presentation. `vendor/photoditor` controls rendering algorithms. Neither concern is duplicated in UI components.

## Boundaries

```text
curation/looks.json                 User-facing labels, categories, side order
vendor/photoditor/                  Unchanged MIT rendering implementation
src/booth/looks.ts                  Typed resolver and RenderState builder
src/booth/lookRenderer.ts           Renderer lifecycle and canvas rendering adapter
src/ui/LookPicker.tsx               Side-aware category and look selector
preview / tray / strip / download   Consumers of the same rendering adapter
```

The application must not import internal vendor modules from many UI locations. `looks.ts` and the rendering adapter form the boundary.

## Look identity

```ts
type LookId = 'original' | `filter:${string}` | `effect:${string}`
type LookSide = 'sweet' | 'other'

interface CuratedLook {
  id: LookId
  name: string
  kind: 'original' | 'filter' | 'effect'
  category: string
  vendorFilter?: FilterDefinition
  vendorEffect?: EffectDefinition
}
```

The prefixed IDs match `curation/looks.json` and avoid collisions between filters and effects. Original is synthetic and does not exist in the vendor catalog.

## `looks.ts` wrapper

`looks.ts` imports:

- `FILTER_CATALOG` from the vendor filter catalog
- `EFFECT_DEFINITIONS` and vendor effect defaults
- `applyPreset`
- `buildRecipeLut`
- neutral vendor adjustments
- `curation/looks.json`

It builds immutable maps for filters and effects, validates curation references, applies label overrides, and exposes:

```ts
getLook(id: LookId): CuratedLook
listCategories(side: LookSide): CuratedCategory[]
listRecommended(side: LookSide): CuratedCategory
buildLookState(id: LookId, intensity: number): RenderState | null
```

`buildLookState` returns `null` for Original.

For a filter look:

1. Start with fresh neutral adjustments.
2. Call vendor `applyPreset(neutral, definition.preset, intensity / 100)`.
3. If the definition has a LUT recipe, call vendor `buildRecipeLut`.
4. Set LUT intensity to the same user intensity.
5. Return a state with no effect and no portrait input.

For an effect look:

1. Start with fresh neutral adjustments and no LUT.
2. Build the vendor's default effect settings.
3. Replace only `amount` with the user intensity.
4. Preserve the vendor's default secondary parameter, center, angle, and shape.

No vendor preset, recipe, effect parameter, shader, or algorithm is copied into application code.

## Curation parsing and validation

The wrapper parses `curation/looks.json` once. A build-time/unit validation pass checks:

- every category entry has a valid `filter:` or `effect:` prefix;
- every referenced ID exists in the corresponding vendor catalog;
- category entries are unique;
- recommendation entries resolve;
- each side order references an existing curated category;
- label overrides target real filter IDs;
- required brand-bearing names have overrides.

The side list is assembled as:

1. Original;
2. the side's recommendation group;
3. categories in `sides[side].order`.

A recommendation may repeat a look that also appears in its regular category. The category catalog itself remains unique.

## Label policy

The display-name function is centralized:

```ts
name = curation.labels[vendorFilter.id] ?? vendorFilter.name
```

Effects use their vendor names because the curated data does not override them. UI components receive only `CuratedLook.name`; they never read vendor names directly. Exported selections and accessibility labels use this same value.

A test fixture lists known brand-bearing source names and confirms each resolves to a neutral curated label.

## Rendering adapter

A `LookRenderer` owns one vendor `Renderer` per long-lived canvas. It exposes a small API:

```ts
setSource(source: TextureSource): void
render(lookId: LookId, intensity: number): void
snapshot(): HTMLCanvasElement
isAvailable(): boolean
dispose(): void
```

For Original, the adapter copies the source without a look state. For filter/effect looks, it calls `buildLookState` and passes the result unchanged to `Renderer.render`.

### Preview

The live preview owns a persistent `LookRenderer`. It uploads the newest camera frame, renders the selected look, and drops stale queued work. It does not construct a renderer per animation frame.

### Capture and tray

At capture, the booth stores the source photo plus the selected look ID and intensity. Tray rendering uses the same adapter at thumbnail dimensions. This avoids taking pixels from a CSS-styled preview.

### Strip and download

Strip composition renders each source photo with its captured/current look ID and intensity through the adapter before frame decoration. The result image and download derive from the same composed strip canvas. There is no second CPU approximation.

### Renderer coordination

Preview has a dedicated long-lived renderer. Non-live jobs use a small managed renderer pool or one serialized offscreen renderer so tray and strip jobs do not fight over a WebGL context. Temporary renderers are disposed after a bounded idle period or screen teardown.

## WebGL2 fallback

Renderer construction is wrapped in capability detection and error handling.

```text
WebGL2 available → render selected curated look
WebGL2 unavailable or failed → render Original and expose unavailable status
```

Fallback uses ordinary 2D canvas drawing of the source. The selection state may retain the requested look for display, but the UI must clearly report that Original is being shown. Capture, tray, strip, and download remain operational.

No code path imports the removed custom filters.

## State migration

The booth state changes from legacy `FilterId` to:

```ts
interface LookSelection {
  id: LookId
  intensity: number
}
```

Original is the migration fallback for unknown or removed IDs. Legacy custom IDs are not mapped to approximate vendor looks because that would make existing photos change silently.

Each shot records the look selection used at capture when stable replay is required. Recomposition uses that exact selection.

## Picker design

The picker asks `looks.ts` for side-specific categories. It renders:

- Original first;
- the side recommendation category;
- regular categories in curated order;
- look thumbnails rendered by the same Photoditor adapter;
- one intensity control shared by filters and effects.

The Sweet side naturally begins with Beauty, Korean, Japanese, Pastel, and Pearl families. The Other side begins with Retro Digital, Vintage, Black & White, Glitch & Screen, and Strange.

Radio values are `LookId`; radio names are curated labels. Mouse and keyboard behavior remains consistent with the current selector.

## Privacy

All imports are local. The wrapper does not include fetch, remote LUT resolution, analytics, or upload code. Camera and uploaded image sources are passed directly to local canvases and WebGL textures. Object URLs and media tracks are released on teardown.

## Testing strategy

### Curation tests

- Resolve every category and recommendation entry.
- Confirm category uniqueness and side ordering.
- Confirm Original first.
- Confirm label overrides for known brand-bearing names.

### Wrapper tests

- Filter state calls `applyPreset` with normalized intensity.
- LUT recipes call `buildRecipeLut` and use matching LUT intensity.
- Effects preserve vendor defaults except amount.
- Original returns no vendor state.

### Pipeline tests

- Preview, tray, strip, and download receive the same ID/intensity pair.
- Result recomposition uses the same wrapper.
- No legacy custom filter module is imported.

### Fallback tests

- Renderer construction failure selects the 2D Original path.
- Capture, tray, strip, and download still complete.
- The UI announces look unavailability.

### Integrity tests

- Vendor notice and license remain present.
- Application code never writes to or patches vendor exports.
- No look pipeline source contains network calls.

## Removal plan

After parity and fallback tests pass:

- remove `src/booth/filters/` and its compatibility barrel;
- remove legacy `FilterId`, registry metadata, and custom filter tests;
- remove the custom Spirit Film frame buffer if it is not represented by a curated vendor look;
- update booth, tray, preview, strip, result, and tests to use `LookId` and `LookSelection` only.
