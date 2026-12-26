import { Theme } from './theme'

/** Instruments take the colors in order, starting over when they run out */
type Palette = { instruments: readonly string[]; drums: string }

const LIGHT_THEME_DRUMS = '#001f4d'

export const PALETTES = {
  blue: {
    dark: { instruments: ['#006aff'], drums: 'white' },
    light: { instruments: ['#006aff'], drums: LIGHT_THEME_DRUMS }
  },
  neon: {
    dark: {
      instruments: [
        '#2f80ff',
        '#ff3d81',
        '#1fe0c4',
        '#ffc933',
        '#a45cff',
        '#ff7a3d',
        '#4cc9ff',
        '#ff6fd8'
      ],
      drums: 'white'
    },
    light: {
      instruments: [
        '#0062ff',
        '#f0105f',
        '#00a58e',
        '#e89b00',
        '#7c2cf0',
        '#f2560d',
        '#0098d9',
        '#dd2fb0'
      ],
      drums: LIGHT_THEME_DRUMS
    }
  }
} as const satisfies Record<string, Record<Theme, Palette>>
