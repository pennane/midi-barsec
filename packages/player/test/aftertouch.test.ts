import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import {
  channelPressure,
  createTestContext,
  loudnessOf,
  noteOn,
  programChange
} from './helpers'

const { ReverseCymbal } = Spec.GeneralMidiInstrument.Instrument

test('aftertouch does not make silent instruments audible', () => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(ReverseCymbal))

  processEvent(ctx, noteOn(60))
  processEvent(ctx, channelPressure(127))

  expect(loudnessOf(oscillators[0])).toBe(0)
})
