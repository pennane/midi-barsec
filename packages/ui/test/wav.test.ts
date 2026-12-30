import { expect, test } from 'vitest'
import { toWav } from '../src/wav'

const HEADER_BYTES = 44
const PEAK = 29195 // 0.891 of the highest sample

const ear = (...samples: number[]) => Float32Array.from(samples)

const samplesOf = async (ears: Float32Array[]) => [
  ...new Int16Array(await toWav(ears, 44100), HEADER_BYTES)
]

test('the loudest sample ends up just under the maximum in both ears', async () => {
  expect(await samplesOf([ear(0.1, -0.2), ear(0.05, 0.1)])).toEqual([
    ...[PEAK / 2, PEAK / 4].map(Math.round),
    ...[-PEAK, PEAK / 2].map(Math.round)
  ])
})

test('the silent end is cut off where both ears are silent', async () => {
  const samples = await samplesOf([
    ear(0, 1, 0, 0, 0.00001),
    ear(0, 0, 0.5, 0, 0)
  ])
  expect(samples).toEqual([0, 0, PEAK, 0, 0, Math.round(PEAK / 2)])
})

test('a song with every part silenced keeps its length', async () => {
  const silence = ear(0, 0, 0)
  expect(await samplesOf([silence, silence])).toEqual([0, 0, 0, 0, 0, 0])
})

test('a wav file starts with its format', async () => {
  const file = await toWav([ear(0, 1), ear(-1, 0)], 44100)
  const view = new DataView(file)
  const textAt = (offset: number) =>
    new TextDecoder().decode(new Uint8Array(file, offset, 4))

  expect(file.byteLength).toBe(52)
  expect([0, 8, 12, 36].map(textAt)).toEqual(['RIFF', 'WAVE', 'fmt ', 'data'])
  expect(view.getUint32(4, true)).toBe(44) // bytes after this one
  expect(view.getUint32(16, true)).toBe(16) // bytes in the format
  expect(view.getUint16(20, true)).toBe(1) // uncompressed
  expect(view.getUint16(22, true)).toBe(2) // ears
  expect(view.getUint32(24, true)).toBe(44100)
  expect(view.getUint32(28, true)).toBe(176400) // bytes per second
  expect(view.getUint16(32, true)).toBe(4) // bytes per moment
  expect(view.getUint16(34, true)).toBe(16) // bits per sample
  expect(view.getUint32(40, true)).toBe(8) // bytes of sound
})

test('writing a long song leaves room for playing music', async () => {
  const minute = new Float32Array(60 * 44100).fill(0.5)
  let isWriting = true
  let turnsForOthers = 0
  const takeTurn = () => {
    turnsForOthers++
    if (isWriting) setImmediate(takeTurn)
  }
  setImmediate(takeTurn)

  await toWav([minute, minute], 44100)
  isWriting = false

  expect(turnsForOthers).toBeGreaterThan(10)
})
