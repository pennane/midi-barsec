const SILENCE = 0.004
const COMPARED_EVERY = 8

const SHORTEST_LENGTH = 128

const newest = (samples: Float32Array, length: number): Float32Array =>
  samples.subarray(samples.length - length)

const startsCycle = (samples: Float32Array, i: number): boolean =>
  samples[i - 1] < 0 && samples[i] >= 0

const countCycles = (samples: Float32Array): number => {
  let cycles = 0
  for (let i = 1; i < samples.length; i++) if (startsCycle(samples, i)) cycles++
  return cycles
}

const difference = (a: Float32Array, b: Float32Array): number => {
  const length = Math.min(a.length, b.length)
  let total = 0
  for (let i = 0; i < length; i += COMPARED_EVERY) {
    total += Math.abs(a[i] - b[i])
  }
  return total
}

/**
 * Halves the length until a high note is no longer a solid block.
 * Halving, unlike fitting exactly, still shows which note is higher.
 */
export const visibleLength = (
  samples: Float32Array,
  maxCycles: number
): number => {
  let length = samples.length
  while (
    length > SHORTEST_LENGTH &&
    countCycles(newest(samples, length)) > maxCycles
  ) {
    length /= 2
  }
  return length
}

/**
 * Picks the part of the samples that looks most like the previous one,
 * so a steady note stands still instead of jumping sideways.
 * Looks only at parts ending in the newest samples, or the picture would lag.
 * A note too low to start a cycle there gets its latest cycle.
 */
export const pickSteadyPart = (
  samples: Float32Array,
  previous: Float32Array,
  length: number,
  newSampleCount: number
): Float32Array => {
  const newestStart = samples.length - length
  let best = newest(samples, length)
  let smallestDifference = Infinity

  for (let start = newestStart; start > 0; start--) {
    const isNew = start > newestStart - newSampleCount
    if (!isNew && smallestDifference < Infinity) break
    if (!startsCycle(samples, start)) continue

    const part = samples.subarray(start, start + length)
    const partDifference = difference(part, previous)
    if (partDifference < smallestDifference) {
      best = part
      smallestDifference = partDifference
    }
  }

  return best
}

/** 0.0–1.0. Quiet sounds are drawn taller than they are, as ears hear them */
export const heightOf = (peak: number): number => Math.sqrt(peak / (1 + peak))

/** Removes overtones too fast to draw, which look like jagged steps */
export const smoothed = (samples: Float32Array): Float32Array =>
  samples.map((sample, i) => {
    const before = samples[i - 1] ?? sample
    const after = samples[i + 1] ?? sample
    return (before + 2 * sample + after) / 4
  })

export const peakOf = (samples: Float32Array): number =>
  samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)

export const isSilent = (samples: Float32Array): boolean =>
  peakOf(samples) <= SILENCE
