const SILENCE = 0.016
const COMPARED_EVERY = 8

const difference = (a: Float32Array, b: Float32Array): number => {
  let total = 0
  for (let i = 0; i < a.length; i += COMPARED_EVERY) {
    total += Math.abs(a[i] - b[i])
  }
  return total
}

/**
 * Picks the part of the samples that looks most like the previous one,
 * so a steady note stands still instead of jumping sideways.
 */
export const pickSteadyPart = (
  samples: Float32Array,
  previous: Float32Array
): Float32Array => {
  let best = samples.subarray(0, previous.length)
  let smallestDifference = Infinity

  for (let start = 1; start < samples.length - previous.length; start++) {
    const isRising = samples[start - 1] < 0 && samples[start] >= 0
    if (!isRising) continue

    const part = samples.subarray(start, start + previous.length)
    const partDifference = difference(part, previous)
    if (partDifference < smallestDifference) {
      best = part
      smallestDifference = partDifference
    }
  }

  return best
}

/** Keeps high notes from being drawn as a solid block */
export const firstCycles = (
  samples: Float32Array,
  maxCycles: number
): Float32Array => {
  let cycles = 0
  for (let i = 1; i < samples.length; i++) {
    const isNewCycle = samples[i - 1] < 0 && samples[i] >= 0
    if (isNewCycle && ++cycles === maxCycles) return samples.subarray(0, i)
  }
  return samples
}

export const peakOf = (samples: Float32Array): number =>
  samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)

export const isSilent = (samples: Float32Array): boolean =>
  peakOf(samples) <= SILENCE
