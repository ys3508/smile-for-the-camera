import { SHOT_COUNT } from './types.ts'
import type { Look } from './looks.ts'
import type { BoothState, CameraErrorKind, FrameId, Img } from './types.ts'

export type Action =
  | { type: 'starting' }
  | { type: 'ready' }
  | { type: 'error'; kind: CameraErrorKind }
  | { type: 'set-frame'; frame: FrameId }
  | { type: 'set-filter'; filter: Look }
  | { type: 'set-filter-amount'; amount: number }
  | { type: 'countdown'; value: 3 | 2 | 1 | null }
  | { type: 'capturing' }
  | { type: 'shot'; bitmap: ImageBitmap }
  | { type: 'load-photos'; bitmaps: readonly ImageBitmap[] }
  | { type: 'replace-photo'; index: number; bitmap: ImageBitmap }
  | { type: 'reorder-photos'; from: number; to: number }
  | { type: 'complete' }
  | { type: 'retake'; index: number }
  | { type: 'set-thumb'; index: number; image: Img }
  | { type: 'set-print'; index: number; image: Img }
  | { type: 'end' }

export const initialState: BoothState = {
  phase: 'idle',
  frame: 'doodle',
  filter: 'none',
  filterAmount: 1,
  shots: [],
  countdown: null,
  retakeIndex: null,
}

function checkIndex(state: BoothState, index: number): void {
  if (!Number.isInteger(index) || index < 0 || index >= state.shots.length) {
    throw new RangeError(`No captured shot at index ${index}`)
  }
}

/** Frame and filter can change before the first shot, and again once all four shots exist. */
function canRestyle(state: BoothState): boolean {
  if (state.phase === 'done') return true
  return state.shots.length === 0 && (state.phase === 'ready' || state.phase === 'idle')
}

/** Pure reducer. The shot list never exceeds SHOT_COUNT and never shrinks. */
export function reduce(state: BoothState, action: Action): BoothState {
  if (state.phase === 'ended') return state
  switch (action.type) {
    case 'starting':
      return { ...state, phase: 'starting', error: undefined }
    case 'ready':
      // Also restores 'ready' after a countdown is interrupted or a capture fails.
      if (state.phase !== 'starting' && state.phase !== 'counting' && state.phase !== 'capturing') return state
      return {
        ...state,
        phase: state.shots.length >= SHOT_COUNT && state.retakeIndex === null ? 'done' : 'ready',
        countdown: null,
      }
    case 'error':
      return { ...state, phase: 'error', countdown: null, error: action.kind }
    case 'set-frame':
      if (!canRestyle(state)) return state
      return { ...state, frame: action.frame }
    case 'set-filter':
      if (!canRestyle(state)) return state
      return { ...state, filter: action.filter }
    case 'set-filter-amount':
      if (!canRestyle(state)) return state
      return { ...state, filterAmount: Math.max(0, Math.min(1, action.amount)) }
    case 'retake':
      if (state.phase !== 'done') return state
      checkIndex(state, action.index)
      return { ...state, phase: 'starting', countdown: null, retakeIndex: action.index, error: undefined }
    case 'countdown':
      if (state.shots.length >= SHOT_COUNT && state.retakeIndex === null) return state
      if (action.value === null) {
        return state.phase === 'counting' ? { ...state, phase: 'ready', countdown: null } : state
      }
      if (state.phase !== 'ready' && state.phase !== 'counting') return state
      return { ...state, phase: 'counting', countdown: action.value }
    case 'capturing':
      if (state.shots.length >= SHOT_COUNT && state.retakeIndex === null) return state
      return { ...state, phase: 'capturing', countdown: null }
    case 'shot': {
      const nextShot = { captured: action.bitmap, thumb: action.bitmap, print: action.bitmap }
      if (state.retakeIndex !== null) {
        const shots = state.shots.map((shot, i) =>
          i === state.retakeIndex ? nextShot : shot,
        )
        return { ...state, shots, countdown: null, retakeIndex: null, phase: 'reviewing' }
      }
      if (state.shots.length >= SHOT_COUNT) return state
      const shots = [
        ...state.shots,
        nextShot,
      ]
      return {
        ...state,
        shots,
        countdown: null,
        phase: shots.length === SHOT_COUNT ? 'reviewing' : 'ready',
      }
    }
    case 'load-photos': {
      if (state.phase !== 'idle' || state.shots.length > 0 || action.bitmaps.length !== SHOT_COUNT) return state
      return {
        ...state,
        phase: 'done',
        shots: action.bitmaps.map((bitmap) => ({ captured: bitmap, thumb: bitmap, print: bitmap })),
      }
    }
    case 'replace-photo': {
      if (state.phase !== 'done') return state
      checkIndex(state, action.index)
      const replacement = { captured: action.bitmap, thumb: action.bitmap, print: action.bitmap }
      return { ...state, shots: state.shots.map((shot, i) => (i === action.index ? replacement : shot)) }
    }
    case 'reorder-photos': {
      if (state.phase !== 'done') return state
      checkIndex(state, action.from)
      checkIndex(state, action.to)
      const shots = [...state.shots]
      const [moved] = shots.splice(action.from, 1)
      shots.splice(action.to, 0, moved!)
      return { ...state, shots }
    }
    case 'complete':
      return state.phase === 'reviewing' ? { ...state, phase: 'done' } : state
    case 'set-thumb':
      checkIndex(state, action.index)
      return {
        ...state,
        shots: state.shots.map((s, i) => (i === action.index ? { ...s, thumb: action.image } : s)),
      }
    case 'set-print':
      checkIndex(state, action.index)
      return {
        ...state,
        shots: state.shots.map((s, i) => (i === action.index ? { ...s, print: action.image } : s)),
      }
    case 'end':
      return { ...state, phase: 'ended', countdown: null, retakeIndex: null }
  }
}
