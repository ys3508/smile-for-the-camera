# Tech
Vite + React + TypeScript, static site, no backend, no analytics on image data.
Canvas 2D for compositing and strip export (PNG). Web Audio API synthesizes every sound; no audio files.
State: the Horror Director is a pure reducer (state, input) -> (state, effects). No timers inside the reducer;
a thin runtime schedules effects. Tests: Vitest + fast-check property tests for the reducer.
Optional sensing: @mediapipe/tasks-vision FaceLandmarker behind the `Signals` interface.
Every feature that uses a model must have a timed fallback and the app must be fully playable with the model disabled.
Target: latest Chrome, Safari, Edge on desktop; mobile Safari should not crash.
