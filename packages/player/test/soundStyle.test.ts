import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import { createTestContext, noteOn, programChange } from './helpers'

const { AcousticBass } = Spec.GeneralMidiInstrument.Instrument

test('changing the sound style affects the next notes', () => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(AcousticBass))

  processEvent(ctx, noteOn(40))
  ctx.strategies.instruments = { type: 'instruments', style: 'rich' }
  processEvent(ctx, noteOn(41))

  const [chiptune, rich] = oscillators as unknown as OscillatorNode[]
  expect(chiptune.type).toBe('square')
  expect(rich.type).toBe('sawtooth')
})
