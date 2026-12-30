import { Util } from 'parser'
import { AmpConfig, getOrCreateAmp } from './amp'
import { Instrument, Note, SoundContext } from '../models'
import { bendMultiplier } from './pitchBend'
import { startNoise } from './noise'
import { releaseNote } from './releaseNote'

const MIDDLE_C = 60
const RUNG_OUT_LEVEL = 0.03

const VIBRATO_HZ = 5
/** Players only add it to notes they have time to hold */
const VIBRATO_START_SECONDS = 0.25
const VIBRATO_FULL_SECONDS = 0.8

/** Close to the note's pitch, or it hisses */
const BREATH_HARMONIC = 2
const BREATH_SHARPNESS = 6
const BREATH_PUFF = 3
const BREATH_PUFF_SECONDS = 0.02
const BREATH_SETTLED_SECONDS = 0.12

/** Stopping a wave any faster is heard as a click */
const CLICK_FREE_RELEASE_SECONDS = 0.02

type BasicWave = Exclude<OscillatorType, 'custom'>

/** Levels of the note's own pitch and the harmonics above it, in order */
type HarmonicLevels = readonly number[]

export type WaveShape = BasicWave | HarmonicLevels

/** What a held note does after the decay */
type Sustain =
  | { type: 'hold'; level: number }
  | {
      type: 'ring'
      level: number
      seconds: number
      /** Going this much higher halves the ring, as short strings fade sooner */
      halvingSemitones: number
    }

export type Envelope = {
  attack: number
  decay: number
  sustain: Sustain
}

export type Wave = {
  shape: WaveShape
  /** How far it is from the played note */
  semitones: number
  level: number
  /** Shared: the one of the whole sound */
  envelope: { type: 'shared' } | { type: 'own'; envelope: Envelope }
}

export const oneWave = (shape: WaveShape): readonly Wave[] => [
  { shape, semitones: 0, level: 1, envelope: { type: 'shared' } }
]

/**
 * Starts bright and gets duller, like a plucked string.
 * Harmonics are multiples of the note's own pitch.
 */
type ClosingFilter = {
  type: 'closing'
  startHarmonic: number
  endHarmonic: number
  closeSeconds: number
  /** How bright the softest note is, compared to the hardest */
  softestBrightness: number
}

/** Starts dull and gets brighter, like a brass player blowing into the note */
type OpeningFilter = {
  type: 'opening'
  startHarmonic: number
  endHarmonic: number
  /** Keeps low notes from staying muffled */
  lowestEndHz: number
  openSeconds: number
  /** How bright the softest note gets, compared to the hardest */
  softestBrightness: number
}

type SteadyFilter = {
  type: 'steady'
  harmonic: number
  /** Keeps low notes from getting muffled */
  lowestHz: number
}

/** A mouth boosts the same few pitches whatever note is sung */
type VowelFilter = {
  type: 'vowel'
  body: { highCutHz: number; level: number }
  resonances: readonly { hz: number; sharpness: number; level: number }[]
}

/** The body of an instrument boosts the same pitches whatever note is played */
type BodyFilter = {
  type: 'body'
  resonances: readonly { hz: number; sharpness: number; boostDb: number }[]
  highCutHz: number
}

/** Several of them slightly out of tune and time sound like a section */
type Player = { cents: number; delaySeconds: number }

/** What a player adds without the song asking for it */
type Playing = {
  vibrato: { type: 'none' } | { type: 'delayed'; cents: number }
  breath: { type: 'none' } | { type: 'noise'; level: number }
}

export const PLAIN: Playing = {
  vibrato: { type: 'none' },
  breath: { type: 'none' }
}

export type SynthConfig = Playing & {
  /** Each player plays all of them */
  waves: readonly Wave[]
  players: readonly Player[]
  filter:
    | { type: 'open' }
    | SteadyFilter
    | ClosingFilter
    | OpeningFilter
    | VowelFilter
    | BodyFilter
  output: { type: 'clean' } | { type: 'amp'; amp: AmpConfig }
  /** All waves are released together, also those with their own envelope */
  envelope: Envelope & { release: number }
  gainMultiplier: number
}

/** Firefox makes a moving filter extremely loud above this */
const highestFilterHz = ({ audioContext }: SoundContext): number =>
  audioContext.sampleRate / 4

const createMovingFilter = (
  ctx: SoundContext,
  output: AudioNode,
  startHz: number,
  endHz: number,
  seconds: number
): BiquadFilterNode => {
  const filter = ctx.audioContext.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(
    Math.min(startHz, highestFilterHz(ctx)),
    ctx.scheduledTime
  )
  filter.frequency.exponentialRampToValueAtTime(
    Math.min(endHz, highestFilterHz(ctx)),
    ctx.scheduledTime + seconds
  )
  filter.connect(output)
  return filter
}

