import { Spec } from 'parser'
import { Instrument } from './models'
import { createSynth } from './synth'

const {
  AcousticGrandPiano,
  BrightAcousticPiano,
  ElectricGrandPiano,
  HonkyTonkPiano,
  DistortionGuitar,
  OverdrivenGuitar
} = Spec.GeneralMidiInstrument.Instrument

const ACOUSTIC_PIANOS: number[] = [
  AcousticGrandPiano,
  BrightAcousticPiano,
  ElectricGrandPiano,
  HonkyTonkPiano
]

const acousticPiano = createSynth({
  wave: [
    1, 0.75, 0.5, 0.42, 0.3, 0.24, 0.09, 0.05, 0.11, 0.1, 0.08, 0.07, 0.05,
    0.03, 0.03, 0.04, 0.035, 0.03, 0.025, 0.02, 0.018, 0.016, 0.014, 0.012, 0.01
  ],
  filter: {
    startHarmonic: 27,
    endHarmonic: 8,
    closeSeconds: 1.2,
    softestBrightness: 0.2
  },
  envelope: {
    attack: 0.003,
    decay: 0.3,
    sustainLevel: 0.6,
    ringSeconds: 7,
    ringHalvingSemitones: 24,
    release: 0.2
  },
  gainMultiplier: 1.9
})

const guitar = createSynth({
  wave: 'sawtooth',
  filter: { startHarmonic: 100, endHarmonic: 50, closeSeconds: 0.6 },
  envelope: {
    attack: 0.003,
    decay: 0.07,
    sustainLevel: 0.45,
    ringSeconds: 1.8,
    release: 0.15
  },
  gainMultiplier: 1.7
})

const overdrivenGuitar = createSynth({
  wave: 'sawtooth',
  amp: { drive: 20, lowCutHz: 400, highCutHz: 18000, biteDb: 8, volume: 0.65 },
  envelope: { attack: 0.001, decay: 0.12, sustainLevel: 0.6, release: 0.1 },
  gainMultiplier: 0.25
})

const distortionGuitar = createSynth({
  wave: 'sawtooth',
  amp: { drive: 45, lowCutHz: 600, highCutHz: 14000, biteDb: 9, volume: 0.56 },
  envelope: { attack: 0.001, decay: 0.12, sustainLevel: 0.6, release: 0.1 },
  gainMultiplier: 0.25
})

const bass = createSynth({
  wave: 'sawtooth',
  filter: { startHarmonic: 100, endHarmonic: 50, closeSeconds: 0.4 },
  envelope: { attack: 0.002, decay: 0.1, sustainLevel: 0.9, release: 0.15 },
  gainMultiplier: 1.2
})

export const richInstrumentForProgramNumber = (
  programNumber: number
): Instrument | undefined => {
  if (ACOUSTIC_PIANOS.includes(programNumber)) return acousticPiano
  if (programNumber === OverdrivenGuitar) return overdrivenGuitar
  if (programNumber === DistortionGuitar) return distortionGuitar
  if (Spec.GeneralMidiInstrument.isGuitar(programNumber)) return guitar
  if (Spec.GeneralMidiInstrument.isBass(programNumber)) return bass
}
