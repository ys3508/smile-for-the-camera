# Filter Engine Tasks

- [x] 1. Refactor the filter registry and shared engine
  - Create `src/booth/filters/` contracts for filter side, immutable parameters, pure pixel renderers, and optional deterministic canvas finalizers.
  - Move the current monolithic filter file into the directory structure without changing serialized IDs for Original, CCD 2003, or ASCII.
  - Implement duplicate-ID validation, ID lookup, ordered side queries, deterministic position hashing, reusable buffers, and intensity mixing.
  - Route live preview, tray thumbnails, and saved-strip rendering through one engine entry point.
  - Keep the engine independent from all Director modules and state.
  - Add `fast-check` and reusable property assertions for determinism, source immutability, output size, and alpha preservation.
  - Add engine tests for intensity `0`, `1`, intermediate mixing, clamping, empty dimensions, and registry ordering.
  - _Requirements: 1, 2, 3, 5, 6, 7, 8_

- [x] 2. Implement the first Sweet filter batch
  - Migrate Original, CCD 2003, and ASCII into individual registry modules.
  - Ensure ASCII uses the shared path, including any deterministic canvas text finalization.
  - Implement Doll Print and Bitmap Angel as Sweet-only modules.
  - Preserve current Original, CCD 2003, and ASCII behavior unless a migration test documents an intentional correction.
  - Add fast-check properties and focused visual-math tests for every filter in this batch.
  - Record 640×480 render timings for the batch.
  - _Requirements: 1, 2, 4, 5, 7, 8_

- [x] 3. Implement the second Sweet filter batch
  - Implement Xerox, Misprint, Manga Scan, and 256 Colors as Sweet-only modules.
  - Use the shared deterministic hash for grain, channel registration, dither, and screen patterns.
  - Verify that none of these filters reads time or changes output between equal calls.
  - Add fast-check properties and focused edge-case tests for every filter.
  - Extend Sweet collection order tests to cover all nine Sweet filters.
  - Record 640×480 render timings and optimize any filter that causes preview backlog.
  - _Requirements: 4, 5, 7, 8_

- [x] 4. Implement the first Other filter batch
  - Implement Porcelain.exe, Pretty Nightmare, and Phantom Vision as Other-only modules.
  - Keep effects non-gory and avoid abrupt full-frame luminance changes.
  - Use deterministic hashes for all texture, edge displacement, and fracture placement.
  - Add fast-check properties and focused visual-math tests for every filter.
  - Add tests proving these definitions do not appear in the Sweet collection.
  - _Requirements: 4, 5, 6, 8_

- [x] 5. Implement the second Other filter batch
  - Implement X-Ray Kiss and Broken Memory as Other-only modules.
  - Make block displacement and missing-row decisions deterministic from coordinates and seed.
  - Verify alpha preservation at displaced and undisplaced pixels.
  - Add fast-check properties and focused tests for both filters.
  - Extend Other collection order tests, leaving the Spirit Film slot ready for task 6.
  - Record 640×480 render timings and verify no stale preview work queues.
  - _Requirements: 4, 5, 6, 7, 8_

- [x] 6. Implement Spirit Film temporal rendering
  - Implement Spirit Film as an Other-only module driven only by explicit seed and quantized phase parameters.
  - Add preview phase scheduling outside the filter without importing or dispatching to the Director.
  - Freeze or persist the capture phase so tray and saved-strip output remain stable.
  - Add fast-check determinism, output-size, and alpha properties with fixed phase and seed.
  - Add tests that allowed phase changes can alter RGB output without changing alpha, dimensions, or source pixels.
  - Verify reduced-motion behavior and confirm there is no flashing or rapid full-frame alternation.
  - _Requirements: 4, 5, 6, 7, 8_

- [x] 7. Build the side-aware selector and intensity UI
  - Replace hard-coded filter label and ordering data with registry queries.
  - Render Sweet and Other collections from side metadata, with Original available in both.
  - Add an accessible intensity control that updates booth filter parameters and clamps to `0..1`.
  - Disable or hide intensity for Original.
  - Preserve radio-group keyboard navigation and mouse-only blur-after-selection behavior.
  - Add UI tests for collection membership, ordering, labels, keyboard selection, mouse blur, and intensity endpoints.
  - Add integration tests showing that preview, tray, and saved strip use the same selected definition and intensity.
  - Confirm selector and filter changes do not touch Director state.
  - _Requirements: 2, 3, 4, 6, 9_
