import { Util } from 'parser'
import { AmpConfig, getOrCreateAmp } from './amp'
import { Instrument, Note, PlaybackContext } from './models'

const NEARLY_SILENT = 0.001
const RUNG_OUT_LEVEL = 0.03
/** Starting or stopping a wave any faster is heard as a click */
const CLICK_FREE_ATTACK_SECONDS = 0.005
const CLICK_FREE_RELEASE_SECONDS = 0.02

type EnvelopeConfig = {
  attack?: number
  decay?: number
  release?: number
  initialGain?: number
  sustainLevel?: number
  /** A held note fades out after the decay, instead of staying at its level */
  ringSeconds?: number
}

/** Harmonics are multiples of the note's own pitch */
type FilterConfig = {
  startHarmonic: number
  endHarmonic: number
  closeSeconds: number
}

type SynthConfig = {
  oscillatorType: OscillatorType
  filter?: FilterConfig
  amp?: AmpConfig
  envelope: EnvelopeConfig
  gainMultiplier?: number
}

/** A filter moving slowly near the highest frequency gets extremely loud in Firefox */
const canFilter = (
  { audioContext }: PlaybackContext,
  baseFrequency: number,
  { startHarmonic }: FilterConfig
): boolean =>
  baseFrequency * startHarmonic < 0.9 * (audioContext.sampleRate / 2)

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
    baseFrequency * startHarmonic,
    ctx.scheduledTime
  )
  filter.frequency.exponentialRampToValueAtTime(
    baseFrequency * endHarmonic,
    ctx.scheduledTime + closeSeconds
  )
  filter.connect(output)
  return filter
}

export const createSynth = (config: SynthConfig): Instrument => {
  const {
    oscillatorType,
    filter,
    amp,
    envelope: {
      attack = CLICK_FREE_ATTACK_SECONDS,
      decay = 0,
      release = CLICK_FREE_RELEASE_SECONDS,
      initialGain = 0,
      sustainLevel = 1,
      ringSeconds = 0
    },
    gainMultiplier = 1
  } = config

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
        gain.gain.exponentialRampToValueAtTime(
          finalVelocity * RUNG_OUT_LEVEL,
          ctx.scheduledTime + attack + decay + ringSeconds
        )
      }

      const releaseGain = ctx.audioContext.createGain()
      gain.connect(releaseGain)
      releaseGain.connect(
        amp ? getOrCreateAmp(ctx, channel, amp) : channel.panner
      )

      const input =
        filter && canFilter(ctx, baseFrequency, filter)
          ? createClosingFilter(ctx, gain, baseFrequency, filter)
          : gain

      const oscillator = ctx.audioContext.createOscillator()
      oscillator.type = oscillatorType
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
