import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/processors/eventProcessors'
import {
  bendFullyUp,
  controlChange,
  createTestContext,
  noteOn
} from './helpers'

const {
  DataEntryMSB,
  RegisteredParameterLSB,
  RegisteredParameterMSB,
  ResetAllControllers
} = Spec.MidiControllerChange

const PITCH_BEND_RANGE = 0
const FINE_TUNING = 1

const A4 = 69

test('a note plays in tune when the song has no pitch bend events', () => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, noteOn(A4))

  expect(oscillators[0].frequency.value).toBe(440)
})

test('reset all controllers returns bent notes to their own pitch', () => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, noteOn(A4))
  processEvent(ctx, bendFullyUp())
  processEvent(ctx, controlChange(ResetAllControllers, 0))
  processEvent(ctx, noteOn(A4))

  const [soundingDuringReset, playedAfterReset] = oscillators
  expect(soundingDuringReset.frequency.value).toBe(440)
  expect(playedAfterReset.frequency.value).toBe(440)
})

const frequencyAfterFullBend = (parameter: number, value: number) => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, controlChange(RegisteredParameterMSB, 0))
  processEvent(ctx, controlChange(RegisteredParameterLSB, parameter))
  processEvent(ctx, controlChange(DataEntryMSB, value))
  processEvent(ctx, noteOn(A4))
  processEvent(ctx, bendFullyUp())

  return oscillators[0].frequency.value
}

test('a song can choose how far notes bend', () => {
  const octaveHigher = 880
  const frequency = frequencyAfterFullBend(PITCH_BEND_RANGE, 12)
  expect(frequency).toBeCloseTo(octaveHigher, 0)
})

test('setting something else does not change how far notes bend', () => {
  const twoSemitonesHigher = 493.9
  const frequency = frequencyAfterFullBend(FINE_TUNING, 12)
  expect(frequency).toBeCloseTo(twoSemitonesHigher, 0)
})
