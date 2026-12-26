import { PlaybackContext } from '../../models'
import { Drum, Noise, Tone } from './drumKit'

const NOISE_SECONDS = 2
const NEARLY_SILENT = 0.001

const createNoise = (audioContext: AudioContext): AudioBuffer => {
  const { sampleRate } = audioContext
  const buffer = audioContext.createBuffer(
    1,
    sampleRate * NOISE_SECONDS,
    sampleRate
  )
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.random() * 2 - 1
  }
  return buffer
}

let sharedNoise: AudioBuffer | undefined

const createFadeOut = (
  ctx: PlaybackContext,
  volume: number,
  decaySeconds: number
): GainNode => {
  const fadeOut = ctx.audioContext.createGain()
  fadeOut.gain.setValueAtTime(volume, ctx.scheduledTime)
  fadeOut.gain.exponentialRampToValueAtTime(
    NEARLY_SILENT,
    ctx.scheduledTime + decaySeconds
  )
  return fadeOut
}

const playTone = (
  ctx: PlaybackContext,
  output: AudioNode,
  volume: number,
  { wave, hz, endHz, decaySeconds }: Tone
) => {
  const oscillator = ctx.audioContext.createOscillator()
  oscillator.type = wave
  oscillator.frequency.setValueAtTime(hz, ctx.scheduledTime)
  oscillator.frequency.exponentialRampToValueAtTime(
    endHz,
    ctx.scheduledTime + decaySeconds / 3
  )

  const fadeOut = createFadeOut(ctx, volume, decaySeconds)
  oscillator.connect(fadeOut)
  fadeOut.connect(output)

  oscillator.start(ctx.scheduledTime)
  oscillator.stop(ctx.scheduledTime + decaySeconds)
}

const playNoise = (
  ctx: PlaybackContext,
  output: AudioNode,
  volume: number,
  { filter: type, hz, decaySeconds }: Noise
) => {
  sharedNoise ??= createNoise(ctx.audioContext)
  const source = ctx.audioContext.createBufferSource()
  source.buffer = sharedNoise
  source.loop = true

  const filter = ctx.audioContext.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(hz, ctx.scheduledTime)

  const fadeOut = createFadeOut(ctx, volume, decaySeconds)
  source.connect(filter)
  filter.connect(fadeOut)
  fadeOut.connect(output)

  const randomOffset = Math.random() * NOISE_SECONDS
  source.start(ctx.scheduledTime, randomOffset)
  source.stop(ctx.scheduledTime + decaySeconds)
}

export const playDrum = (
  ctx: PlaybackContext,
  output: AudioNode,
  volume: number,
  { tone, noise }: Drum
) => {
  if (tone) playTone(ctx, output, volume, tone)
  if (noise) playNoise(ctx, output, volume, noise)
}
