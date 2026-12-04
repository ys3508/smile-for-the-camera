import { createSynth } from '../audio/synth.ts'
import type { Synth } from '../audio/synth.ts'
import { openCamera, CameraError } from './camera.ts'
import type { CameraHandle, GetUserMedia } from './camera.ts'
import { grabFrame } from './capture.ts'
import { createPrinter } from './printer.ts'
import type { Printer } from './printer.ts'
import { isLook } from './looks.ts'
import type { Look } from './looks.ts'
import { initialState, reduce } from './session.ts'
import type { Action } from './session.ts'
import { readPalette } from './palette.ts'
import type { Palette } from './palette.ts'
import { canvasToPng, composeStrip } from './strip.ts'
import { composeMemory } from './composition.ts'
import type { CompositionOptions } from './composition.ts'
import { COUNT_STEP_MS, FINAL_TRAY_MS, MIN_FADE_GAP_MS } from './timing.ts'
import { FRAME_IDS, SHOT_COUNT } from './types.ts'
import type { BoothState, FrameId, Img, Phase } from './types.ts'

export interface RunOptions {
  /** Total number of shots after which the run stops. 1..4, default 4. */
  upTo?: number
  /** Awaited after the count reaches 1 and before the shutter. Lets a caller hold the count. */
  beforeShutter?: (index: number) => Promise<void>
  /** Milliseconds per 3-2-1 step. Defaults to the classic booth timing. */
  countStepMs?: number
  /** Synchronous presentation hook. It never delays the countdown or capture. */
  onCountdown?: (index: number, value: 3 | 2 | 1) => void
}

export interface CaptureOptions {
  /** Skip the shutter sound. The flash and the onShot event still fire. */
  silent?: boolean
}

export interface Booth {
  readonly state: BoothState
  /** The preview element. The UI mounts it; mirroring is a CSS transform. */
  readonly video: HTMLVideoElement
  readonly synth: Synth
  /** Feeds the strip out of the print slot. Another module can call printer.feed() for extra feeds. */
  readonly printer: Printer
  /** Open the camera. Call from a user gesture. Rejects with CameraError. */
  start(): Promise<void>
  /** Allowed before the first shot and again after the fourth. */
  setFrame(id: FrameId): void
  setFilter(id: Look): void
  setFilterAmount(amount: number): void
  /** Take one shot now, with shutter sound, fade and tray drop. Rejects after end() or after four shots. */
  capture(opts?: CaptureOptions): Promise<ImageBitmap>
  /** Standard flow: 3-2-1 countdown and capture for each remaining shot. */
  runSequence(opts?: RunOptions): Promise<void>
  /** Reopen the camera, count down once, and replace one completed shot. */
  retake(index: number): Promise<void>
  onShot(listener: (index: number, bitmap: ImageBitmap) => void): () => void
  /** Changes only what the tray displays. */
  setThumbnail(index: number, image: Img): void
  /** Changes only what the strip prints. */
  setPrint(index: number, image: Img): void
  loadPhotos(bitmaps: readonly ImageBitmap[]): void
  replacePhoto(index: number, bitmap: ImageBitmap): void
  reorderPhotos(from: number, to: number): void
  /** Compose the four print images into a PNG strip. Requires four shots. */
  buildStrip(): Promise<Blob>
  buildComposition(options: CompositionOptions): Promise<Blob>
  onChange(listener: (state: BoothState) => void): () => void
  /** Fires on every shutter, so the UI can play the soft white fade. */
  onFlash(listener: () => void): () => void
  /** Stops every camera track now, without ending the booth. Idempotent. */
  stopCamera(): void
  /** True from a successful start() until the tracks are stopped. */
  readonly cameraLive: boolean
  /** Stops every camera track and releases resources. Idempotent. */
  end(): void
}

