import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/processors/eventProcessors'
import {
  createTestContext,
  loudnessOf,
  noteOff,
  noteOn,
  programChange
} from './helpers'

const { Instrument } = Spec.GeneralMidiInstrument

const isAudible = (program: Spec.GeneralMidiInstrument.Instrument) => {
  const { ctx, oscillators, noises } = createTestContext()
  processEvent(ctx, programChange(program))
  processEvent(ctx, noteOn(60))
  return loudnessOf(noises[0] ?? oscillators[0]) > 0
}

test('every instrument can be heard', () => {
  const silent = Object.values(Instrument).filter((i) => !isAudible(i))

  expect(silent).toEqual([])
})

test.each([
  Instrument.ReverseCymbal,
  Instrument.Seashore,
  Instrument.Helicopter,
  Instrument.Applause
])('sound effect %i is noise instead of a tone, and stops with its note', (program) => {
  const { ctx, noises } = createTestContext()
  processEvent(ctx, programChange(program))

  processEvent(ctx, noteOn(60))
  expect(noises).toHaveLength(1)

  processEvent(ctx, noteOff(60))
  expect(noises[0].stopped).toBe(true)
})
