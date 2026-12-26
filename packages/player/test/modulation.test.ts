import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/processors/eventProcessors'
import {
  controlChange,
  createTestContext,
  noteOn,
  vibratoCentsOf
} from './helpers'

const { ModulationWheelMSB, ResetAllControllers } = Spec.MidiControllerChange

test('the modulation wheel adds vibrato until it is reset', () => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, noteOn(60))
  processEvent(ctx, controlChange(ModulationWheelMSB, 127))
  processEvent(ctx, noteOn(64))

  const [playedBefore, playedAfter] = oscillators
  expect(vibratoCentsOf(playedBefore)).toBe(50)
  expect(vibratoCentsOf(playedAfter)).toBe(50)

  processEvent(ctx, controlChange(ResetAllControllers, 0))
  expect(vibratoCentsOf(playedAfter)).toBe(0)
})
