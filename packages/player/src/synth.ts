import { Util } from 'parser'
import { AmpConfig, getOrCreateAmp } from './amp'
import { Instrument, Note, PlaybackContext } from './models'

const MIDDLE_C = 60
const NEARLY_SILENT = 0.001
const RUNG_OUT_LEVEL = 0.03
/** Starting or stopping a wave any faster is heard as a click */
const CLICK_FREE_ATTACK_SECONDS = 0.005
const CLICK_FREE_RELEASE_SECONDS = 0.02

type BasicWave = Exclude<OscillatorType, 'custom'>

type EnvelopeConfig = {
  attack?: number
  decay?: number
  release?: number
  initialGain?: number
  sustainLevel?: number
  /** A held note fades out after the decay, instead of staying at its level */
  ringSeconds?: number
  /** Going this much higher halves the ring, as short strings fade sooner */
  ringHalvingSemitones?: number
}

/** Harmonics are multiples of the note's own pitch */
type FilterConfig = {
  startHarmonic: number
  endHarmonic: number
  closeSeconds: number
  /** How bright the softest note is, compared to the hardest */
  softestBrightness?: number
}

/** Levels of the note's own pitch and the harmonics above it, in order */
type HarmonicLevels = readonly number[]

type SynthConfig = {
  wave: BasicWave | HarmonicLevels
  filter?: FilterConfig
  amp?: AmpConfig
  envelope: EnvelopeConfig
  gainMultiplier?: number
}

/** Firefox makes a moving filter extremely loud above this */
const highestFilterHz = ({ audioContext }: PlaybackContext): number =>
  audioContext.sampleRate / 4

/** Starts bright and gets duller, like a plucked string */
const createClosingFilter = (
  ctx: PlaybackContext,
  output: AudioNode,
  baseFrequency: number,
  { startHarmonic, endHarmonic, closeSeconds }: FilterConfig
): BiquadFilterNode => {
  const filter = ctx.audioContext.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(
    Math.min(baseFrequency * startHarmonic, highestFilterHz(ctx)),
    ctx.scheduledTime
  )
  filter.frequency.exponentialRampToValueAtTime(
    baseFrequency * endHarmonic,
    ctx.scheduledTime + closeSeconds
  )
  filter.connect(output)
  return filter
}

/** Hard hits are brighter, not just louder */
const filterForVelocity = (
  { softestBrightness = 1, ...filter }: FilterConfig,
  velocity: number
): FilterConfig => {
  const brightness =
    softestBrightness + (1 - softestBrightness) * velocity ** 2
  return {
    ...filter,
    startHarmonic: filter.startHarmonic * brightness,
    endHarmonic: filter.endHarmonic * brightness
  }
}

const createPeriodicWave = (
  audioContext: AudioContext,
  harmonicLevels: HarmonicLevels
): PeriodicWave =>
  audioContext.createPeriodicWave(
    new Float32Array(harmonicLevels.length + 1),
    new Float32Array([0, ...harmonicLevels])
  )

export const createSynth = (config: SynthConfig): Instrument => {
  const {
    wave,
    filter,
    amp,
    envelope: {
      attack = CLICK_FREE_ATTACK_SECONDS,
      decay = 0,
      release = CLICK_FREE_RELEASE_SECONDS,
      initialGain = 0,
      sustainLevel = 1,
      ringSeconds = 0,
      ringHalvingSemitones = Infinity
    },
    gainMultiplier = 1
  } = config

  const periodicWaves = new WeakMap<AudioContext, PeriodicWave>()

  const setWave = (audioContext: AudioContext, oscillator: OscillatorNode) => {
    if (typeof wave === 'string') {
      oscillator.type = wave
      return
    }
    const periodicWave =
      periodicWaves.get(audioContext) ?? createPeriodicWave(audioContext, wave)
    periodicWaves.set(audioContext, periodicWave)
    oscillator.setPeriodicWave(periodicWave)
  }

  return {
    playNote(ctx, channel, { noteNumber, velocity }) {
      const baseFrequency = Util.midiNoteToFrequency(noteNumber)
      const gain = ctx.audioContext.createGain()
      const finalVelocity = velocity * gainMultiplier

      gain.gain.setValueAtTime(initialGain * finalVelocity, ctx.scheduledTime)

      gain.gain.linearRampToValueAtTime(
        finalVelocity,
        ctx.scheduledTime + attack
      )

      if (decay > 0) {
        gain.gain.exponentialRampToValueAtTime(
          finalVelocity * sustainLevel,
          ctx.scheduledTime + attack + decay
        )
      }

      if (ringSeconds > 0) {
        const ringScale =
          2 ** ((MIDDLE_C - noteNumber) / ringHalvingSemitones)
        gain.gain.exponentialRampToValueAtTime(
          finalVelocity * RUNG_OUT_LEVEL,
          ctx.scheduledTime + attack + decay + ringSeconds * ringScale
        )
      }

      const releaseGain = ctx.audioContext.createGain()
      gain.connect(releaseGain)
      releaseGain.connect(
        amp ? getOrCreateAmp(ctx, channel, amp) : channel.panner
      )

      const noteFilter = filter && filterForVelocity(filter, velocity)
      const input =
        noteFilter &&
        baseFrequency * noteFilter.endHarmonic < highestFilterHz(ctx)
          ? createClosingFilter(ctx, gain, baseFrequency, noteFilter)
          : gain

      const oscillator = ctx.audioContext.createOscillator()
      setWave(ctx.audioContext, oscillator)
      oscillator.frequency.setValueAtTime(
        baseFrequency * Util.pitchBendToMultiplier(channel.pitchBend),
        ctx.scheduledTime
      )

      channel.vibratoCents.connect(oscillator.detune)
      oscillator.connect(input)
      oscillator.start(ctx.scheduledTime)

      const note: Note = {
        oscillators: [oscillator],
        gain,
        releaseGain,
        baseFrequency,
        noteNumber,
        baseGain: finalVelocity,
        keyReleased: false
      }
      return note
    },
    stopNote(ctx, channel, note, { reapplied }) {
      const fadeSeconds = reapplied ? CLICK_FREE_RELEASE_SECONDS : release
      const stopTime = ctx.scheduledTime + fadeSeconds
      note.releaseGain.gain.setValueAtTime(1, ctx.scheduledTime)
      note.releaseGain.gain.exponentialRampToValueAtTime(
        NEARLY_SILENT,
        stopTime
      )
      for (const oscillator of note.oscillators) oscillator.stop(stopTime)
      channel.notes.delete(note.noteNumber)
    }
  }
}
