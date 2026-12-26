import { PlaybackContext } from '../models'
import { startNoise } from '../sounds/noise'
import { Drum, Noise, Tone } from './drumKit'

const NEARLY_SILENT = 0.001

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
  const filter = ctx.audioContext.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(hz, ctx.scheduledTime)

  const fadeOut = createFadeOut(ctx, volume, decaySeconds)
  const source = startNoise(ctx)
  source.connect(filter)
  filter.connect(fadeOut)
  fadeOut.connect(output)

  source.stop(ctx.scheduledTime + decaySeconds)
}

export const playDrum = (
  ctx: PlaybackContext,
  output: AudioNode,
  volume: number,
  { layers }: Drum
) => {
  for (const layer of layers) {
    if (layer.type === 'tone') playTone(ctx, output, volume, layer)
    else playNoise(ctx, output, volume, layer)
  }
}
