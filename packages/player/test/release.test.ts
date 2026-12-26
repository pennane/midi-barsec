import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import {
  createTestContext,
  fadeStartOf,
  noteOff,
  noteOn,
  programChange
} from './helpers'

const { ChurchOrgan } = Spec.GeneralMidiInstrument.Instrument

test('a held note starts to fade when its key is released', () => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(ChurchOrgan))

  processEvent(ctx, noteOn(60))
  ctx.scheduledTime = 1
  processEvent(ctx, noteOff(60))

  expect(fadeStartOf(oscillators[0])).toBe(1)
})
