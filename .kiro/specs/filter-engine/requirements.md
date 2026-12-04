# Filter Engine Requirements

## Goal

Replace the monolithic photo-filter implementation with a registry under `src/booth/filters/`. Each filter lives in one module and exposes metadata plus a deterministic renderer. One shared pipeline must produce the live preview, tray thumbnails, and saved photo strip.

## Terms

- **Filter definition**: A module containing an `id`, user-facing `label`, `side`, and renderer.
- **Side**: `sweet`, `other`, or `both`.
- **Render parameters**: Immutable values supplied by the engine, including intensity and any explicit deterministic seed or phase.
- **Original pixels**: The unfiltered source RGBA array for the current frame or captured photo.
- **Filtered pixels**: The full-strength output produced by a filter renderer before intensity mixing.

## Requirements

### 1. Registry and module contract

1. The filter engine shall store filter implementations under `src/booth/filters/`.
2. Each filter shall live in its own module.
3. Each filter module shall export one definition with a unique `id`, a `label`, a `side` of `sweet`, `other`, or `both`, and a pure render function with this logical signature: source RGBA data, output RGBA data, width, height, and immutable parameters.
4. A renderer shall not mutate its source array.
5. A renderer shall write exactly `width * height * 4` output values and preserve source alpha.
6. The registry shall reject or fail fast on duplicate IDs.
7. Existing IDs for Original, CCD 2003, and ASCII shall remain compatible with the current application state and tests.
8. Filters that require text rendering, such as ASCII, may expose a deterministic canvas drawing hook in the same module. The shared engine shall invoke that hook consistently for every output path.

### 2. One rendering path

1. The same registry definition and engine entry point shall serve the live preview, tray thumbnails, and saved strip.
2. The preview, tray, and strip shall not maintain separate filter algorithms.
3. A captured frame rendered with the same filter, dimensions, and parameters shall have equivalent pixels in the tray and saved strip, apart from intentional resizing and frame decoration.
4. The engine shall preserve the existing behavior for `none`/Original as an identity filter.

### 3. Intensity

1. Every selectable filter shall accept intensity from `0` through `1`.
2. Intensity `0` shall return the original RGB pixels.
3. Intensity `1` shall return the full filtered RGB pixels.
4. Intermediate intensity shall linearly mix original and filtered RGB values.
5. Intensity mixing shall always copy alpha from the original source.
6. Intensity values outside the supported range shall be clamped.

### 4. Collections

1. The Sweet collection shall contain, in its configured UI order: Original, CCD 2003, ASCII, Doll Print, Bitmap Angel, Xerox, Misprint, Manga Scan, and 256 Colors.
2. The Other collection shall contain, in its configured UI order: Original, Porcelain.exe, Pretty Nightmare, Spirit Film, Phantom Vision, X-Ray Kiss, and Broken Memory.
3. Original shall have side `both`.
4. Sweet-only filters shall not appear in the Other selector.
5. Other-only filters shall not appear in the Sweet selector.
6. A registry lookup by ID shall remain independent of selector visibility.

### 5. Determinism and temporal behavior

1. A renderer shall produce byte-for-byte identical output for the same source pixels, dimensions, and parameters.
2. Filter modules shall not call `Math.random`.
3. Noise, displacement, corruption, and dither shall use a deterministic position hash and an explicit seed when needed.
4. Filters other than Spirit Film shall not read clocks, animation timestamps, frame counters, or other changing ambient state.
5. Spirit Film may change over time only through an explicit, quantized `phase` render parameter.
6. Spirit Film shall be deterministic when source pixels, dimensions, seed, phase, and intensity are unchanged.
7. Captured Spirit Film photos shall retain the phase used at capture so tray and strip output remain stable.

### 6. Safety, locality, and ownership

1. All filter code and assets shall run locally in the browser.
2. The filter engine shall make no network request and shall not upload image data.
3. Filters shall not create flashing, strobing, or abrupt full-frame luminance alternation.
4. Filter selection and rendering shall not import, mutate, dispatch to, or otherwise touch the Director state machine.
5. The Director shall not own filter registry state.
6. Filter errors shall fail safely without corrupting the original source pixels.

### 7. Preview performance

1. The live preview shall remain responsive while a filter is selected.
2. The engine shall avoid per-pixel object allocation in render loops.
3. The preview path shall reuse output and scratch buffers when dimensions are unchanged.
4. The engine shall not queue stale preview work when a newer frame is available.
5. Canvas text work, where used, shall occur through the shared render path and shall not create a second preview-only implementation.
6. Performance validation shall cover at least a 640×480 frame and document the measured render cost for each filter.

### 8. Property tests

1. The project shall use `fast-check` for filter property tests.
2. Every filter module shall have a property test proving that the same source and parameters produce the same output.
3. Every filter module shall have a property test proving that output length equals input length.
4. Every filter module shall have a property test proving that each output alpha byte equals the corresponding source alpha byte.
5. Property tests shall cover empty images, narrow images, non-square images, and representative random RGBA arrays.
6. Spirit Film determinism shall be tested with a fixed phase and seed, plus a separate test showing that an allowed phase change can change RGB output without changing alpha or size.

### 9. Selector UI

1. The selector shall read labels and side metadata from the registry rather than maintaining a duplicate label list.
2. The Sweet selector shall show only filters whose side is `sweet` or `both`.
3. The Other selector shall show only filters whose side is `other` or `both`.
4. The selector shall expose an intensity control for the selected filter.
5. Original may disable or hide its intensity control because all intensity values are visually identical.
6. Mouse selection shall preserve the existing blur-after-click behavior so Space returns to shooting; keyboard selection shall retain focus.
7. The selector shall remain keyboard accessible and preserve the current radio-group semantics.
