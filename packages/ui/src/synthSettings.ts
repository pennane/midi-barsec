import { SOUNDS, SynthConfig, Wave, WaveShape } from 'player'

type Filter = SynthConfig['filter']
type Output = SynthConfig['output']
type Players = SynthConfig['players']

/** Without a decay, a note never gets down to its held level */
const SHORTEST_DECAY_SECONDS = 0.05
const DELAY_BETWEEN_PLAYERS_SECONDS = 0.004
const DEFAULT_DETUNE_CENTS = 9
/** The amp wants a much weaker sound than the speakers */
const AMP_INPUT_SHARE = 0.2
const NO_WAVE = 'none'
const NEW_SECOND_WAVE = { semitones: -12, level: 0.5 }

/** `null` when the setting does nothing for the sound */
export type SliderSetting = {
  type: 'slider'
  scale: 'growing' | 'even'
  label: string
  min: number
  max: number
  format: (value: number) => string
  read: (synth: SynthConfig) => number | null
  write: (synth: SynthConfig, value: number) => SynthConfig
}

export type ChoiceSetting = {
  type: 'choice'
  label: string
  options: readonly string[]
  read: (synth: SynthConfig) => string
  write: (synth: SynthConfig, value: string) => SynthConfig
}

export type SynthSetting = SliderSetting | ChoiceSetting

const formatSeconds = (seconds: number): string =>
  seconds < 1 ? `${Math.round(seconds * 1000)} ms` : `${seconds.toFixed(1)} s`
const formatPercentage = (share: number): string =>
  `${Math.round(share * 100)}%`
const formatCents = (cents: number): string => `${Math.round(cents)} cents`
const formatSemitones = (semitones: number): string =>
  semitones > 0 ? `+${semitones}` : String(semitones)
const formatPlain = (value: number): string => String(Number(value.toFixed(1)))

const isSame = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

const nameOf = <Value>(
  presets: Record<string, Value>,
  isMatch: (preset: Value) => boolean
): string =>
  Object.keys(presets).find((name) => isMatch(presets[name])) ?? ''

const SHAPES: Record<string, WaveShape> = {
  sine: 'sine',
  triangle: 'triangle',
  sawtooth: 'sawtooth',
  square: 'square',
  piano: SOUNDS.piano.rich.config.waves[0].shape,
  'electric piano': SOUNDS['electric piano'].rich.config.waves[0].shape
}

const shapeName = ({ shape }: Wave): string =>
  nameOf(SHAPES, (preset) => isSame(preset, shape))

const secondWaveOf = ({ waves }: SynthConfig): Wave | null => waves[1] ?? null

const withSecondWave = (
  synth: SynthConfig,
  change: Partial<Wave>
): SynthConfig => {
  const [first, second] = synth.waves
  return second
    ? { ...synth, waves: [first, { ...second, ...change }] }
    : synth
}

const FILTERS: Record<string, Filter> = {
  none: { type: 'open' },
  steady: { type: 'steady', harmonic: 6, lowestHz: 0 },
  closing: SOUNDS['electric piano'].rich.config.filter,
  opening: SOUNDS.trumpet.rich.config.filter,
  voice: SOUNDS.choir.rich.config.filter,
  saxophone: SOUNDS.saxophone.rich.config.filter
}

const OUTPUTS: Record<string, Output> = {
  off: { type: 'clean' },
  on: SOUNDS['overdriven guitar'].rich.config.output
}

const brightnessOf = (filter: Filter): number | null => {
  switch (filter.type) {
    case 'steady':
      return filter.harmonic
    case 'closing':
    case 'opening':
      return filter.endHarmonic
    default:
      return null
  }
}

