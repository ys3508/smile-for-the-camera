export type MuteListener = () => void

let muted = false
const listeners = new Set<MuteListener>()

/** In-memory global sound preference. It is deliberately never persisted. */
export const mute = {
  get(): boolean {
    return muted
  },
  set(next: boolean): void {
    if (muted === next) return
    muted = next
    for (const listener of [...listeners]) listener()
  },
  subscribe(listener: MuteListener): () => void {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}
