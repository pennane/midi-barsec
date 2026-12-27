import { Spec } from 'parser'
import { plainSound, synthsForProgramNumber } from 'player'

const program = Spec.GeneralMidiInstrument.Instrument

/** The ones that differ from each other, for picking by hand */
export const SOUNDS = {
  piano: synthsForProgramNumber(program.AcousticGrandPiano),
  'electric piano': synthsForProgramNumber(program.ElectricPiano1),
  bells: synthsForProgramNumber(program.Glockenspiel),
  organ: synthsForProgramNumber(program.DrawbarOrgan),
  'church organ': synthsForProgramNumber(program.ChurchOrgan),
  'nylon guitar': synthsForProgramNumber(program.NylonStringGuitar),
  guitar: synthsForProgramNumber(program.SteelStringGuitar),
  'muted guitar': synthsForProgramNumber(program.ElectricMutedGuitar),
  'overdriven guitar': synthsForProgramNumber(program.OverdrivenGuitar),
  'distortion guitar': synthsForProgramNumber(program.DistortionGuitar),
  bass: synthsForProgramNumber(program.ElectricBassFinger),
  violin: synthsForProgramNumber(program.Violin),
  cello: synthsForProgramNumber(program.Cello),
  'string ensemble': synthsForProgramNumber(program.StringEnsemble1),
  choir: synthsForProgramNumber(program.ChoirAahs),
  trumpet: synthsForProgramNumber(program.Trumpet),
  'brass section': synthsForProgramNumber(program.BrassSection),
  saxophone: synthsForProgramNumber(program.AltoSax),
  clarinet: synthsForProgramNumber(program.Clarinet),
  flute: synthsForProgramNumber(program.Flute),
  'synth lead': synthsForProgramNumber(program.Lead2Sawtooth),
  'synth pad': synthsForProgramNumber(program.Pad2Warm),
  'synth effect': synthsForProgramNumber(program.FX3Crystal),
  sitar: synthsForProgramNumber(program.Sitar),
  'steel drums': synthsForProgramNumber(program.SteelDrums),
  sine: plainSound('sine'),
  triangle: plainSound('triangle'),
  sawtooth: plainSound('sawtooth'),
  square: plainSound('square')
}

export type SoundName = keyof typeof SOUNDS
export const isSoundName = (name: string): name is SoundName => name in SOUNDS
