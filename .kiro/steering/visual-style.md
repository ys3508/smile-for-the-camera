# Visual style

Concept: a sticker photo booth from a 2003 Japanese shopping mall, abandoned for twenty years, still working.
Style: Y2K digital scrapbook, uncanny kawaii, kawaii analog horror. Cute first, then genuinely scary once, never gory.
Cutegore contrast: the cuter the frame, the darker the centre.

Reference images live in design-references/. Use them as style references: match their techniques, density and
layering closely. Never copy, trace, embed or commit them, and never reproduce other people's characters, mascots,
logos, consoles, album art or text from them. That includes Sanrio characters, Miffy, Rilakkuma, anime characters,
game consoles such as the DS, album covers, posters and brand names. Do not rebuild any single reference layout
one to one; each screen combines techniques from at least two references.
No existing characters, mascots, brand logos, consoles or product designs. Every motif below is generic and
drawn in CSS, SVG or canvas.

## Palette
Bubblegum pink against near-black, with static grey. Cute and wrong from the first screen. --signal red is only for UI lies (tracking boxes, crosshairs, REC dot), never blood or gore.

## Texture
- Paper grain on the page background and UI surfaces (subtle SVG noise), never over the Sweet Side camera image.
- Halftone dot fields and dither gradients in --ice or --pink-milk, fading to white.
- Low-resolution feel: visible pixels, nearest-neighbour scaling on small graphics, light JPEG-like blockiness.
- Stipple and soft sooty spray for anything dark. Hard-edged black shapes only for bows, hearts and outlines.
- The page is a full-bleed collage, not white: soft painted washes in --pink-milk, --ice and --mint cover the
  viewport, with faded photo fragments, large hard-edged halftone dot grids, engraved ironwork and key line art,
  pearl chains and sparkles layered on top. White areas larger than 15% of the viewport are not allowed. Inside
  windows, keep content readable with clear spacing.

## Typography
A scrapbook mixes voices. Use exactly four roles (Google Fonts unless noted):
- Pixel: "DotGothic16". Counters, countdown, labels, date stamp, receipt, address bar.
- Hand: "Yomogi" (fallback "Gaegu"). Sticker captions, booth prompts, scribbled notes. Slightly rotated.
- Display serif: "Playfair Display" italic 800. The logo, polaroid titles and the result headline.
  The outline treatment is for the logo and the address bar only.
  Everywhere else, and on the strip, Display serif is filled. Never outline text under 24px.
- Old-web serif: Times New Roman (system). Underlined link-style lines such as "CLICK to enter".
Kaomoji are part of the type system. The booth speaks through them: (>ᴗ<) (｡•ᴗ•｡) :3
Small stars and hearts may sit on letters. Mixed English with a little Japanese is welcome.

## Layout
The page is an old desktop turned into a scrapbook, not a web page and not a SaaS screen.
Density: every screen reads as a layered collage, like the references. Behind the main window at least 4 large
layers are visible around it: faded halftone photo panels, a lace or doily ring, dot-matrix wings, and blossom
branches or engraved ornament line art. The main window takes at most 72% of the viewport width. One small tilted
secondary window overlaps a corner of the main window. Each main window has sticker clusters of 4-7 pieces on at
least three corners, overlapping its edge. A browser-chrome strip (window dots, back and forward arrows, an address
bar in Pixel type) runs across the top of the page.
- The main window is a glossy media-player device: rounded corners, a silver bevel made of --paper and --grey-soft
  gradients, an inner darker content panel, and big round glossy buttons. It sits on a white lace doily that shows
  around its top and left.
- The small tilted secondary window is a Win95-style 'Notepad' window that overlaps the device's top-left corner
  from outside.
- The address bar text is very large (40-48 px), outline only.
- Corner notes use the Hand font in --marker or --pink-dust with a 3 px --paper outline.
- Each screen centers one large retro application window with a title bar and window buttons. Primary content sits
  inside it; the background collage, secondary window, browser-chrome strip and sticker clusters layer around it.
- Tilt rule: main application windows are straight on the front side; on the back side the whole booth is rotated
  180 degrees. Only polaroids, stickers, tape and at most one small decorative window per screen are tilted (-2 to
  2 degrees). Nothing is perfectly aligned, nothing is chaotic.
- Lace or doily edges and pixel borders of bows, roses and hearts frame windows and section edges.
- Thin --marker connector lines with small square nodes may link related elements.
- Sticker clusters sit on window corners and overlap the window edge.
- Landing and booth screens fit 1280x720 without scrolling. Desktop first. On narrow screens panels stack.
## Background
A full-page collage behind the window. No blurred gradient blobs anywhere.
- Paper grain, as the page's own background (never an overlay on top of content).
- Halftone dot fields with hard edges, in --ice or --pink-milk.
- A clearly visible lace/doily pattern and one large doily ring.
- Engraved ornament line art in --grey-ink, soft blossoms, translucent butterflies.

