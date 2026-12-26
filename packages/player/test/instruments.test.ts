import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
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

test('only the reverse cymbal is silent, a tone would not sound like it', () => {
  const silent = Object.values(Instrument).filter((i) => !isAudible(i))

  expect(silent).toEqual([Instrument.ReverseCymbal])
})

test('seashore is noise instead of a tone, and stops with its note', () => {
  const { ctx, noises } = createTestContext()
  processEvent(ctx, programChange(Instrument.Seashore))

  processEvent(ctx, noteOn(60))
  expect(noises).toHaveLength(1)

  processEvent(ctx, noteOff(60))
  expect(noises[0].stopped).toBe(true)
})
