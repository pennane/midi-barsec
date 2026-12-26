const MIDDLE = 128
const COMPARED_EVERY = 8

const difference = (a: Uint8Array, b: Uint8Array): number => {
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
  samples: Uint8Array,
  previous: Uint8Array
): Uint8Array => {
  let best = samples.subarray(0, previous.length)
  let smallestDifference = Infinity

  for (let start = 1; start < samples.length - previous.length; start++) {
    const isRising = samples[start - 1] < MIDDLE && samples[start] >= MIDDLE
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

export const isSilent = (samples: Uint8Array): boolean =>
  samples.every((sample) => Math.abs(sample - MIDDLE) <= 2)
