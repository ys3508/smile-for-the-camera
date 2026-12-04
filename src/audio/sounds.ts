export const SOUND_NAMES = [
  'jingle',
  'jingle-flat',
  'jingle-detuned',
  'tick',
  'knock',
  'shutter',
  'silence',
  'stop',
] as const

export type SoundName = (typeof SOUND_NAMES)[number]
