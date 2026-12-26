import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import {
  channelPressure,
  createTestContext,
  loudnessOf,
  noteOn
} from './helpers'

test('aftertouch does not make disabled instruments audible', () => {
  const { ctx, oscillators } = createTestContext()
  ctx.strategies.instruments = { type: 'disabled' }

  processEvent(ctx, noteOn(60))
  processEvent(ctx, channelPressure(127))

  expect(loudnessOf(oscillators[0])).toBe(0)
})
