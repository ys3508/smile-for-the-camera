export interface SignalSample {
  /** 0..1 */
  smile: number
  blink: boolean
  facePresent: boolean
}

export type SignalName = 'smile' | 'blink' | 'facePresent'

export interface Signals {
  readonly smile: number
  readonly blink: boolean
  readonly facePresent: boolean
  /** Called when a value changes. Returns a disposer. */
  subscribe(listener: (name: SignalName, value: boolean) => void): () => void
  start(): void
  stop(): void
}
