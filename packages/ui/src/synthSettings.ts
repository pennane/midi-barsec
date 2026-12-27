import { Envelope, SynthConfig, Wave, WaveShape } from 'player'
import { SOUNDS } from './builtInSounds'

type Filter = SynthConfig['filter']
type Output = SynthConfig['output']
type Players = SynthConfig['players']

/** Without a decay, a note never gets down to its held level */
const SHORTEST_DECAY_SECONDS = 0.05
const DELAY_BETWEEN_PLAYERS_SECONDS = 0.004
const DEFAULT_DETUNE_CENTS = 9
const LOUDEST_BREATH = 0.3
const LONGEST_FADE_SECONDS = 20
const BRIGHTEST = 100
/** Puts the brightness of a body filter on the same scale as the others */
const BODY_HZ_PER_BRIGHTNESS = 250
/** The amp wants a much weaker sound than the speakers */
const AMP_INPUT_SHARE = 0.2
export const MAX_WAVES = 4
const NEW_WAVE: Wave = {
  shape: 'sine',
  semitones: -12,
  level: 0.5,
  envelope: { type: 'shared' }
}

/** `null` when the setting does nothing for the sound */
export type SliderSetting<Target> = {
  type: 'slider'
  scale: 'growing' | 'even'
  label: string
  min: number
  max: number
  format: (value: number) => string
  read: (target: Target) => number | null
  write: (target: Target, value: number) => Target
}

export type ChoiceSetting<Target> = {
  type: 'choice'
  label: string
  options: readonly string[]
  read: (target: Target) => string
  write: (target: Target, value: string) => Target
}

export type Setting<Target> = SliderSetting<Target> | ChoiceSetting<Target>

/** The same setting, for something that contains the target */
export const settingInside = <Whole, Part>(
  setting: Setting<Part>,
  partOf: (whole: Whole) => Part,
  withPart: (whole: Whole, part: Part) => Whole
): Setting<Whole> =>
  setting.type === 'slider'
    ? {
        ...setting,
        read: (whole: Whole) => setting.read(partOf(whole)),
        write: (whole: Whole, value: number) =>
          withPart(whole, setting.write(partOf(whole), value))
      }
    : {
        ...setting,
        read: (whole: Whole) => setting.read(partOf(whole)),
        write: (whole: Whole, value: string) =>
          withPart(whole, setting.write(partOf(whole), value))
      }

/** The slider's end can be slightly off after its math */
const isEndless = (fadeSeconds: number): boolean =>
  fadeSeconds > LONGEST_FADE_SECONDS * 0.99

const formatSeconds = (seconds: number): string =>
  seconds < 1 ? `${Math.round(seconds * 1000)} ms` : `${seconds.toFixed(1)} s`
const formatPercentage = (share: number): string =>
  `${Math.round(share * 100)}%`
const formatFade = (seconds: number): string =>
  isEndless(seconds) ? 'never' : formatSeconds(seconds)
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
  'electric piano': SOUNDS['electric piano'].rich.config.waves[0].shape,
  'nylon string': SOUNDS['nylon guitar'].rich.config.waves[0].shape,
  'steel string': SOUNDS.guitar.rich.config.waves[0].shape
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

const withOutput = (synth: SynthConfig, output: Output): SynthConfig => {
  if (output.type === synth.output.type) return synth
  const change = output.type === 'amp' ? AMP_INPUT_SHARE : 1 / AMP_INPUT_SHARE
  return { ...synth, output, gainMultiplier: synth.gainMultiplier * change }
}

