/**
 * The dark shape that crawls along the window edge. Position comes from the Director's step number.
 * Only a shape: no eyes, mouth or other feature. It is a sibling of the preview wrapper, never over the camera image
 * except at the last step, where it touches the frame edge.
 */
export function BlobOverlay({ step, of }: { step: number; of: number }) {
  if (step <= 0) return null
  const t = Math.min(1, step / Math.max(1, of))
  return (
    <div
      className="blob-overlay"
      data-step={step}
      data-arrived={step >= of ? 'true' : 'false'}
      style={{ '--blob-t': String(t) } as React.CSSProperties}
      aria-hidden="true"
    />
  )
}
