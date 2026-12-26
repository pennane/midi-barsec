import { Instrument, PlaybackContext } from './models'
import { startNoise } from './noise'
import { releaseNote } from './releaseNote'

type NoiseEffectConfig = {
  highCutHz: number
  attackSeconds: number
  releaseSeconds: number
  /** Gets louder and quieter over and over, like waves on a shore */
  wavesPerSecond: number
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
  highCutHz,
  attackSeconds,
  releaseSeconds,
  wavesPerSecond,
  volume
}: NoiseEffectConfig): Instrument => ({
  playNote(ctx, channel, { noteNumber, velocity }) {
    const highCut = ctx.audioContext.createBiquadFilter()
    highCut.type = 'lowpass'
    highCut.frequency.setValueAtTime(highCutHz, ctx.scheduledTime)

    const baseGain = velocity * volume
    const gain = ctx.audioContext.createGain()
    gain.gain.setValueAtTime(0, ctx.scheduledTime)
    gain.gain.linearRampToValueAtTime(
      baseGain,
      ctx.scheduledTime + attackSeconds
    )

    const { waves, oscillator } = createWaves(ctx, wavesPerSecond)
    const releaseGain = ctx.audioContext.createGain()
    const noise = startNoise(ctx)
    noise.connect(highCut)
    highCut.connect(waves)
    waves.connect(gain)
    gain.connect(releaseGain)
    releaseGain.connect(channel.panner)

    return {
      sources: [noise, oscillator],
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

export const seashore = createNoiseEffect({
  highCutHz: 900,
  attackSeconds: 0.5,
  releaseSeconds: 1,
  wavesPerSecond: 0.2,
  volume: 1
})
