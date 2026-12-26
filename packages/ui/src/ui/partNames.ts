import { Spec } from 'parser'
import { DrumGroup, UsedChannel } from 'player'

export const DRUM_NAMES: Record<DrumGroup, string> = {
  kick: 'kick',
  snare: 'snare',
  toms: 'toms',
  hiHat: 'hi-hat',
  cymbals: 'cymbals',
  percussion: 'percussion'
}

/** 'Lead2Sawtooth' is 'sawtooth lead', 'SynthBass1' is 'synth bass' */
const toWords = (instrument: string): string =>
  instrument
    .replace(/^(Lead|Pad)\d(\w+?)(Lead)?$/, '$2$1')
    .replace(/^FX\d|\d$/g, '')
    .replace(/(?<=.)[A-Z]/g, ' $&')
    .toLowerCase()

export const channelName = ({ channel, program }: UsedChannel): string =>
  program === undefined
    ? `channel ${channel + 1}`
    : toWords(Spec.GeneralMidiInstrument.InstrumentLookup[program])
