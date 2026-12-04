# Photoditor Looks Tasks

- [ ] 1. Build the curated `looks.ts` wrapper
  - Define `LookId`, `LookSide`, `CuratedLook`, category, and selection types.
  - Parse `curation/looks.json` outside the vendor directory.
  - Resolve filter IDs through `FILTER_CATALOG` and effect IDs through `EFFECT_DEFINITIONS`.
  - Apply curated label overrides and expose no raw brand-bearing labels to UI callers.
  - Build filter states with `applyPreset` and `buildRecipeLut`.
  - Build effect states from original vendor defaults, changing only amount for intensity.
  - Expose Original, side recommendations, and categories in the exact curated order.
  - Add validation tests for references, uniqueness, labels, recommendations, and ordering.
  - Do not edit any file under `vendor/photoditor`.
  - _Requirements: 1, 2, 3, 4, 8, 9_

- [ ] 2. Switch preview, tray, strip, and download to Photoditor rendering
  - Add a lifecycle-safe wrapper around the vendor WebGL2 `Renderer`.
  - Use one persistent renderer for live preview and serialized managed rendering for thumbnails and strip cells.
  - Replace legacy filter state with `LookSelection` containing ID and intensity.
  - Route preview, captured-photo replay, tray, strip composition, result recomposition, and download through the same look-state builder.
  - Preserve source photos so resizing and frame decoration happen after look rendering.
  - Add WebGL2 capability detection and a 2D Original fallback for every output path.
  - Remove the old custom filter engine, modules, IDs, compatibility exports, tests, and Spirit Film-only plumbing.
  - Add integration tests for rendering parity, intensity endpoints, stale-work cancellation, cleanup, and Original fallback.
  - Verify that the pipeline performs no network request and does not touch Director logic.
  - _Requirements: 1, 4, 5, 6, 7, 9_

- [ ] 3. Replace the selector with the curated category picker
  - Read recommendation labels, recommendation order, category order, and category contents from `looks.ts`.
  - Show Original first on both sides.
  - Show Pretty Picks first for Sweet and Strange Picks first for Other.
  - Keep category tabs, thumbnails, radio semantics, keyboard navigation, mouse blur, and intensity control.
  - Use curated labels for visible text, accessibility names, favorites, and any exported selection data.
  - Show a clear looks-unavailable state when WebGL2 falls back to Original.
  - Update Sweet, Other, result, and picker tests for side-specific curated order and labels.
  - _Requirements: 2, 3, 5, 8, 9_

- [ ] 4. Add credits, license references, and migration documentation
  - Add a user-facing credit for Photoditor Buddy and its MIT license.
  - Link the upstream repository and reference the vendored commit recorded in `vendor/photoditor/NOTICE.md`.
  - Keep the vendor notice and license files unchanged and included in distributions.
  - Document that photos and look rendering stay local and make no network request.
  - Document `curation/looks.json`, label overrides, and how to add or reorder curated looks without editing vendor code.
  - Mark `.kiro/specs/filter-engine` as superseded in project documentation.
  - Add a release checklist item that verifies vendor integrity and brand-safe labels.
  - _Requirements: 1, 3, 6, 10_