const withBrightness = (filter: Filter, brightness: number): Filter => {
  const change = brightness / (brightnessOf(filter) ?? brightness)
  switch (filter.type) {
    case 'steady':
      return {
        ...filter,
        harmonic: brightness,
        lowestHz: filter.lowestHz * change
      }
    case 'closing':
      return {
        ...filter,
        startHarmonic: filter.startHarmonic * change,
        endHarmonic: brightness
      }
    case 'opening':
      return {
        ...filter,
        endHarmonic: brightness,
        lowestEndHz: filter.lowestEndHz * change
      }
    default:
      return filter
  }
}

const movementSecondsOf = (filter: Filter): number | null => {
  if (filter.type === 'closing') return filter.closeSeconds
  if (filter.type === 'opening') return filter.openSeconds
  return null
}

const withMovementSeconds = (filter: Filter, seconds: number): Filter => {
  if (filter.type === 'closing') return { ...filter, closeSeconds: seconds }
  if (filter.type === 'opening') return { ...filter, openSeconds: seconds }
  return filter
}

const detuneOf = (players: Players): number =>
  Math.max(...players.map(({ cents }) => Math.abs(cents)))

/** Evenly from `-cents` to `cents`, and never quite at the same time */
const spreadPlayers = (count: number, cents: number): Players =>
  count === 1
    ? [{ cents: 0, delaySeconds: 0 }]
    : Array.from({ length: count }, (_, i) => ({
        cents: cents * ((2 * i) / (count - 1) - 1),
        delaySeconds: i * DELAY_BETWEEN_PLAYERS_SECONDS
      }))

const withEnvelope = (
  synth: SynthConfig,
  envelope: Partial<SynthConfig['envelope']>
): SynthConfig => ({
  ...synth,
  envelope: { ...synth.envelope, ...envelope }
})

