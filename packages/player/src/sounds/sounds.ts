import { Spec } from 'parser'
import { instruments, instrumentsForProgramNumber } from './instruments'
import { Instrument, MidiPlayerStrategies, SoundStyle } from '../models'

const program = Spec.GeneralMidiInstrument.Instrument

const plainWave = (instrument: Instrument): Record<SoundStyle, Instrument> => ({
  chiptune: instrument,
  rich: instrument
})

/** The ones that differ from each other, for picking by hand */
export const SOUNDS = {
  piano: instrumentsForProgramNumber(program.AcousticGrandPiano),
  'electric piano': instrumentsForProgramNumber(program.ElectricPiano1),
  bells: instrumentsForProgramNumber(program.Glockenspiel),
  organ: instrumentsForProgramNumber(program.DrawbarOrgan),
  guitar: instrumentsForProgramNumber(program.SteelStringGuitar),
  'overdriven guitar': instrumentsForProgramNumber(program.OverdrivenGuitar),
  'distortion guitar': instrumentsForProgramNumber(program.DistortionGuitar),
  bass: instrumentsForProgramNumber(program.ElectricBassFinger),
  violin: instrumentsForProgramNumber(program.Violin),
  'string ensemble': instrumentsForProgramNumber(program.StringEnsemble1),
  choir: instrumentsForProgramNumber(program.ChoirAahs),
  trumpet: instrumentsForProgramNumber(program.Trumpet),
  'brass section': instrumentsForProgramNumber(program.BrassSection),
  saxophone: instrumentsForProgramNumber(program.AltoSax),
  clarinet: instrumentsForProgramNumber(program.Clarinet),
  flute: instrumentsForProgramNumber(program.Flute),
  'synth lead': instrumentsForProgramNumber(program.Lead2Sawtooth),
  'synth pad': instrumentsForProgramNumber(program.Pad2Warm),
  'synth effect': instrumentsForProgramNumber(program.FX3Crystal),
  sitar: instrumentsForProgramNumber(program.Sitar),
  'steel drums': instrumentsForProgramNumber(program.SteelDrums),
  sine: plainWave(instruments.basic.sine()),
  triangle: plainWave(instruments.basic.triangle()),
  sawtooth: plainWave(instruments.basic.sawtooth()),
  square: plainWave(instruments.basic.square())
}

export type SoundName = keyof typeof SOUNDS
export const isSoundName = (name: string): name is SoundName => name in SOUNDS

export type SoundChoice = SoundName | 'as written'
export type ChannelSounds = { [channel: number]: SoundChoice | undefined }

export const soundOf = (
  { playAs, channelSounds }: MidiPlayerStrategies,
  channel: number
): SoundChoice => channelSounds[channel] ?? playAs
