import type { CompositionFrame, Look, LookSide } from '../booth/index.ts'

export type ThemeId = 'sweet' | 'other' | 'christmas' | 'halloween'

export interface WorldConfig {
  theme: ThemeId
  title: string
  shortTitle: string
  status: string
  background: string
  backgroundToken: string
  /** Selected from the first frame on: live preview, tray, customize and the saved PNG. */
  defaultResultLook: Look
  /** 'plain' means no decorative frame; the photos get a solid outline in photoOutlineToken. */
  defaultFrame: CompositionFrame
  photoOutlineToken?: string
  filterSide: LookSide
  horror: boolean
}

export const WORLD_CONFIG: Record<ThemeId, WorldConfig> = {
  sweet: {
    theme: 'sweet',
    title: '♥ THE SWEET SIDE — photo studio.exe',
    shortTitle: 'The Sweet Side',
    status: 'A SOFT PLACE TO KEEP A MOMENT',
    background: '/arts/bg-sweet.webp',
    defaultResultLook: 'filter:retro-digital-cold-ccd',
    defaultFrame: 'doodle',
    filterSide: 'sweet',
    horror: false,
    backgroundToken: '--memory-paper',
  },
  other: {
    theme: 'other',
    title: '◇ THE OTHER SIDE — photo studio.exe',
    shortTitle: 'The Other Side',
    status: 'THE OTHER SIDE IS WATCHING',
    background: '/arts/bg-bitter.webp',
    defaultResultLook: 'filter:vintage-daguerreotype',
    defaultFrame: 'plain',
    photoOutlineToken: '--memory-black',
    filterSide: 'other',
    horror: true,
    backgroundToken: '--memory-white',
  },
  christmas: {
    theme: 'christmas',
    title: '★ CHRISTMAS EDITION — photo studio.exe',
    shortTitle: 'Christmas Edition',
    status: 'A VINTAGE CHRISTMAS KEEPSAKE',
    background: '/arts/christmas-desktop-3344x1882.webp',
    backgroundToken: '--memory-cream',
    defaultResultLook: 'filter:retro-digital-warm-ccd',
    defaultFrame: 'christmas',
    filterSide: 'sweet',
    horror: false,
  },
  halloween: {
    theme: 'halloween',
    title: '☾ HALLOWEEN EDITION — photo studio.exe',
    shortTitle: 'Halloween Edition',
    status: 'A MOONLIT KAWAII KEEPSAKE',
    background: '/arts/halloween-wallpaper-3344x1882.webp',
    backgroundToken: '--memory-night',
    defaultResultLook: 'filter:film-portra-160',
    defaultFrame: 'halloween',
    filterSide: 'other',
    horror: false,
  },
}

export const isSeasonalTheme = (theme: ThemeId) => theme === 'christmas' || theme === 'halloween'
