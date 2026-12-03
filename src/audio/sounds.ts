export const SOUND_NAMES = [
  'jingle',
  'jingle-flat',
  'jingle-detuned',
  'room-tone',
  'drone',
  'tick',
  'knock',
  'shutter',
  'printer-hum',
  'dim-hum',
  'silence',
  'stop',
] as const

export type SoundName = (typeof SOUND_NAMES)[number]
