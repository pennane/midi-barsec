import { Spec } from 'parser'
import { Instrument, PlaybackContext } from '../models'
import { startNoise } from './noise'
import { releaseNote } from './releaseNote'

/** Waves get louder and quieter over and over, like on a shore */
type Movement = { type: 'steady' } | { type: 'waves'; perSecond: number }

type NoiseEffectConfig = {
  filter: { type: BiquadFilterType; hz: number; sharpness: number }
  attackSeconds: number
  releaseSeconds: number
  movement: Movement
  volume: number
}

/** Swings between silence and full volume, starting halfway */
const createWaves = (ctx: PlaybackContext, wavesPerSecond: number) => {
  const waves = ctx.audioContext.createGain()
  waves.gain.setValueAtTime(0.5, ctx.scheduledTime)

  const depth = ctx.audioContext.createGain()
  depth.gain.setValueAtTime(-0.5, ctx.scheduledTime)
  depth.connect(waves.gain)

  const oscillator = ctx.audioContext.createOscillator()
  oscillator.frequency.setValueAtTime(wavesPerSecond, ctx.scheduledTime)
  oscillator.connect(depth)
  oscillator.start(ctx.scheduledTime)
  return { waves, oscillator }
}

/** Sounds the same whatever the pitch of the note */
const createNoiseEffect = ({
  filter: { type, hz, sharpness },
  attackSeconds,
  releaseSeconds,
  movement,
  volume
}: NoiseEffectConfig): Instrument => ({
  playNote(ctx, channel, { noteNumber, velocity }) {
    const filter = ctx.audioContext.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(hz, ctx.scheduledTime)
    filter.Q.setValueAtTime(sharpness, ctx.scheduledTime)

    const baseGain = velocity * volume
    const gain = ctx.audioContext.createGain()
    gain.gain.setValueAtTime(0, ctx.scheduledTime)
    gain.gain.linearRampToValueAtTime(
      baseGain,
      ctx.scheduledTime + attackSeconds
    )

    const releaseGain = ctx.audioContext.createGain()
    const noise = startNoise(ctx)
    const sources: AudioScheduledSourceNode[] = [noise]
    noise.connect(filter)
    gain.connect(releaseGain)
    releaseGain.connect(channel.panner)

    if (movement.type === 'waves') {
      const { waves, oscillator } = createWaves(ctx, movement.perSecond)
      filter.connect(waves)
      waves.connect(gain)
      sources.push(oscillator)
    } else {
      filter.connect(gain)
    }

    return {
      sources,
      pitched: [],
      gain,
      releaseGain,
      noteNumber,
      baseGain,
      baseFrequency: 0,
      keyReleased: false
    }
  },
  stopNote(ctx, channel, note) {
    releaseNote(ctx, channel, note, releaseSeconds)
  }
})

const { ReverseCymbal, GuitarFretNoise, Seashore, Helicopter, Applause } =
  Spec.GeneralMidiInstrument.Instrument

export const noiseEffects = new Map<number, Instrument>([
  [
    ReverseCymbal,
    createNoiseEffect({
      filter: { type: 'highpass', hz: 5000, sharpness: 1 },
      attackSeconds: 1,
      releaseSeconds: 0.1,
      movement: { type: 'steady' },
      volume: 0.35
    })
  ],
  [
    GuitarFretNoise,
    createNoiseEffect({
      filter: { type: 'bandpass', hz: 2600, sharpness: 4 },
      attackSeconds: 0.008,
      releaseSeconds: 0.08,
      movement: { type: 'steady' },
      volume: 1.8
    })
  ],
  [
    Seashore,
    createNoiseEffect({
      filter: { type: 'lowpass', hz: 900, sharpness: 1 },
      attackSeconds: 0.5,
      releaseSeconds: 1,
      movement: { type: 'waves', perSecond: 0.2 },
      volume: 1
    })
  ],
  [
    Helicopter,
    createNoiseEffect({
      filter: { type: 'lowpass', hz: 300, sharpness: 1 },
      attackSeconds: 0.3,
      releaseSeconds: 0.5,
      movement: { type: 'waves', perSecond: 11 },
      volume: 2
    })
  ],
  [
    Applause,
    createNoiseEffect({
      filter: { type: 'bandpass', hz: 1800, sharpness: 1 },
      attackSeconds: 0.02,
      releaseSeconds: 0.3,
      movement: { type: 'steady' },
      volume: 0.5
    })
  ]
])