export interface BoothDeps {
  getUserMedia?: GetUserMedia
  synth?: Synth
  createVideo?: () => HTMLVideoElement
  grab?: (video: HTMLVideoElement) => Promise<ImageBitmap>
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>
  palette?: () => Palette
  now?: () => Date
}

function abortError(): Error {
  return new DOMException('Booth ended', 'AbortError')
}

function defaultSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError())
    const t = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(t)
      reject(abortError())
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function defaultVideo(): HTMLVideoElement {
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.autoplay = true
  return v
}

/** Canvas draws with a fallback font if a web font is not loaded yet, so wait briefly for them. */
async function loadFonts(families: string[]): Promise<void> {
  const fonts = (globalThis.document as Document | undefined)?.fonts
  if (!fonts?.load) return
  try {
    await Promise.race([
      Promise.all(families.filter(Boolean).map((f) => fonts.load(`16px ${f}`))),
      new Promise((r) => setTimeout(r, 1500)),
    ])
  } catch {
    /* fall back to whatever font is available */
  }
}

export function createBooth(deps: BoothDeps = {}): Booth {
  const synth = deps.synth ?? createSynth()
  const video = (deps.createVideo ?? defaultVideo)()
  const grab = deps.grab ?? ((v: HTMLVideoElement) => grabFrame(v))
  const sleep = deps.sleep ?? defaultSleep
  let abort = new AbortController()
  const printer = createPrinter({ synth, sleep, signal: () => abort.signal })

  let state = initialState
  let camera: CameraHandle | null = null
  let capturing = false
  let running = false
  const shotListeners = new Set<(i: number, b: ImageBitmap) => void>()
  const changeListeners = new Set<(s: BoothState) => void>()
  const flashListeners = new Set<() => void>()

  // Read through a function so TypeScript does not narrow across awaits.
  const phase = (): Phase => state.phase

  const dispatch = (a: Action) => {
    const next = reduce(state, a) // may throw RangeError before any change
    if (next === state) return
    state = next
    for (const l of [...changeListeners]) l(state)
  }

  const releaseCamera = () => {
    camera?.stop()
    camera = null
    video.pause?.()
    video.srcObject = null
  }

  const onPageHide = () => end()

  function end() {
    if (state.phase === 'ended') return
    abort.abort()
    releaseCamera()
    globalThis.removeEventListener?.('pagehide', onPageHide)
    for (const s of state.shots) s.captured.close?.()
    dispatch({ type: 'end' })
    shotListeners.clear()
    flashListeners.clear()
  }

  const assertLive = () => {
    if (state.phase === 'ended') throw abortError()
  }

  async function capture(opts: CaptureOptions = {}): Promise<ImageBitmap> {
    assertLive()
    const replacing = state.retakeIndex
    if (state.shots.length >= SHOT_COUNT && replacing === null) throw new RangeError('All four shots are taken')
    if (capturing) throw new Error('A capture is already in progress')
    if (!camera || (state.phase !== 'ready' && state.phase !== 'counting')) {
      throw new Error('Camera is not ready')
    }
    capturing = true
    try {
      dispatch({ type: 'capturing' })
      let bitmap: ImageBitmap
      try {
        bitmap = await grab(video)
      } catch (e) {
        dispatch({ type: 'ready' })
        throw e
      }
      if (phase() === 'ended') {
        bitmap.close?.()
        throw abortError()
      }
      const index = replacing ?? state.shots.length
      const replaced = replacing === null ? null : state.shots[replacing]?.captured
      dispatch({ type: 'shot', bitmap })
      if (!opts.silent) synth.shutter()
      for (const l of [...flashListeners]) l()
      // With all four shots taken the camera is no longer needed.
      if (state.shots.length >= SHOT_COUNT) releaseCamera()
      for (const l of [...shotListeners]) {
        try {
          l(index, bitmap)
        } catch (e) {
          console.error(e)
        }
      }
      replaced?.close?.()
      if (phase() === 'reviewing') {
        if (!prefersReducedMotion()) await sleep(FINAL_TRAY_MS, abort.signal)
        if (phase() === 'reviewing') dispatch({ type: 'complete' })
      }
      return bitmap
    } finally {
      capturing = false
    }
  }

  /** Resolves with the promise, or rejects with AbortError as soon as the booth ends. */
  function withAbort(p: Promise<void>): Promise<void> {
    const signal = abort.signal
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortError())
      const onAbort = () => reject(abortError())
      signal.addEventListener('abort', onAbort, { once: true })
      p.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
    })
  }

  async function runSequence(opts: RunOptions = {}): Promise<void> {
    const upTo = opts.upTo ?? SHOT_COUNT
    if (!Number.isInteger(upTo) || upTo < 1 || upTo > SHOT_COUNT) {
      throw new RangeError(`upTo must be an integer from 1 to ${SHOT_COUNT}`)
    }
    assertLive()
    if (running) throw new Error('A sequence is already running')
    running = true
    try {
      while (state.shots.length < upTo) {
        for (const n of [3, 2, 1] as const) {
          dispatch({ type: 'countdown', value: n })
          opts.onCountdown?.(state.shots.length, n)
          await sleep(opts.countStepMs ?? COUNT_STEP_MS, abort.signal)
        }
        if (opts.beforeShutter) await withAbort(opts.beforeShutter(state.shots.length))
        await capture()
        if (state.shots.length < upTo) await sleep(MIN_FADE_GAP_MS, abort.signal)
      }
    } catch (e) {
      if (phase() === 'counting') dispatch({ type: 'ready' })
      throw e
    } finally {
      running = false
    }
  }

  async function connectCamera(): Promise<void> {
    let handle: CameraHandle
    try {
      handle = await openCamera(deps.getUserMedia)
    } catch (e) {
      if (phase() === 'starting') {
        dispatch({ type: 'error', kind: e instanceof CameraError ? e.kind : 'failed' })
      }
      throw e
    }
    if (phase() === 'ended') {
      handle.stop()
      throw abortError()
    }
    camera = handle
    handle.onEnded(() => {
      if (state.phase === 'reviewing' || state.phase === 'done' || state.phase === 'ended') return
      abort.abort()
      releaseCamera()
      dispatch({ type: 'error', kind: 'no-device' })
    })
    globalThis.addEventListener?.('pagehide', onPageHide)
    try {
      video.srcObject = handle.stream
      await video.play()
    } catch (e) {
      releaseCamera()
      if (phase() === 'starting') dispatch({ type: 'error', kind: 'failed' })
      throw new CameraError('failed', e)
    }
    if (phase() === 'ended') {
      releaseCamera()
      throw abortError()
    }
    dispatch({ type: 'ready' })
  }

  async function countAndCapture(): Promise<void> {
    for (const n of [3, 2, 1] as const) {
      dispatch({ type: 'countdown', value: n })
      await sleep(COUNT_STEP_MS, abort.signal)
    }
    await capture()
  }

  async function start(): Promise<void> {
    if (state.phase !== 'idle' && state.phase !== 'error') throw new Error(`Cannot start from ${state.phase}`)
    const resumeRetake = state.retakeIndex !== null
    synth.unlock()
    // A previous failure (for example an unplugged camera) aborted the old controller.
    if (abort.signal.aborted) abort = new AbortController()
    dispatch({ type: 'starting' })
    await connectCamera()
    if (resumeRetake) {
      if (running) throw new Error('A sequence is already running')
      running = true
      try {
        await countAndCapture()
      } catch (e) {
        if (phase() === 'counting') dispatch({ type: 'ready' })
        throw e
      } finally {
        running = false
      }
    }
  }

  async function retake(index: number): Promise<void> {
    assertLive()
    if (!Number.isInteger(index) || index < 0 || index >= state.shots.length) {
      throw new RangeError(`No captured shot at index ${index}`)
    }
    if (state.phase !== 'done') throw new Error(`Cannot retake from ${state.phase}`)
    if (running) throw new Error('A sequence is already running')
    running = true
    synth.unlock()
    dispatch({ type: 'retake', index })
    try {
      await connectCamera()
      await countAndCapture()
    } catch (e) {
      if (phase() === 'counting') dispatch({ type: 'ready' })
      throw e
    } finally {
      running = false
    }
  }

  return {
    get state() {
      return state
    },
    video,
    synth,
    printer,
    start,
    setFrame(id) {
      if (!FRAME_IDS.includes(id)) throw new RangeError(`Unknown frame ${String(id)}`)
      dispatch({ type: 'set-frame', frame: id })
    },
    setFilter(id) {
      if (!isLook(id)) throw new RangeError(`Unknown look ${String(id)}`)
      dispatch({ type: 'set-filter', filter: id })
    },
    setFilterAmount(amount) {
      if (!Number.isFinite(amount)) throw new RangeError('Filter amount must be finite')
      dispatch({ type: 'set-filter-amount', amount })
    },
    capture,
    runSequence,
    retake,
    onShot(l) {
      shotListeners.add(l)
      return () => void shotListeners.delete(l)
    },
    setThumbnail(index, image) {
      dispatch({ type: 'set-thumb', index, image })
    },
    setPrint(index, image) {
      dispatch({ type: 'set-print', index, image })
    },
    loadPhotos(bitmaps) {
      assertLive()
      if (bitmaps.length !== SHOT_COUNT) throw new RangeError(`Choose exactly ${SHOT_COUNT} photos`)
      if (state.phase !== 'idle' || state.shots.length) throw new Error(`Cannot load photos from ${state.phase}`)
      dispatch({ type: 'load-photos', bitmaps })
    },
    replacePhoto(index, bitmap) {
      assertLive()
      if (!Number.isInteger(index) || index < 0 || index >= state.shots.length) {
        throw new RangeError(`No captured shot at index ${index}`)
      }
      const replaced = state.shots[index]?.captured
      dispatch({ type: 'replace-photo', index, bitmap })
      replaced?.close?.()
    },
    reorderPhotos(from, to) {
      assertLive()
      dispatch({ type: 'reorder-photos', from, to })
    },
    async buildStrip() {
      assertLive()
      if (state.shots.length !== SHOT_COUNT) throw new RangeError('The strip needs all four shots')
      const palette = (deps.palette ?? readPalette)()
      await loadFonts([palette.fontPixel, palette.fontHand, palette.fontDisplay])
      assertLive()
      const canvas = composeStrip({
        prints: state.shots.map((x) => x.print),
        frame: state.frame,
        filter: state.filter,
        filterAmount: state.filterAmount,
        date: (deps.now ?? (() => new Date()))(),
        palette,
      })
      try {
        return await canvasToPng(canvas)
      } finally {
        canvas.width = 0
        canvas.height = 0
      }
    },
    async buildComposition(options) {
      assertLive()
      if (state.shots.length !== SHOT_COUNT) throw new RangeError('The composition needs all four photos')
      const palette = (deps.palette ?? readPalette)()
      await loadFonts([palette.fontPixel, palette.fontHand, palette.fontDisplay])
      assertLive()
      const canvas = composeMemory({
        prints: state.shots.map((x) => x.print),
        filter: state.filter,
        filterAmount: state.filterAmount,
        date: (deps.now ?? (() => new Date()))(),
        palette,
        options,
      })
      try {
        return await canvasToPng(canvas)
      } finally {
        canvas.width = 0
        canvas.height = 0
      }
    },
    onChange(l) {
      changeListeners.add(l)
      return () => void changeListeners.delete(l)
    },
    onFlash(l) {
      flashListeners.add(l)
      return () => void flashListeners.delete(l)
    },
    stopCamera: releaseCamera,
    get cameraLive() {
      return camera !== null
    },
    end,
  }
}
