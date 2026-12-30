/** 1 dB under the maximum */
const HIGHEST_PEAK = 0.891
const INAUDIBLE = 0.0001

const HEADER_BYTES = 44
const BYTES_PER_SAMPLE = 2
const HIGHEST_SAMPLE = 32767

/** About 5 seconds of sound */
const SAMPLES_PER_TURN = 2 ** 18

/** Unlike a timer, not slowed down in hidden tabs */
const letOthersRun = (): Promise<void> =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      resolve()
    }
    port2.postMessage(null)
  })

/** In turns, as playing music needs the page to respond all the time */
async function inTurns(
  length: number,
  work: (from: number, to: number) => void
): Promise<void> {
  for (let from = 0; from < length; from += SAMPLES_PER_TURN) {
    work(from, Math.min(from + SAMPLES_PER_TURN, length))
    await letOthersRun()
  }
}

async function findPeak(ears: Float32Array[]): Promise<number> {
  let peak = 0
  for (const samples of ears) {
    await inTurns(samples.length, (from, to) => {
      for (let i = from; i < to; i++) {
        const height = Math.abs(samples[i])
        if (height > peak) peak = height
      }
    })
  }
  return peak
}

const lengthAbove = (samples: Float32Array, inaudible: number): number => {
  let length = samples.length
  while (length > 0 && Math.abs(samples[length - 1]) < inaudible) length--
  return length
}

function writeHeader(
  file: ArrayBuffer,
  earCount: number,
  sampleRate: number
): void {
  const view = new DataView(file)
  const bytesPerMoment = earCount * BYTES_PER_SAMPLE
  const writeText = (offset: number, text: string) =>
    new Uint8Array(file, offset).set(new TextEncoder().encode(text))

  writeText(0, 'RIFF')
  view.setUint32(4, file.byteLength - 8, true)
  writeText(8, 'WAVE')
  writeText(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, earCount, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * bytesPerMoment, true)
  view.setUint16(32, bytesPerMoment, true)
  view.setUint16(34, BYTES_PER_SAMPLE * 8, true)
  writeText(36, 'data')
  view.setUint32(40, file.byteLength - HEADER_BYTES, true)
}

/** Levels the loudest moment to just under the maximum and cuts a silent end */
export async function toWav(
  ears: Float32Array[],
  sampleRate: number
): Promise<ArrayBuffer> {
  const peak = await findPeak(ears)
  const scale = peak === 0 ? 1 : HIGHEST_PEAK / peak
  const length =
    peak === 0
      ? ears[0].length
      : Math.max(...ears.map((ear) => lengthAbove(ear, INAUDIBLE / scale)))

  const file = new ArrayBuffer(
    HEADER_BYTES + length * ears.length * BYTES_PER_SAMPLE
  )
  writeHeader(file, ears.length, sampleRate)

  const written = new Int16Array(file, HEADER_BYTES)
  for (const [ear, samples] of ears.entries()) {
    await inTurns(length, (from, to) => {
      for (let i = from; i < to; i++) {
        written[i * ears.length + ear] = Math.round(
          samples[i] * scale * HIGHEST_SAMPLE
        )
      }
    })
  }
  return file
}
