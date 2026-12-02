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
- Paper grain over everything (subtle SVG noise).
- Halftone dot fields and dither gradients in --ice or --pink-milk, fading to white.
- Low-resolution feel: visible pixels, nearest-neighbour scaling on small graphics, light JPEG-like blockiness.
- Stipple and soft sooty spray for anything dark. Hard-edged black shapes only for bows, hearts and outlines.
- Lots of white space. The page should feel airy, not crowded edge to edge.

## Typography
A scrapbook mixes voices. Use exactly four roles (Google Fonts unless noted):
- Pixel: "DotGothic16". Counters, countdown, labels, date stamp, receipt, address bar.
- Hand: "Yomogi" (fallback "Gaegu"). Sticker captions, booth prompts, scribbled notes. Slightly rotated.
- Outline display: "M PLUS Rounded 1c" 800 with -webkit-text-stroke and no fill. The logo and big headings.
- Old-web serif: Times New Roman (system). Underlined link-style lines such as "CLICK to enter".
Kaomoji are part of the type system. The booth speaks through them: (>ᴗ<) (｡•ᴗ•｡) :3
Small stars and hearts may sit on letters. Mixed English with a little Japanese is welcome.

## Layout
The page is an old desktop turned into a scrapbook, not a web page and not a SaaS screen.
- Elements are overlapping old-OS windows with title bars and tiny buttons: the booth screen (live preview),
  a "tray" window for thumbnails, a notepad window for instructions, a print slot where the strip slides out.
- A fake address bar at the top in outline pixel type.
- Thin --marker connector lines with small square nodes link related elements (preview to tray, tray to slot).
- Lace or doily edges and pixel borders of bows, roses and hearts frame windows and section edges.
- Slight rotations (-2 to 2 degrees) and overlaps. Nothing is perfectly aligned, nothing is chaotic.
- Background: white paper with faint --grey-ink engraved ornaments and soft blossoms in two corners.
- Desktop first. On narrow screens the windows stack.

## Decorations (stickers)
Generic motifs only, drawn in code: bows (pink gingham, black lace), glossy hearts (black, pink), pearl heart,
lilies and cherry blossoms, glossy and crayon-outline stars, dot-matrix angel wings, halo, tiny bat wings,
spider web corner, pixel black cat silhouette, strawberry, button, bandage, lace strip, speech bubble ":3",
hand-drawn eyes with lashes, footprints. Cute Halloween = wings, halo, web and bats in pink and plum-black.

## Photo frames
Replace the earlier frame names with these three:
- Lace & Ribbon: black lace border, pink bows at corners, X-stitch line.
- Angel Bat: dot-matrix wings behind the photo, halo above, a few tiny bats, pixel date stamp.
- Scrapbook: torn paper edge, tape pieces, crayon hearts and stars, one kaomoji caption in Hand type.
Strip: four frames on --paper-warm with grain, date in Pixel type, small logo at the bottom.

## Photo treatment
The Sweet Side: slight overexposure, soft bloom, faint pink tint, early-digital-camera softness.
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
Sticker wobble on hover, windows that can be nudged, bouncy press states at decay 0.
As decay rises motion gets slower and stiffer, then stops. Respect prefers-reduced-motion.
