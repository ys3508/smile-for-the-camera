import { useEffect, useRef } from 'react'

/** Mounts the booth's video element. Mirroring is a CSS transform on .preview video. */
export function Preview({ video }: { video: HTMLVideoElement }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = host.current
    if (!el) return
    el.appendChild(video)
    return () => {
      video.remove()
    }
  }, [video])
  return <div className="preview" ref={host} />
}