const createSteadyFilter = (
  ctx: SoundContext,
  output: AudioNode,
  hz: number
): BiquadFilterNode => {
  const filter = ctx.audioContext.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(hz, ctx.scheduledTime)
  filter.connect(output)
  return filter
}

const createVowelFilter = (
  { audioContext, scheduledTime }: SoundContext,
  output: AudioNode,
  { body, resonances }: VowelFilter
): AudioNode => {
  const input = audioContext.createGain()

  const connectBand = (
    type: BiquadFilterType,
    hz: number,
    level: number
  ): BiquadFilterNode => {
    const band = audioContext.createBiquadFilter()
    band.type = type
    band.frequency.setValueAtTime(hz, scheduledTime)
    const gain = audioContext.createGain()
    gain.gain.setValueAtTime(level, scheduledTime)
    input.connect(band)
    band.connect(gain)
    gain.connect(output)
    return band
  }

  connectBand('lowpass', body.highCutHz, body.level)
  for (const { hz, sharpness, level } of resonances) {
    connectBand('bandpass', hz, level).Q.setValueAtTime(
      sharpness,
      scheduledTime
    )
  }
  return input
}

const createBodyFilter = (
  ctx: SoundContext,
  output: AudioNode,
  { resonances, highCutHz }: BodyFilter
): AudioNode => {
  let input: AudioNode = createSteadyFilter(ctx, output, highCutHz)

  for (const { hz, sharpness, boostDb } of resonances) {
    const resonance = ctx.audioContext.createBiquadFilter()
    resonance.type = 'peaking'
    resonance.frequency.setValueAtTime(hz, ctx.scheduledTime)
    resonance.Q.setValueAtTime(sharpness, ctx.scheduledTime)
    resonance.gain.setValueAtTime(boostDb, ctx.scheduledTime)
    resonance.connect(input)
    input = resonance
  }
  return input
}

/** Hard hits are brighter, not just louder */
const brightnessOf = (
  { softestBrightness }: ClosingFilter | OpeningFilter,
  velocity: number
): number => softestBrightness + (1 - softestBrightness) * velocity ** 2

const connectFilter = (
  ctx: SoundContext,
  output: AudioNode,
  filter: SynthConfig['filter'],
  baseFrequency: number,
  velocity: number
): AudioNode => {
  if (filter.type === 'open') return output

  if (filter.type === 'vowel') return createVowelFilter(ctx, output, filter)
  if (filter.type === 'body') return createBodyFilter(ctx, output, filter)

  if (filter.type === 'steady') {
    const hz = Math.max(baseFrequency * filter.harmonic, filter.lowestHz)
    return createSteadyFilter(ctx, output, hz)
  }

  const brightHz = baseFrequency * brightnessOf(filter, velocity)

  if (filter.type === 'opening') {
    const startHz = baseFrequency * filter.startHarmonic
    const endHz = Math.max(brightHz * filter.endHarmonic, filter.lowestEndHz)
    return createMovingFilter(ctx, output, startHz, endHz, filter.openSeconds)
  }

  const endHz = brightHz * filter.endHarmonic
  if (endHz >= highestFilterHz(ctx)) return output

  const startHz = brightHz * filter.startHarmonic
  return createMovingFilter(ctx, output, startHz, endHz, filter.closeSeconds)
}

const createEnvelope = (
  { audioContext, scheduledTime }: SoundContext,
  output: AudioNode,
  { attack, decay, sustain }: Envelope,
  noteNumber: number,
  peak: number
): GainNode => {
  const gain = audioContext.createGain()
  const decayedAt = scheduledTime + attack + decay

  gain.gain.setValueAtTime(0, scheduledTime)
  gain.gain.linearRampToValueAtTime(peak, scheduledTime + attack)
  if (decay > 0) {
    gain.gain.exponentialRampToValueAtTime(peak * sustain.level, decayedAt)
  }
  if (sustain.type === 'ring') {
    const ringSeconds =
      sustain.seconds * 2 ** ((MIDDLE_C - noteNumber) / sustain.halvingSemitones)
    gain.gain.exponentialRampToValueAtTime(
      peak * RUNG_OUT_LEVEL,
      decayedAt + ringSeconds
    )
  }

  gain.connect(output)
  return gain
}

const startVibrato = (
  { audioContext, scheduledTime }: SoundContext,
  oscillators: readonly OscillatorNode[],
  cents: number
): OscillatorNode => {
  const vibrato = audioContext.createOscillator()
  vibrato.frequency.setValueAtTime(VIBRATO_HZ, scheduledTime)

  const depth = audioContext.createGain()
  depth.gain.setValueAtTime(0, scheduledTime + VIBRATO_START_SECONDS)
  depth.gain.linearRampToValueAtTime(
    cents,
    scheduledTime + VIBRATO_FULL_SECONDS
  )
  vibrato.connect(depth)
  for (const { detune } of oscillators) depth.connect(detune)
  vibrato.start(scheduledTime)
  return vibrato
}

