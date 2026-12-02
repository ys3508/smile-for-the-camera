import { Blossom, Butterfly, Ornament } from './Stickers.tsx'

/**
 * Full-page collage behind every screen: doily pattern, hard-edged halftone fields, engraved ornaments,
 * blossoms and translucent butterflies. Decorative only, and always behind content (never over the camera image).
 * Four pieces drift or bob slowly (see .ambient-* in layout.css).
 */
export function Collage() {
  return (
    <div className="collage" aria-hidden="true">
      <div className="collage-doily" />
      <div className="collage-halftone ht-a" />
      <div className="collage-halftone ht-b" />
      <Ornament className="orn-a" />
      <Ornament className="orn-b" />
      <Blossom className="bl bl-1 ambient-bob-a" />
      <Blossom className="bl bl-2" />
      <Blossom className="bl bl-3 ambient-bob-b" />
      <Blossom className="bl bl-4" />
      <Butterfly className="bf bf-1 ambient-drift-a" />
      <Butterfly className="bf bf-2 ambient-drift-b" />
      <Butterfly className="bf bf-3" />
    </div>
  )
}
