import { Spec } from 'parser'
import { Instrument } from './models'
import { createSynth } from './synth'

const { DistortionGuitar, OverdrivenGuitar } =
  Spec.GeneralMidiInstrument.Instrument

const guitar = createSynth({
  oscillatorType: 'sawtooth',
  detuneCents: [-6, 6],
  filter: { startHarmonic: 100, endHarmonic: 50, closeSeconds: 0.6 },
  envelope: { attack: 0.003, decay: 0.15, sustainLevel: 0.6, release: 0.15 },
  gainMultiplier: 1.7
})

const overdrivenGuitar = createSynth({
  oscillatorType: 'sawtooth',
  amp: { drive: 20, lowCutHz: 400, highCutHz: 18000, biteDb: 8, volume: 0.65 },
  envelope: { attack: 0.001, decay: 0.12, sustainLevel: 0.6, release: 0.1 },
  gainMultiplier: 0.25
})

const distortionGuitar = createSynth({
  oscillatorType: 'sawtooth',
  amp: { drive: 45, lowCutHz: 600, highCutHz: 14000, biteDb: 9, volume: 0.56 },
  envelope: { attack: 0.001, decay: 0.12, sustainLevel: 0.6, release: 0.1 },
  gainMultiplier: 0.25
})

const bass = createSynth({
  oscillatorType: 'sawtooth',
  detuneCents: [-4, 4],
  filter: { startHarmonic: 100, endHarmonic: 50, closeSeconds: 0.4 },
  envelope: { attack: 0.002, decay: 0.1, sustainLevel: 0.9, release: 0.15 },
  gainMultiplier: 1.6
})

export const richInstrumentForProgramNumber = (
  programNumber: number
): Instrument | undefined => {
  if (programNumber === OverdrivenGuitar) return overdrivenGuitar
  if (programNumber === DistortionGuitar) return distortionGuitar
  if (Spec.GeneralMidiInstrument.isGuitar(programNumber)) return guitar
  if (Spec.GeneralMidiInstrument.isBass(programNumber)) return bass
}
