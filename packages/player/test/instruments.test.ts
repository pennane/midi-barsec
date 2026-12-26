import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import { createTestContext, loudnessOf, noteOn, programChange } from './helpers'

const { Instrument } = Spec.GeneralMidiInstrument

const isAudible = (program: Spec.GeneralMidiInstrument.Instrument) => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(program))
  processEvent(ctx, noteOn(60))
  return loudnessOf(oscillators[0]) > 0
}

test('only the reverse cymbal is silent, a tone would not sound like it', () => {
  const silent = Object.values(Instrument).filter((i) => !isAudible(i))

  expect(silent).toEqual([Instrument.ReverseCymbal])
})