export const SYNTH_SETTINGS: readonly SynthSetting[] = [
  {
    type: 'choice',
    label: 'Wave',
    options: Object.keys(SHAPES),
    read: ({ waves }) => shapeName(waves[0]),
    write: (synth, name) => {
      const [first, ...others] = synth.waves
      return { ...synth, waves: [{ ...first, shape: SHAPES[name] }, ...others] }
    }
  },
  {
    type: 'choice',
    label: 'Second wave',
    options: [NO_WAVE, ...Object.keys(SHAPES)],
    read: (synth) => {
      const second = secondWaveOf(synth)
      return second ? shapeName(second) : NO_WAVE
    },
    write: (synth, name) => {
      const [first] = synth.waves
      if (name === NO_WAVE) return { ...synth, waves: [first] }
      const second = secondWaveOf(synth) ?? NEW_SECOND_WAVE
      return { ...synth, waves: [first, { ...second, shape: SHAPES[name] }] }
    }
  },
  {
    type: 'slider',
    scale: 'even',
    label: 'Its pitch',
    min: -24,
    max: 24,
    format: formatSemitones,
    read: (synth) => secondWaveOf(synth)?.semitones ?? null,
    write: (synth, semitones) => withSecondWave(synth, { semitones })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Its level',
    min: 0.05,
    max: 2,
    format: formatPercentage,
    read: (synth) => secondWaveOf(synth)?.level ?? null,
    write: (synth, level) => withSecondWave(synth, { level })
  },
  {
    type: 'choice',
    label: 'Players',
    options: ['1', '2', '3', '5'],
    read: ({ players }) => String(players.length),
    write: (synth, count) => {
      const { players, gainMultiplier } = synth
      const cents = detuneOf(players) || DEFAULT_DETUNE_CENTS
      return {
        ...synth,
        players: spreadPlayers(Number(count), cents),
        // More players are louder together
        gainMultiplier:
          gainMultiplier * Math.sqrt(players.length / Number(count))
      }
    }
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Detune',
    min: 1,
    max: 60,
    format: formatCents,
    read: ({ players }) => (players.length > 1 ? detuneOf(players) : null),
    write: (synth, cents) => ({
      ...synth,
      players: spreadPlayers(synth.players.length, cents)
    })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Attack',
    min: 0.001,
    max: 2,
    format: formatSeconds,
    read: ({ envelope }) => envelope.attack,
    write: (synth, attack) => withEnvelope(synth, { attack })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Decay',
    min: 0.01,
    max: 3,
    format: formatSeconds,
    read: ({ envelope }) => envelope.decay,
    write: (synth, decay) => withEnvelope(synth, { decay })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Level',
    min: 0.05,
    max: 1,
    format: formatPercentage,
    read: ({ envelope: { decay, sustain } }) =>
      decay > 0 ? sustain.level : 1,
    write: (synth, level) =>
      withEnvelope(synth, {
        decay: Math.max(synth.envelope.decay, SHORTEST_DECAY_SECONDS),
        sustain: { ...synth.envelope.sustain, level }
      })
  },
  {
    type: 'choice',
    label: 'Held notes',
    options: ['stay', 'fade'],
    read: ({ envelope: { sustain } }) =>
      sustain.type === 'hold' ? 'stay' : 'fade',
    write: (synth, choice) => {
      const { level } = synth.envelope.sustain
      return withEnvelope(synth, {
        sustain:
          choice === 'stay'
            ? { type: 'hold', level }
            : { type: 'ring', level, seconds: 3, halvingSemitones: 24 }
      })
    }
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Fade',
    min: 0.1,
    max: 20,
    format: formatSeconds,
    read: ({ envelope: { sustain } }) =>
      sustain.type === 'ring' ? sustain.seconds : null,
    write: (synth, seconds) => {
      const { sustain } = synth.envelope
      if (sustain.type !== 'ring') return synth
      return withEnvelope(synth, { sustain: { ...sustain, seconds } })
    }
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Release',
    min: 0.02,
    max: 5,
    format: formatSeconds,
    read: ({ envelope }) => envelope.release,
    write: (synth, release) => withEnvelope(synth, { release })
  },
  {
    type: 'choice',
    label: 'Filter',
    options: Object.keys(FILTERS),
    read: ({ filter }) =>
      nameOf(FILTERS, (preset) => preset.type === filter.type),
    write: (synth, name) => ({ ...synth, filter: FILTERS[name] })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Brightness',
    min: 1,
    max: 100,
    format: formatPlain,
    read: ({ filter }) => brightnessOf(filter),
    write: (synth, brightness) => ({
      ...synth,
      filter: withBrightness(synth.filter, brightness)
    })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Filter time',
    min: 0.01,
    max: 5,
    format: formatSeconds,
    read: ({ filter }) => movementSecondsOf(filter),
    write: (synth, seconds) => ({
      ...synth,
      filter: withMovementSeconds(synth.filter, seconds)
    })
  },
  {
    type: 'choice',
    label: 'Amp',
    options: Object.keys(OUTPUTS),
    read: ({ output }) =>
      nameOf(OUTPUTS, (preset) => preset.type === output.type),
    write: (synth, name) => {
      const output = OUTPUTS[name]
      if (output.type === synth.output.type) return synth
      const change = output.type === 'amp' ? AMP_INPUT_SHARE : 1 / AMP_INPUT_SHARE
      return { ...synth, output, gainMultiplier: synth.gainMultiplier * change }
    }
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Distortion',
    min: 1,
    max: 100,
    format: formatPlain,
    read: ({ output }) => (output.type === 'amp' ? output.amp.drive : null),
    write: (synth, drive) => {
      const { output } = synth
      if (output.type !== 'amp') return synth
      return { ...synth, output: { ...output, amp: { ...output.amp, drive } } }
    }
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Volume',
    min: 0.05,
    max: 2.5,
    format: formatPercentage,
    read: ({ output, gainMultiplier }) =>
      output.type === 'amp' ? output.amp.volume : gainMultiplier,
    write: (synth, volume) => {
      const { output } = synth
      return output.type === 'amp'
        ? { ...synth, output: { ...output, amp: { ...output.amp, volume } } }
        : { ...synth, gainMultiplier: volume }
    }
  }
]
