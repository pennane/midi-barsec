import { Spec } from 'parser'
import { Instrument } from './models'
import { createSynth, SOLO } from './synth'

const {
  AcousticGrandPiano,
  BrightAcousticPiano,
  ElectricGrandPiano,
  HonkyTonkPiano,
  DistortionGuitar,
  OverdrivenGuitar,
  StringEnsemble1,
  StringEnsemble2,
  SynthStrings1,
  SynthStrings2
} = Spec.GeneralMidiInstrument.Instrument

const ACOUSTIC_PIANOS: number[] = [
  AcousticGrandPiano,
  BrightAcousticPiano,
  ElectricGrandPiano,
  HonkyTonkPiano
]

const STRING_SECTIONS: number[] = [
  StringEnsemble1,
  StringEnsemble2,
  SynthStrings1,
  SynthStrings2
]

const acousticPiano = createSynth({
  wave: [
    1, 0.75, 0.5, 0.42, 0.3, 0.24, 0.09, 0.05, 0.11, 0.1, 0.08, 0.07, 0.05,
    0.03, 0.03, 0.04, 0.035, 0.03, 0.025, 0.02, 0.018, 0.016, 0.014, 0.012, 0.01
  ],
  players: SOLO,
  filter: {
    type: 'closing',
    startHarmonic: 27,
    endHarmonic: 8,
    closeSeconds: 1.2,
    softestBrightness: 0.2
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.003,
    decay: 0.3,
    sustain: { type: 'ring', level: 0.6, seconds: 7, halvingSemitones: 24 },
    release: 0.2
  },
  gainMultiplier: 1.9
})

const guitar = createSynth({
  wave: 'sawtooth',
  players: SOLO,
  filter: {
    type: 'closing',
    startHarmonic: 100,
    endHarmonic: 50,
    closeSeconds: 0.6,
    softestBrightness: 1
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.003,
    decay: 0.07,
    sustain: {
      type: 'ring',
      level: 0.45,
      seconds: 1.8,
      halvingSemitones: Infinity
    },
    release: 0.15
  },
  gainMultiplier: 1.7
})

const overdrivenGuitar = createSynth({
  wave: 'sawtooth',
  players: SOLO,
  filter: { type: 'open' },
  output: {
    type: 'amp',
    amp: { drive: 20, lowCutHz: 400, highCutHz: 18000, biteDb: 8, volume: 0.65 }
  },
  envelope: {
    attack: 0.001,
    decay: 0.12,
    sustain: { type: 'hold', level: 0.6 },
    release: 0.1
  },
  gainMultiplier: 0.25
})

const distortionGuitar = createSynth({
  wave: 'sawtooth',
  players: SOLO,
  filter: { type: 'open' },
  output: {
    type: 'amp',
    amp: { drive: 45, lowCutHz: 600, highCutHz: 14000, biteDb: 9, volume: 0.56 }
  },
  envelope: {
    attack: 0.001,
    decay: 0.12,
    sustain: { type: 'hold', level: 0.6 },
    release: 0.1
  },
  gainMultiplier: 0.25
})

const bass = createSynth({
  wave: 'sawtooth',
  players: SOLO,
  filter: {
    type: 'closing',
    startHarmonic: 100,
    endHarmonic: 50,
    closeSeconds: 0.4,
    softestBrightness: 1
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.002,
    decay: 0.1,
    sustain: { type: 'hold', level: 0.9 },
    release: 0.15
  },
  gainMultiplier: 1.2
})

const stringSection = createSynth({
  wave: 'sawtooth',
  players: [
    { cents: -9, delaySeconds: 0 },
    { cents: 0, delaySeconds: 0.003 },
    { cents: 9, delaySeconds: 0.007 }
  ],
  filter: { type: 'steady', harmonic: 5, lowestHz: 2500 },
  output: { type: 'clean' },
  envelope: {
    attack: 0.07,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.4
  },
  gainMultiplier: 0.43
})

export const richInstrumentForProgramNumber = (
  programNumber: number
): Instrument | undefined => {
  if (ACOUSTIC_PIANOS.includes(programNumber)) return acousticPiano
  if (STRING_SECTIONS.includes(programNumber)) return stringSection
  if (programNumber === OverdrivenGuitar) return overdrivenGuitar
  if (programNumber === DistortionGuitar) return distortionGuitar
  if (Spec.GeneralMidiInstrument.isGuitar(programNumber)) return guitar
  if (Spec.GeneralMidiInstrument.isBass(programNumber)) return bass
}