const brightnessOf = (filter: Filter): number | null => {
  switch (filter.type) {
    case 'open':
      return BRIGHTEST
    case 'body':
      return filter.highCutHz / BODY_HZ_PER_BRIGHTNESS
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
    case 'open':
      return brightness < BRIGHTEST
        ? { type: 'steady', harmonic: brightness, lowestHz: 0 }
        : filter
    case 'body':
      return { ...filter, highCutHz: brightness * BODY_HZ_PER_BRIGHTNESS }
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

const SHAPE_SETTING: Setting<Wave> = {
  type: 'choice',
  label: 'Wave',
  options: Object.keys(SHAPES),
  read: ({ shape }) => nameOf(SHAPES, (preset) => isSame(preset, shape)),
  write: (wave, name) => ({ ...wave, shape: SHAPES[name] })
}

/** The first wave needs no more, the others are compared to it */
export const FIRST_WAVE_SETTINGS: readonly Setting<Wave>[] = [SHAPE_SETTING]

export const ENVELOPE_SETTINGS: readonly Setting<Envelope>[] = [
  {
    type: 'slider',
    scale: 'growing',
    label: 'Attack',
    min: 0.001,
    max: 2,
    format: formatSeconds,
    read: ({ attack }) => attack,
    write: (envelope, attack) => ({ ...envelope, attack })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Decay',
    min: 0.01,
    max: 3,
    format: formatSeconds,
    read: ({ decay }) => decay,
    write: (envelope, decay) => ({ ...envelope, decay })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Held level',
    min: 0.01,
    max: 1,
    format: formatPercentage,
    read: ({ decay, sustain }) => (decay > 0 ? sustain.level : 1),
    write: (envelope, level) => ({
      ...envelope,
      decay: envelope.decay || SHORTEST_DECAY_SECONDS,
      sustain: { ...envelope.sustain, level }
    })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Fade',
    min: 0.1,
    max: LONGEST_FADE_SECONDS,
    format: formatFade,
    read: ({ sustain }) =>
      sustain.type === 'ring' ? sustain.seconds : LONGEST_FADE_SECONDS,
    write: (envelope, seconds) => {
      const { sustain } = envelope
      const { level } = sustain
      if (isEndless(seconds)) {
        return { ...envelope, sustain: { type: 'hold', level } }
      }
      const halvingSemitones =
        sustain.type === 'ring' ? sustain.halvingSemitones : 24
      return {
        ...envelope,
        sustain: { type: 'ring', level, seconds, halvingSemitones }
      }
    }
  }
]

const EXTRA_WAVE_SETTINGS: readonly Setting<Wave>[] = [
  SHAPE_SETTING,
  {
    type: 'slider',
    scale: 'even',
    label: 'Pitch',
    min: -36,
    max: 36,
    format: formatSemitones,
    read: ({ semitones }) => semitones,
    write: (wave, semitones) => ({ ...wave, semitones })
  },
  {
    type: 'slider',
    scale: 'growing',
    label: 'Level',
    min: 0.05,
    max: 2,
    format: formatPercentage,
    read: ({ level }) => level,
    write: (wave, level) => ({ ...wave, level })
  }
]

const envelopeChoice = (shared: Envelope): Setting<Wave> => ({
  type: 'choice',
  label: 'Envelope',
  options: ['shared', 'own'],
  read: ({ envelope }) => envelope.type,
  write: (wave, choice) => ({
    ...wave,
    envelope:
      choice === 'own'
        ? {
            type: 'own',
            envelope: {
              attack: shared.attack,
              decay: shared.decay,
              sustain: shared.sustain
            }
          }
        : { type: 'shared' }
  })
})

const ownEnvelopeSettings = (own: Envelope): readonly Setting<Wave>[] =>
  ENVELOPE_SETTINGS.map((setting) =>
    settingInside(
      setting,
      ({ envelope }) => (envelope.type === 'own' ? envelope.envelope : own),
      (wave, envelope) => ({ ...wave, envelope: { type: 'own', envelope } })
    )
  )

/** An own envelope starts as a copy of the shared one */
export const extraWaveSettings = (
  { envelope }: Wave,
  shared: Envelope
): readonly Setting<Wave>[] => [
  ...EXTRA_WAVE_SETTINGS,
  envelopeChoice(shared),
  ...(envelope.type === 'own' ? ownEnvelopeSettings(envelope.envelope) : [])
]

export const settingOfWave = (
  setting: Setting<Wave>,
  index: number
): Setting<SynthConfig> =>
  settingInside(
    setting,
    ({ waves }) => waves[index],
    (synth, wave) => ({
      ...synth,
      waves: synth.waves.map((other, i) => (i === index ? wave : other))
    })
  )

export const addWave = (synth: SynthConfig): SynthConfig => ({
  ...synth,
  waves: [...synth.waves, NEW_WAVE]
})

export const removeWave = (synth: SynthConfig, index: number): SynthConfig => ({
  ...synth,
  waves: synth.waves.filter((_, i) => i !== index)
})

export const SYNTH_SETTINGS: readonly Setting<SynthConfig>[] = [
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
  ...ENVELOPE_SETTINGS.map((setting) =>
    settingInside<SynthConfig, Envelope>(
      setting,
      ({ envelope }) => envelope,
      (synth, envelope) => ({
        ...synth,
        envelope: { ...synth.envelope, ...envelope }
      })
    )
  ),
  {
    type: 'slider',
    scale: 'growing',
    label: 'Release',
    min: 0.02,
    max: 5,
    format: formatSeconds,
    read: ({ envelope }) => envelope.release,
    write: (synth, release) => ({
      ...synth,
      envelope: { ...synth.envelope, release }
    })
  },
  {
    type: 'slider',
    scale: 'even',
    label: 'Vibrato',
    min: 0,
    max: 50,
    format: formatCents,
    read: ({ vibrato }) => (vibrato.type === 'delayed' ? vibrato.cents : 0),
    write: (synth, cents) => ({
      ...synth,
      vibrato: cents > 0 ? { type: 'delayed', cents } : { type: 'none' }
    })
  },
  {
    type: 'slider',
    scale: 'even',
    label: 'Breath',
    min: 0,
    max: 100,
    format: (percentage) => `${Math.round(percentage)}%`,
    read: ({ breath }) =>
      breath.type === 'noise' ? (breath.level / LOUDEST_BREATH) * 100 : 0,
    write: (synth, percentage) => ({
      ...synth,
      breath:
        percentage > 0
          ? { type: 'noise', level: (percentage / 100) * LOUDEST_BREATH }
          : { type: 'none' }
    })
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
    max: BRIGHTEST,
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
    write: (synth, name) => withOutput(synth, OUTPUTS[name])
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

const BASIC_LABELS = ['Brightness', 'Attack', 'Fade', 'Vibrato', 'Volume']

/** Enough to make a sound your own */
export const BASIC_SETTINGS = BASIC_LABELS.flatMap((basic) =>
  SYNTH_SETTINGS.filter(({ label }) => label === basic)
)
export const MORE_SETTINGS = SYNTH_SETTINGS.filter(
  ({ label }) => !BASIC_LABELS.includes(label)
)

type Reset = (synth: SynthConfig, original: SynthConfig) => SynthConfig

/** For rows that show less than they change */
const RESETS: Record<string, Reset> = {
  Players: (synth, { players }) => ({
    ...synth,
    players,
    gainMultiplier:
      synth.gainMultiplier * Math.sqrt(synth.players.length / players.length)
  }),
  Detune: (synth, { players }) =>
    synth.players.length === players.length
      ? { ...synth, players }
      : { ...synth, players: spreadPlayers(synth.players.length, detuneOf(players)) },
  'Held level': (synth, { envelope }) => {
    const { level } = envelope.sustain
    const decay = envelope.decay === 0 ? 0 : synth.envelope.decay
    const sustain = { ...synth.envelope.sustain, level }
    return { ...synth, envelope: { ...synth.envelope, decay, sustain } }
  },
  Fade: (synth, { envelope }) => {
    const { level } = synth.envelope.sustain
    const sustain = { ...envelope.sustain, level }
    return { ...synth, envelope: { ...synth.envelope, sustain } }
  },
  Amp: (synth, { output }) => withOutput(synth, output),
  Filter: (synth, { filter }) => ({ ...synth, filter }),
  Brightness: (synth, { filter }) => ({
    ...synth,
    filter:
      synth.filter.type === filter.type
        ? withBrightness(synth.filter, brightnessOf(filter) ?? BRIGHTEST)
        : filter
  })
}

export const resetSetting = (
  setting: Setting<SynthConfig>,
  synth: SynthConfig,
  original: SynthConfig
): SynthConfig => {
  const reset = RESETS[setting.label]
  if (reset) return reset(synth, original)
  if (setting.type === 'choice') {
    return setting.write(synth, setting.read(original))
  }
  const value = setting.read(original)
  return value === null ? synth : setting.write(synth, value)
}

/** As far as the row shows */
export const isChanged = (
  setting: Setting<SynthConfig>,
  synth: SynthConfig,
  original: SynthConfig
): boolean => {
  if (setting.type === 'choice') {
    return setting.read(synth) !== setting.read(original)
  }
  const value = setting.read(synth)
  const originalValue = setting.read(original)
  if (value === null || originalValue === null) return false
  return setting.format(value) !== setting.format(originalValue)
}
