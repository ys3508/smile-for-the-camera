# Photoditor Looks Requirements

## Status

This specification supersedes `.kiro/specs/filter-engine`. New look work follows this specification. The custom filter engine and its old filters will be removed rather than extended.

## Goal

Use the MIT-licensed Photoditor Buddy core copied unchanged under `vendor/photoditor` to render every selectable look. The same selected look and intensity must produce the live preview, tray thumbnails, saved strip, and downloaded image. User-facing categories, labels, recommendations, and per-side ordering come only from `curation/looks.json`.

## Terms

- **Look**: Either a Photoditor Buddy filter preset (`filter:<id>`), a Photoditor Buddy creative effect (`effect:<id>`), or the synthetic `original` look.
- **Curation**: `curation/looks.json`, which defines display labels, categories, recommendations, and Sweet/Other ordering without changing vendor algorithms.
- **Original**: The unmodified source image and the mandatory fallback when WebGL2 is unavailable.
- **Side**: `sweet` or `other`.

## Requirements

### 1. Vendor integrity and ownership

1. The application shall use Photoditor Buddy code from `vendor/photoditor` for look rendering.
2. Files under `vendor/photoditor` shall never be edited.
3. The application shall use the vendor `Renderer` with WebGL2, `FILTER_CATALOG`, `applyPreset`, `buildRecipeLut`, and `EFFECT_DEFINITIONS` without rewriting their algorithms.
4. Application-specific behavior shall live outside the vendor directory.
5. The old custom filter modules and registry shall be removed once migration is complete.
6. No removed custom filter shall remain as a hidden rendering fallback.

### 2. Curated look model

1. `curation/looks.json` shall be the only source of user-facing category names, side ordering, recommendation ordering, and label overrides.
2. The application shall resolve every `filter:<id>` entry against `FILTER_CATALOG` and every `effect:<id>` entry against `EFFECT_DEFINITIONS`.
3. The application shall add Original as the first look for both sides.
4. Sweet shall show its recommended collection first, using `sides.sweet.recommendedLabel` and `sides.sweet.recommended`.
5. Sweet categories shall follow `sides.sweet.order`, which prioritizes pretty looks.
6. Other shall show its recommended collection first, using `sides.other.recommendedLabel` and `sides.other.recommended`.
7. Other categories shall follow `sides.other.order`, which prioritizes retro and strange looks.
8. Within a category, looks shall follow the order in `categories[category]`.
9. A curation entry that cannot be resolved shall fail a validation test and shall not silently select a different look.
10. Every vendor filter and effect intended for the app shall appear exactly once in the curated category lists, apart from deliberate repetition in a side recommendation list.

### 3. Labels and brand safety

1. The UI shall never display vendor filter names directly when a `labels` override exists.
2. The UI shall display `labels[id]` for overridden filter IDs and the unchanged vendor name only when no override is required.
3. User-facing labels shall not contain camera, film-stock, entertainment, or other brand names.
4. The UI shall use curated labels consistently in the picker, selected-look display, accessibility names, favorites, and exports.
5. Internal vendor IDs may retain their original values and shall not be shown as labels.

### 4. Rendering parity

1. One application wrapper shall translate a look ID and intensity into a vendor `RenderState`.
2. Filter looks shall use `applyPreset` and `buildRecipeLut` when the vendor definition includes a LUT recipe.
3. Effect looks shall use the vendor effect definition and its original default secondary parameters; the user intensity controls effect amount.
4. The same wrapper shall render the live preview, tray, strip cells, and downloadable result.
5. Given the same source pixels, look, intensity, dimensions, and effect parameters, tray and strip rendering shall match the preview apart from intentional resizing and frame decoration.
6. The downloaded strip shall use the same rendered photo pixels shown in the result view.
7. Original shall bypass all filter presets, LUTs, and effects.
8. Intensity shall range from 0 to 100. Intensity 0 shall be visually Original, and intensity 100 shall apply the full vendor look.
9. Switching between preview, tray, result, and download shall not substitute a similarly named look.

### 5. WebGL2 fallback

1. The application shall detect whether the vendor WebGL2 `Renderer` can be created.
2. If WebGL2 is unavailable or renderer initialization fails, photo rendering shall fall back to Original.
3. The fallback shall keep camera capture, tray display, strip creation, and download usable.
4. The fallback shall not invoke the removed custom filter engine.
5. The UI shall communicate that looks are unavailable without presenting a broken selected state.
6. Renderer failures after startup shall fail the current render safely and preserve the unmodified source photo.

### 6. Privacy and locality

1. All look rendering shall happen locally in the browser.
2. The application shall not send photos, camera frames, look selections, or curation data over the network.
3. Upload and camera sources shall remain local and shall be released when no longer needed.
4. Vendor look assets and curation data shall be bundled locally.
5. The look pipeline shall not add analytics, remote LUT loading, remote presets, or API calls.

### 7. Performance and lifecycle

1. Live preview shall use a persistent renderer rather than constructing a WebGL context per frame.
2. Thumbnail generation shall not block live preview rendering.
3. Tray and strip rendering shall release temporary GPU and canvas resources after use.
4. Renderer instances, camera resources, textures, object URLs, and animation frames shall be disposed during teardown.
5. A stale asynchronous render shall not replace a newer selected look.
6. The selected look and intensity shall remain stable through capture and result recomposition.

### 8. Picker behavior

1. The picker shall show the side recommendation group before regular categories.
2. Category tabs and look labels shall come from curation, not hard-coded UI arrays.
3. Original shall always be available first and shall reset rendering.
4. Filter and effect looks shall share one selection model.
5. The picker shall preserve radio-group semantics, keyboard navigation, mouse blur behavior, thumbnails, and intensity control.
6. Accessibility names shall equal the curated display labels.
7. Sweet and Other may expose different orderings without duplicating look definitions.

### 9. Validation and tests

1. Tests shall verify that all curation references resolve to a vendor filter or effect.
2. Tests shall verify the Sweet and Other recommendation labels and category order.
3. Tests shall verify that curated labels replace known brand-bearing vendor names.
4. Tests shall verify Original-first behavior for both sides.
5. Tests shall verify that preview, tray, strip, and download call the same look wrapper with the same ID and intensity.
6. Tests shall verify intensity endpoints for a preset look, a LUT look, and an effect look.
7. Tests shall verify WebGL2 failure falls back to Original without calling the old filter engine.
8. Tests shall verify that no application module mutates or patches files or exports under `vendor/photoditor`.
9. Tests shall verify that the active look pipeline makes no network request.

### 10. Credits and licensing

1. The repository shall retain `vendor/photoditor/NOTICE.md` and the vendor MIT license unchanged.
2. User-facing project credits shall identify Photoditor Buddy as MIT-licensed third-party software.
3. Credits shall link to the upstream project and identify the vendored commit recorded in the notice.
4. Credits shall distinguish third-party rendering code from this project's UI, curation, and integration work.
