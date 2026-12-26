import { PlaybackContext } from '../models'

const NOISE_SECONDS = 2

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

export const startNoise = (ctx: PlaybackContext): AudioBufferSourceNode => {
  sharedNoise ??= createNoise(ctx.audioContext)
  const source = ctx.audioContext.createBufferSource()
  source.buffer = sharedNoise
  source.loop = true

  const randomOffset = Math.random() * NOISE_SECONDS
  source.start(ctx.scheduledTime, randomOffset)
  return source
}
