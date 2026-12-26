import { expect, test } from 'vitest'
import { pickSteadyPart, visibleLength } from '../src/ui/steadyWave'

const SAMPLE_RATE = 44100

const wave = (frequency: number, length: number) =>
  Float32Array.from({ length }, (_, i) =>
    Math.sin((2 * Math.PI * frequency * i) / SAMPLE_RATE)
  )

const cyclesShown = (frequency: number) =>
  (visibleLength(wave(frequency, 1024), 10) * frequency) / SAMPLE_RATE

const startOf = (part: Float32Array) =>
  part.byteOffset / Float32Array.BYTES_PER_ELEMENT

test('the picture moves on, even if the previous one fits better', () => {
  const samples = wave(441, 4096).map((sample, i) => sample * 0.9999 ** i)
  const previous = samples.slice(2000, 3024)

  const part = pickSteadyPart(samples, previous, 1024, 735)

  expect(startOf(part)).toBeGreaterThan(4096 - 1024 - 735)
})

test('a note too low for the newest samples still starts from a cycle', () => {
  const samples = wave(30, 4096)

  const part = pickSteadyPart(samples, new Float32Array(1024), 1024, 100)

  expect(samples[startOf(part) - 1]).toBeLessThan(0)
  expect(part[0]).toBeGreaterThanOrEqual(0)
})

test('a higher note looks denser until there are too many cycles', () => {
  expect(cyclesShown(300)).toBeGreaterThan(cyclesShown(250))
  expect(cyclesShown(700)).toBeGreaterThan(cyclesShown(600))
  expect(cyclesShown(3000)).toBeLessThanOrEqual(10)
})
