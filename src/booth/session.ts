import { SHOT_COUNT } from './types.ts'
import type { BoothState, CameraErrorKind, FilterId, FrameId, Img } from './types.ts'

export type Action =
  | { type: 'starting' }
  | { type: 'ready' }
  | { type: 'error'; kind: CameraErrorKind }
  | { type: 'set-frame'; frame: FrameId }
  | { type: 'set-filter'; filter: FilterId }
  | { type: 'countdown'; value: 3 | 2 | 1 | null }
  | { type: 'capturing' }
  | { type: 'shot'; bitmap: ImageBitmap }
  | { type: 'set-thumb'; index: number; image: Img }
  | { type: 'set-print'; index: number; image: Img }
  | { type: 'end' }

export const initialState: BoothState = {
  phase: 'idle',
  frame: 'doodle',
  filter: 'soft-glow',
  shots: [],
  countdown: null,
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
      return { ...state, phase: state.shots.length >= SHOT_COUNT ? 'done' : 'ready', countdown: null }
    case 'error':
      return { ...state, phase: 'error', countdown: null, error: action.kind }
    case 'set-frame':
      if (!canRestyle(state)) return state
      return { ...state, frame: action.frame }
    case 'set-filter':
      if (!canRestyle(state)) return state
      return { ...state, filter: action.filter }
    case 'countdown':
      if (state.shots.length >= SHOT_COUNT) return state
      if (action.value === null) {
        return state.phase === 'counting' ? { ...state, phase: 'ready', countdown: null } : state
      }
      if (state.phase !== 'ready' && state.phase !== 'counting') return state
      return { ...state, phase: 'counting', countdown: action.value }
    case 'capturing':
      if (state.shots.length >= SHOT_COUNT) return state
      return { ...state, phase: 'capturing', countdown: null }
    case 'shot': {
      if (state.shots.length >= SHOT_COUNT) return state
      const shots = [
        ...state.shots,
        { captured: action.bitmap, thumb: action.bitmap, print: action.bitmap },
      ]
      return {
        ...state,
        shots,
        countdown: null,
        phase: shots.length === SHOT_COUNT ? 'done' : 'ready',
      }
    }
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
      return { ...state, phase: 'ended', countdown: null }
  }
}
