# Chapter 01 — The Fourth Frame (beat sheet)

Rule: every shutter brings what is in the photos one step closer to this side.
Tone: unsettling, never terrifying. One quiet peak. Gentle is the default intensity.
Times are targets for the timed fallback; signals may advance a beat earlier.

| t | Phase | --decay | What happens | Sound | Advance when |
|---|---|---|---|---|---|
| 0:00 | CONSENT | 0 | Notice card in the scrapbook style: horror themes, sudden sounds or images, no strobe, the camera may take a photo on its own, photos never leave the device, Esc exits. Intensity toggle, Gentle preselected. | sweet jingle | user enters |
| 0:08 | SWEET | 0 | Booth looks exactly like The Sweet Side. Prompt "Smile for the camera" with kaomoji (>ᴗ<). | jingle | user presses start |
| 0:14 | SWEET | 0 | Shot 1. Normal countdown, fade, thumbnail drops in the tray. | shutter | countdown |
| 0:22 | SWEET | 0.05 | Shot 2. Normal. A chip reads "faces: 1". One note of the jingle is slightly flat. | shutter | countdown |
| 0:30 | UNEASE | 0.2 | Shot 3. Countdown 3-2-1-0 and holds on 0 one beat too long before the shutter. The chip flickers to "faces: 2" for about 400 ms, then back. | music stops, room tone | smile signal, else timer |
| 0:38 | UNEASE | 0.35 | Preview starts to lag (mirror delay ramps 0 to 350 ms). Kaomoji becomes (o_o). | very low drone | timer |
| 0:44 | UNEASE | 0.45 | Thumbnail reveal, one at a time: #1 shows a small shade in the far corner, #2 shows it nearer, #3 shows it right behind the user. Prompt becomes "don't move." | one soft tick per reveal | timer |
| 0:54 | BREACH | 0.6 | The Escape: the shade leaves thumbnail #3 (the thumbnail is now clean) and appears as a sooty blob on the tray window's border. It moves along window edges toward the preview in steps. Eye stickers turn to follow it. Kaomoji becomes ( . . ). | a faint knock per step | blink signal, else a step every ~1.5 s |
| 1:06 | BREACH | 0.75 | The UI lies: "All done! Printing your strip..." with a progress bar. The Mirror: the preview freezes on the user's smile from shot 3 while the user keeps moving. | jingle returns, detuned | timer |
| 1:13 | TAKEN | 0.9 | The blob touches the preview. Preview fades to dark over 200 ms. Silence for a full second. Preview returns live, countdown reads -1, the shutter fires by itself. This is shot 4. | silence, then a plain shutter | timer |
| 1:19 | DEVELOP | 1.0 | Strip slides out and develops top to bottom. Frame 1 far shade, frame 2 nearer, frame 3 right behind in the user's own pose, frame 4 only the user's reaction and nothing behind them. | printer hum | automatic |
| 1:31 | RECEIPT | 1.0 | Receipt prints: Booth No. 4, PARTICIPANTS: 2, PHOTOS TAKEN: 5, "see you again". Buttons: Save strip, Back to the sweet side. Camera tracks stop. | none | user |

Notes
- Thumbnails and prints are separate: after The Escape, thumbnail #3 is clean, while the printed frame 3 keeps the shade.
- Frame 4 has no shade because it is no longer inside the photos.
- Full intensity changes only: slightly faster blob steps and a louder shutter. No noise burst, no screamer.
- Gentle removes the dark fade at 1:13 (preview dims to 50% instead) and keeps all volumes low.
- Exit at any time: stop everything, set --decay to 0, return to The Sweet Side.
