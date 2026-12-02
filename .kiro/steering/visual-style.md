# Visual style

Concept: a sticker photo booth from a 2003 Japanese shopping mall, abandoned for twenty years, still working.
Style: Y2K digital scrapbook, uncanny kawaii, kawaii analog horror. Unsettling, never terrifying.
The cuter it is, the less those things should be happening.

Reference images live in design-references/ and are for mood only. Never copy, trace, embed or commit them.
No existing characters, mascots, brand logos, consoles or product designs. Every motif below is generic and
drawn in CSS, SVG or canvas.

## Palette
Mostly white paper and soft greys, with dusty pink. One hot accent, used rarely.

| Token | Hex | Use |
|---|---|---|
| --paper | #FFFFFF | page background |
| --paper-warm | #F5F3F0 | cards, windows, strip paper |
| --pink-milk | #ECD9E2 | large soft areas, window title bars |
| --pink-dust | #DCCACF | borders, lace, secondary fills |
| --mauve | #BD9CAF | pressed states, shadows on pink |
| --ice | #DAE3E8 | halftone fields, cool highlights |
| --mint | #D3E5E5 | tiny accents only |
| --grey-soft | #CEC6C0 | dividers, dotted lines, disabled |
| --grey-ink | #706763 | secondary text, engraving ornaments |
| --plum-black | #25151D | text, outlines, black bows and hearts |
| --marker | #FF7FC6 | the one hot accent: marker scribbles, connector lines, pixel edges |

No orange, no red, no pure #000. Halloween is expressed in pink, white and plum-black.

## Texture
- Paper grain on the page background and UI surfaces (subtle SVG noise), never over the camera image.
- Halftone dot fields and dither gradients in --ice or --pink-milk, fading to white.
- Low-resolution feel: visible pixels, nearest-neighbour scaling on small graphics, light JPEG-like blockiness.
- Stipple and soft sooty spray for anything dark. Hard-edged black shapes only for bows, hearts and outlines.
- Lots of white space. The page should feel airy, not crowded edge to edge.

## Typography
A scrapbook mixes voices. Use exactly four roles (Google Fonts unless noted):
- Pixel: "DotGothic16". Counters, countdown, labels, date stamp, receipt, address bar.
- Hand: "Yomogi" (fallback "Gaegu"). Sticker captions, booth prompts, scribbled notes. Slightly rotated.
- Display serif: "Playfair Display" italic 800. The logo, polaroid titles and the result headline.
  The outline treatment (-webkit-text-stroke, no fill, with a --pink-milk offset layer) is for the logo only.
  Everywhere else, and on the strip, Display serif is filled. Never outline text under 24px.
- Old-web serif: Times New Roman (system). Underlined link-style lines such as "CLICK to enter".
Kaomoji are part of the type system. The booth speaks through them: (>ᴗ<) (｡•ᴗ•｡) :3
Small stars and hearts may sit on letters. Mixed English with a little Japanese is welcome.

## Layout
The page is an old desktop turned into a scrapbook, not a web page and not a SaaS screen.
- Each screen is one large retro application window with a title bar and window buttons. Everything sits inside it.
- Tilt rule: main application windows are straight. Only polaroids, stickers, tape and at most one small
  decorative window per screen are tilted (-2 to 2 degrees). Nothing is perfectly aligned, nothing is chaotic.
- Lace or doily edges and pixel borders of bows, roses and hearts frame windows and section edges.
- Thin --marker connector lines with small square nodes may link related elements.
- Sticker clusters sit on window corners and overlap the window edge.
- Landing and booth screens fit 1280x720 without scrolling. Desktop first. On narrow screens panels stack.
## Background
A full-page collage behind the window. No blurred gradient blobs anywhere.
- Paper grain, as the page's own background (never an overlay on top of content).
- Halftone dot fields with hard edges, in --ice or --pink-milk.
- A faint repeating lace/doily pattern.
- Engraved ornament line art in --grey-ink, soft blossoms, translucent butterflies.
## Camera image
The camera image (live preview and captured photos) is never affected by UI grain, tint or overlays.
Only the user-selected photo filter touches it. The selected frame is drawn over it, in the outer ring only.
## Decorations (stickers)
Generic motifs only, drawn in code: bows (pink gingham, black lace), glossy hearts (black, pink), pearl heart,
lilies and cherry blossoms, glossy and crayon-outline stars, dot-matrix angel wings, halo, tiny bat wings,
spider web corner, pixel black cat silhouette, strawberry, button, bandage, lace strip, speech bubble ":3",
hand-drawn eyes with lashes, footprints. Cute Halloween = wings, halo, web and bats in pink and plum-black.
Sweet Side only: a cute sheet-ghost sticker with dot eyes and a pink pumpkin. They are stickers, drawn flat and
friendly, and are never used as the shade on The Other Side.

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
The Other Side adds, in this order as --decay rises: desaturation toward warm grey, coarser pixels,
posterization, and pixelated edges traced in --marker around the subject. Mirror symmetry may appear briefly.
## The shade
It is never a face, a figure with features, or a monster.
- In prints: the darkened, blurred copy of the user (see horror-direction) with a sooty, grainy edge.
- On the page: a soft black spray blob with grain, like charcoal dust on pastel paper. It has no eyes.
- Stickers react to it instead of it acting scary: eyes stickers turn toward it, kaomoji change mood.

## Decay
The Other Side is the same scrapbook going wrong, driven by one CSS variable --decay from 0 to 1.
- 0.0 to 0.3: pink drains toward --grey-soft; sparkles slow; one sticker is slightly out of place.
- 0.3 to 0.6: kaomoji shift from (>ᴗ<) to (o_o) to ( . . ); bows droop; eye stickers multiply quietly;
  hand-written captions get scribbled over in --plum-black with --marker stars left on top.
- 0.6 to 1.0: body text blurs until unreadable; windows drift and overlap; dot-matrix wings lose dots;
  halftone dots grow; the address bar text changes; grain and vignette deepen; title bars turn dark plum.
Never switch to red-and-black horror, dripping fonts, skulls, blood or gore. No screamer imagery.

## Motion
- Sticker wobble on hover, bouncy press states at decay 0. Windows may be nudged.
- Slow ambient motion: three to five decorations (butterflies, blossoms, a star) drift or bob on 20-40 s loops.
- As decay rises motion gets slower and stiffer, then stops.
- Respect prefers-reduced-motion: ambient motion, wobble and slide animations are off.
