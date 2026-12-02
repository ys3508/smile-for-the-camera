# Structure
src/booth       camera access, countdown, capture, strip layout, frames. Knows nothing about horror.
src/director    machine.ts (reducer), timeline.ts (Chapter 01 beats), registry.ts, events/*.event.ts
src/compositor  shade.ts (derives "the other participant" from the user's own frame 1), develop.ts, receipt.ts
src/signals     Signals interface; timed.ts fallback; face.ts optional
src/audio       synth.ts
src/ui          React components. UI subscribes to director effects; it never decides story logic.
Rules: booth must not import from director. The Sweet Side runs with the director never started.
Each horror event is one file in src/director/events exporting {id, phase, intensity, sudden, run}.
docs/EVENTS.md is a generated catalog of events; do not edit by hand.
