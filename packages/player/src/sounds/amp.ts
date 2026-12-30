import { SoundChannel, SoundContext } from '../models'

const BITE_HZ = 2800

/** Low notes turn muddy when distorted, so lows are cut before and highs after */
export type AmpConfig = {
  drive: number
  lowCutHz: number
  highCutHz: number
  biteDb: number
  volume: number
}

const createDistortionCurve = (drive: number): Float32Array<ArrayBuffer> => {
  const curve = new Float32Array(1025)
  const center = (curve.length - 1) / 2
  return curve.map((_, i) => Math.tanh(((i - center) / center) * drive))
}

const createAmp = (
  audioContext: BaseAudioContext,
  output: AudioNode,
  { drive, lowCutHz, highCutHz, biteDb, volume }: AmpConfig
): AudioNode => {
  const lowCut = audioContext.createBiquadFilter()
  lowCut.type = 'highpass'
  lowCut.frequency.value = lowCutHz

  const distortion = audioContext.createWaveShaper()
  distortion.curve = createDistortionCurve(drive)
  distortion.oversample = '4x'

  const bite = audioContext.createBiquadFilter()
  bite.type = 'peaking'
  bite.frequency.value = BITE_HZ
  bite.gain.value = biteDb

  const highCut = audioContext.createBiquadFilter()
  highCut.type = 'lowpass'
  highCut.frequency.value = highCutHz

  const gain = audioContext.createGain()
  gain.gain.value = volume

  lowCut.connect(distortion)
  distortion.connect(bite)
  bite.connect(highCut)
  highCut.connect(gain)
  gain.connect(output)
  return lowCut
}

/** Notes on a channel share the amp, so chords are distorted together */
export const getOrCreateAmp = (
  ctx: SoundContext,
  channel: SoundChannel,
  config: AmpConfig
): AudioNode => {
  const existing = channel.amps.get(config)
  if (existing) return existing

  const amp = createAmp(ctx.audioContext, channel.panner, config)
  channel.amps.set(config, amp)
  return amp
}
