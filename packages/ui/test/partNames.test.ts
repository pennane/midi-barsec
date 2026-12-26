import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { channelName } from '../src/ui/partNames'

const { FX8SciFi, Lead2Sawtooth, Lead8BassLead, NylonStringGuitar, SynthBass1 } =
  Spec.GeneralMidiInstrument.Instrument

test('instrument names read like words', () => {
  const nameOf = (program: Spec.GeneralMidiInstrument.Instrument) =>
    channelName({ channel: 0, program })

  expect(nameOf(NylonStringGuitar)).toBe('nylon string guitar')
  expect(nameOf(SynthBass1)).toBe('synth bass')
  expect(nameOf(Lead2Sawtooth)).toBe('sawtooth lead')
  expect(nameOf(Lead8BassLead)).toBe('bass lead')
  expect(nameOf(FX8SciFi)).toBe('sci fi')
})
