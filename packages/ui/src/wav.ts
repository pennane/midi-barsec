/** 1 dB under the maximum */
const HIGHEST_PEAK = 0.891
const INAUDIBLE = 0.0001

const HEADER_BYTES = 44
const BYTES_PER_SAMPLE = 2
const HIGHEST_SAMPLE = 32767

const peakOf = (samples: Float32Array): number =>
  samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)

const audibleLength = (samples: Float32Array): number => {
  let length = samples.length
  while (length > 0 && Math.abs(samples[length - 1]) < INAUDIBLE) length--
  return length
}

export function levelAndTrim(channels: Float32Array[]): Float32Array[] {
  const peak = Math.max(...channels.map(peakOf))
  if (peak === 0) return channels

  const scale = HIGHEST_PEAK / peak
  const leveled = channels.map((samples) =>
    samples.map((sample) => sample * scale)
  )
  const length = Math.max(...leveled.map(audibleLength))
  return leveled.map((samples) => samples.subarray(0, length))
}

/** 16 bits per sample */
export function encodeWav(
  channels: Float32Array[],
  sampleRate: number
): ArrayBuffer {
  const bytesPerMoment = channels.length * BYTES_PER_SAMPLE
  const soundBytes = channels[0].length * bytesPerMoment
  const file = new ArrayBuffer(HEADER_BYTES + soundBytes)
  const view = new DataView(file)

  const writeText = (offset: number, text: string) =>
    new Uint8Array(file, offset).set(new TextEncoder().encode(text))

  writeText(0, 'RIFF')
  view.setUint32(4, file.byteLength - 8, true)
  writeText(8, 'WAVE')
  writeText(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels.length, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * bytesPerMoment, true)
  view.setUint16(32, bytesPerMoment, true)
  view.setUint16(34, BYTES_PER_SAMPLE * 8, true)
  writeText(36, 'data')
  view.setUint32(40, soundBytes, true)

  channels.forEach((samples, ear) => {
    samples.forEach((sample, i) => {
      const clamped = Math.max(-1, Math.min(1, sample))
      view.setInt16(
        HEADER_BYTES + i * bytesPerMoment + ear * BYTES_PER_SAMPLE,
        Math.round(clamped * HIGHEST_SAMPLE),
        true
      )
    })
  })
  return file
}