## The back side (Other Side after the Flip)
The back side uses the same layout rotated 180 degrees. Palette swap: window surfaces --plum-black; text and lines
--pink-dust and --grey-soft; title bars --grey-ink; accent --marker. Bows and hearts invert: paper-white ones become
--plum-black with --pink-dust outlines, and plum-black ones become --pink-dust. Lace edges look torn, with regular
gaps. Halftone turns into coarse soot dots. Stickers sag. The Exit button and a small "esc to leave" note are never
rotated and always readable, fixed to the viewport's top-right corner.

## Camera image
The Sweet Side camera image (live preview and captured photos) is never affected by UI grain, tint or overlays.
Only the user-selected photo filter touches it. The selected frame is drawn over it, in the outer ring only.
On the Other Side, from the Flip until shot 4, the live preview and the prints get the Other Side camera look
(desaturated toward warm grey, crushed blacks, coarse pixels, grain, a 1-2 px --marker edge trace) and the double
composited into them. The Sweet Side rule is unchanged.
## Decorations (stickers)
Generic motifs only, drawn in code: bows (pink gingham, black lace), glossy hearts (black, pink), pearl heart,
lilies and cherry blossoms, glossy and crayon-outline stars, dot-matrix angel wings, halo, tiny bat wings,
spider web corner, pixel black cat silhouette, strawberry, button, bandage, lace strip, speech bubble ":3",
hand-drawn eyes with lashes, footprints. Cute Halloween = wings, halo, web and bats in pink and plum-black.
Sweet Side only: a cute sheet-ghost sticker with dot eyes and a pink pumpkin. They are stickers, drawn flat and
friendly, and are never used as the double or the soot blob on The Other Side.

## Photo frames
Four frames. Each has its own palette, texture and decoration placement, not just a different border colour.
Frame palettes apply inside the frame (and the strip) only. The UI keeps the main palette.
Decorations never cover the centre 60% of the photo (the outer 20% ring on every side is theirs).
- Doodle Purikura: dark plum border with hand-drawn marker-pink doodles: hearts, bows, stars, lace scallops,
  small wings, "♡" and a kaomoji.
- Ribbon Scrapbook: pale paper, lace edge, ribbon bow, tape pieces, pressed blossoms, one translucent butterfly,
  a torn-paper corner.
- Digital Diary: early-2000s digital camera screen: silver and ice bezel, pixel icons, battery and REC marks,
  pixel date stamp, a tiny handwritten note.
- Sweet Nightmare: pink and plum checker border, bats, spider-web corner, the cute sheet-ghost and pink pumpkin
  stickers, bows.
Strip: four photos, each with a small shot number (01-04), the date in Pixel type, the logo in filled Display
serif, and a few stickers that match the frame. Paper texture and the frame's palette carry through the whole strip.
## Photo filters
The user picks one. The filter is applied identically to the live preview and the captured pixels, with a
pixel-based path (not only canvas ctx.filter) so Safari matches.
- Soft Glow (default): slight bloom, lifted exposure, faint pink.
- Vintage: warm fade, lowered contrast, light grain, soft vignette.
- B&W: neutral greyscale, slightly raised contrast.
- None.
The Other Side camera look is present from the Flip until shot 4 and follows the rules in Camera image.
## The double and the soot blob
The double is never a drawn monster and never has a face, features or eyes.
- In the live preview and prints, it is composited only from the user's own shot 1, darkened toward --plum-black,
  desaturated, heavily blurred and edged with film grain. It appears behind and over the user's shoulder.
- On the page, the separate soot blob is a soft --plum-black spray shape with grain, like charcoal dust on pastel
  paper. It has no eyes and crawls from the tray to the preview edge in five steps.
- Stickers react to the soot blob instead of the blob acting scary: eye stickers turn toward it and kaomoji change mood.

## Decay
--decay drives the back-side deterioration from 0 to 1 without changing the Sweet Side before the Flip.
- Before the Flip: --decay is 0. Shots 1-2 look exactly like the Sweet Side; shot 3 changes only the timed details
  in the beat sheet.
- At the Flip: the back-side palette appears at once. Bows droop, stickers sag, lace gains regular gaps, and
  halftone fields become coarse soot dots.
- As the double moves closer: body text softens, windows drift slightly, dot-matrix wings lose dots, eye stickers
  multiply quietly, and hand-written captions are scribbled over in --plum-black with --marker stars left on top.
- At the peak: the back side reaches --decay 1. Title bars stay --grey-ink and the Exit controls stay fixed,
  unrotated and readable.
- When the page turns back to the front side, the back-side deterioration ends.
Never switch to red-and-black horror, dripping fonts, skulls, blood or gore. No screamer imagery.

## Motion
- Sticker wobble on hover, bouncy press states at decay 0. Windows may be nudged.
- Slow ambient motion: three to five decorations (butterflies, blossoms, a star) drift or bob on 20-40 s loops.
- As decay rises motion gets slower and stiffer, then stops.
- Respect prefers-reduced-motion: ambient motion, wobble and slide animations are off.
