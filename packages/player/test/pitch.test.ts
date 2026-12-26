import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import { createTestContext, noteOn } from './helpers'

const A4 = 69

test('a note plays in tune when the song has no pitch bend events', () => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, noteOn(A4))

  expect(oscillators[0].frequency.value).toBe(440)
})
