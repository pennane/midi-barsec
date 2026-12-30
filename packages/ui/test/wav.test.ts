import { expect, test } from 'vitest'
import { encodeWav, levelAndTrim } from '../src/wav'

const channel = (...samples: number[]) => Float32Array.from(samples)

const expectCloseTo = (samples: Float32Array, expected: number[]) => {
  expect(samples).toHaveLength(expected.length)
  expected.forEach((value, i) => expect(samples[i]).toBeCloseTo(value))
}

test('the loudest sample ends up just under the maximum in both ears', () => {
  const [left, right] = levelAndTrim([channel(0.1, -0.2), channel(0.05, 0.1)])
  expectCloseTo(left, [0.4455, -0.891])
  expectCloseTo(right, [0.2228, 0.4455])
})

test('the silent end is cut off where both ears are silent', () => {
  const [left, right] = levelAndTrim([
    channel(0, 1, 0, 0, 0.00001),
    channel(0, 0, 0.5, 0, 0)
  ])
  expect([left.length, right.length]).toEqual([3, 3])
})

test('a song with every part silenced keeps its length', () => {
  const silence = channel(0, 0, 0)
  expect(levelAndTrim([silence, silence])).toEqual([silence, silence])
})

test('a wav file starts with its format and alternates between the ears', () => {
  const file = encodeWav([channel(0, 1.5), channel(-1, 0)], 44100)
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
  expect(
    [44, 46, 48, 50].map((offset) => view.getInt16(offset, true))
  ).toEqual([0, -32767, 32767, 0])
})
