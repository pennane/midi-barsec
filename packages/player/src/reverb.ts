import { ReverbAmount } from './models'

const FADE_OUT_SECONDS = 2
const NEARLY_SILENT = 0.001
const FIRST_ECHO_SECONDS = 0.022
const BRIGHTNESS_HZ = 4200
/** Low notes turn the reverb muddy */
const LOW_CUT_HZ = 180
/** Compared to the sound itself, for a channel that asks for full reverb */
const LEVEL = 0.6

/** For songs that ask for none, when more is wanted */
const LEAST_WITH_MORE = 0.4

/** One for each ear. Other seeds are other halls, some notes louder in each. */
const HALL_SEEDS = [123456789, 987654321] as const

export type Reverb = {
  input: AudioNode
  /** Stops what is still echoing */
  cut: () => void
}

/** How much a channel gets, from 0 to 1, when its song asks for `written` */
export const reverbLevel = (amount: ReverbAmount, written: number): number => {
  switch (amount) {
    case 'off':
      return 0
    case 'as written':
      return written
    case 'more':
      return LEAST_WITH_MORE + (1 - LEAST_WITH_MORE) * written
  }
}

/** Xorshift, gives the same numbers from -1 to 1 every time */
const createNoiseFrom = (seed: number) => () => {
  seed ^= seed << 13
  seed ^= seed >>> 17
  seed ^= seed << 5
  return seed / 2 ** 31
}

/** Noise that fades out and gets duller, like echoes in a hall */
const fillWithEchoes = (
  samples: Float32Array,
  sampleRate: number,
  seed: number
) => {
  const nextNoise = createNoiseFrom(seed)
  let energy = 0
  let previous = 0

  for (let i = 0; i < samples.length; i++) {
    const progress = i / samples.length
    const highestHz = BRIGHTNESS_HZ * 0.25 ** progress
    const smoothing = 1 - Math.exp((-2 * Math.PI * highestHz) / sampleRate)
    previous += smoothing * (nextNoise() - previous)
    samples[i] = previous * NEARLY_SILENT ** progress
    energy += samples[i] ** 2
  }

  for (let i = 0; i < samples.length; i++) samples[i] /= Math.sqrt(energy)
}

const createEchoes = (audioContext: BaseAudioContext): AudioBuffer => {
  const { sampleRate } = audioContext
  const length = sampleRate * FADE_OUT_SECONDS
  const echoes = audioContext.createBuffer(2, length, sampleRate)
  HALL_SEEDS.forEach((seed, ear) =>
    fillWithEchoes(echoes.getChannelData(ear), sampleRate, seed)
  )
  return echoes
}

export function createReverb(
  audioContext: BaseAudioContext,
  destination: AudioNode
): Reverb {
  const echoes = createEchoes(audioContext)
  const input = audioContext.createGain()

  const connectHall = (): AudioNode => {
    const delay = audioContext.createDelay()
    delay.delayTime.value = FIRST_ECHO_SECONDS

    const lowCut = audioContext.createBiquadFilter()
    lowCut.type = 'highpass'
    lowCut.frequency.value = LOW_CUT_HZ

    const hall = audioContext.createConvolver()
    hall.normalize = false
    hall.buffer = echoes

    const level = audioContext.createGain()
    level.gain.value = LEVEL

    input.connect(delay)
    delay.connect(lowCut)
    lowCut.connect(hall)
    hall.connect(level)
    level.connect(destination)
    return level
  }

  let hall = connectHall()

  return {
    input,
    cut: () => {
      input.disconnect()
      hall.disconnect()
      hall = connectHall()
    }
  }
}