/** Strongest as the note starts */
const startBreath = (
  ctx: SoundContext,
  output: AudioNode,
  baseFrequency: number,
  level: number
): AudioBufferSourceNode => {
  const { audioContext, scheduledTime } = ctx
  const filter = audioContext.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(
    baseFrequency * BREATH_HARMONIC,
    scheduledTime
  )
  filter.Q.setValueAtTime(BREATH_SHARPNESS, scheduledTime)

  const gain = audioContext.createGain()
  gain.gain.setValueAtTime(0, scheduledTime)
  gain.gain.linearRampToValueAtTime(
    level * BREATH_PUFF,
    scheduledTime + BREATH_PUFF_SECONDS
  )
  gain.gain.exponentialRampToValueAtTime(
    level,
    scheduledTime + BREATH_SETTLED_SECONDS
  )

  const noise = startNoise(ctx)
  noise.connect(filter)
  filter.connect(gain)
  gain.connect(output)
  return noise
}

const connectLevel = (
  { audioContext, scheduledTime }: SoundContext,
  output: AudioNode,
  level: number
): AudioNode => {
  if (level === 1) return output
  const gain = audioContext.createGain()
  gain.gain.setValueAtTime(level, scheduledTime)
  gain.connect(output)
  return gain
}

const createPeriodicWave = (
  audioContext: BaseAudioContext,
  harmonicLevels: HarmonicLevels
): PeriodicWave =>
  audioContext.createPeriodicWave(
    new Float32Array(harmonicLevels.length + 1),
    new Float32Array([0, ...harmonicLevels])
  )

/** Keeps its config, so that other sounds can start from it */
export type Synth = Instrument & { config: SynthConfig }

export const SOLO: readonly Player[] = [{ cents: 0, delaySeconds: 0 }]

const createWaveSetter = (shape: WaveShape) => {
  const periodicWaves = new WeakMap<BaseAudioContext, PeriodicWave>()

  return (audioContext: BaseAudioContext, oscillator: OscillatorNode) => {
    if (typeof shape === 'string') {
      oscillator.type = shape
      return
    }
    const periodicWave =
      periodicWaves.get(audioContext) ?? createPeriodicWave(audioContext, shape)
    periodicWaves.set(audioContext, periodicWave)
    oscillator.setPeriodicWave(periodicWave)
  }
}

export const createSynth = (config: SynthConfig): Synth => {
  const { waves, players, filter, output, envelope, gainMultiplier } = config
  const { vibrato, breath } = config
  const waveSetters = waves.map(({ shape }) => createWaveSetter(shape))

  return {
    config,
    playNote(ctx, channel, { noteNumber, velocity }) {
      const baseFrequency = Util.midiNoteToFrequency(noteNumber)
      const peak = velocity * gainMultiplier

      const releaseGain = ctx.audioContext.createGain()
      releaseGain.connect(
        output.type === 'amp'
          ? getOrCreateAmp(ctx, channel, output.amp)
          : channel.panner
      )

      const connectEnvelope = (envelope: Envelope): AudioNode => {
        const gain = createEnvelope(ctx, releaseGain, envelope, noteNumber, peak)
        return connectFilter(ctx, gain, filter, baseFrequency, velocity)
      }
      const sharedInput = connectEnvelope(envelope)

      const oscillators = waves.flatMap((wave, i) => {
        const { semitones, level } = wave
        const input =
          wave.envelope.type === 'own'
            ? connectEnvelope(wave.envelope.envelope)
            : sharedInput
        const waveInput = connectLevel(ctx, input, level)

        return players.map(({ cents, delaySeconds }) => {
          const oscillator = ctx.audioContext.createOscillator()
          waveSetters[i](ctx.audioContext, oscillator)
          oscillator.frequency.setValueAtTime(
            baseFrequency * bendMultiplier(channel),
            ctx.scheduledTime
          )
          // Not in the frequency, which pitch bends replace
          oscillator.detune.setValueAtTime(
            semitones * 100 + cents,
            ctx.scheduledTime
          )

          channel.vibratoCents.connect(oscillator.detune)
          oscillator.connect(waveInput)
          oscillator.start(ctx.scheduledTime + delaySeconds)
          return oscillator
        })
      })

      const sources: AudioScheduledSourceNode[] = [...oscillators]
      if (vibrato.type === 'delayed') {
        sources.push(startVibrato(ctx, oscillators, vibrato.cents))
      }
      if (breath.type === 'noise') {
        sources.push(
          startBreath(ctx, releaseGain, baseFrequency, breath.level * peak)
        )
      }

      const note: Note = {
        sources,
        pitched: oscillators,
        releaseGain,
        baseFrequency,
        noteNumber,
        keyReleased: false
      }
      return note
    },
    stopNote(ctx, channel, note, { reapplied }) {
      const fadeSeconds = reapplied
        ? CLICK_FREE_RELEASE_SECONDS
        : envelope.release
      releaseNote(ctx, channel, note, fadeSeconds)
    }
  }
}
