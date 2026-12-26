/** Instruments take the colors in order, starting over when they run out */
type Palette = { instruments: readonly string[]; drums: string }

export const PALETTES = {
  blue: { instruments: ['#006aff'], drums: 'white' },
  neon: {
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
  }
} as const satisfies Record<string, Palette>
