import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import {
  bendFullyUp,
  controlChange,
  createTestContext,
  noteOn
} from './helpers'

const { ResetAllControllers } = Spec.MidiControllerChange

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
