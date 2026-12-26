import { Spec } from 'parser'
import { Instrument, SoundStyle } from './models'
import { richInstrumentForProgramNumber } from './richInstruments'
import { createSynth } from './synth'

export const silent = createSynth({
  oscillatorType: 'triangle',
  envelope: {},
  gainMultiplier: 0
})

export const instruments = {
  basic: {
    default: () =>
      createSynth({
        oscillatorType: 'sine',
        envelope: {}
      }),
    sine: () =>
      createSynth({
        oscillatorType: 'sine',
        envelope: {}
      }),
    triangle: () =>
      createSynth({
        oscillatorType: 'triangle',
        envelope: {}
      }),
    sawtooth: () =>
      createSynth({
        oscillatorType: 'sawtooth',
        envelope: {}
      }),
    square: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {}
      })
  },
  groups: {
    piano: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {
          attack: 0.005,
          decay: 0.1,
          sustainLevel: 0.8,
          release: 0.2
        }
      }),
    chromaticPercussion: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {
          attack: 0.002,
          decay: 0.1,
          sustainLevel: 0.2,
          release: 0.1
        }
      }),
    organ: () =>
      createSynth({
        oscillatorType: 'sawtooth',
        envelope: {
          attack: 0.005,
          decay: 0.1,
          sustainLevel: 1.0,
          release: 0.2
        },
        gainMultiplier: 1.0
      }),
    guitar: () =>
      createSynth({
        oscillatorType: 'sawtooth',
        envelope: {
          attack: 0.003,
          decay: 0.15,
          sustainLevel: 0.6,
          release: 0.15
        }
      }),
    bass: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {
          attack: 0.002,
          decay: 0.1,
          sustainLevel: 0.9,
          release: 0.15
        }
      }),
    strings: () =>
      createSynth({
        oscillatorType: 'sawtooth',
        envelope: {
          attack: 0.01,
          decay: 0.2,
          sustainLevel: 0.7,
          release: 0.2
        },
        gainMultiplier: 0.9
      }),
    ensemble: () =>
      createSynth({
        oscillatorType: 'sawtooth',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustainLevel: 0.8,
          release: 0.3
        },
        gainMultiplier: 0.85
      }),
    brass: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustainLevel: 0.9,
          release: 0.15
        }
      }),
    reed: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustainLevel: 0.85,
          release: 0.2
        },
        gainMultiplier: 0.9
      }),
    pipe: () =>
      createSynth({
        oscillatorType: 'triangle',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustainLevel: 0.75,
          release: 0.2
        },
        gainMultiplier: 0.8
      }),
    synthLead: () =>
      createSynth({
        oscillatorType: 'sawtooth',
        envelope: {
          attack: 0.002,
          decay: 0.05,
          sustainLevel: 1.0,
          release: 0.1
        },
        gainMultiplier: 1.0
      }),
    synthPad: () =>
      createSynth({
        oscillatorType: 'triangle',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustainLevel: 0.9,
          release: 0.3
        },
        gainMultiplier: 0.8
      }),
    synthEffects: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {
          attack: 0.005,
          decay: 0.15,
          sustainLevel: 0.7,
          release: 0.2
        },
        gainMultiplier: 0.9
      }),
    ethnic: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {
          attack: 0.005,
          decay: 0.2,
          sustainLevel: 0.6,
          release: 0.2
        },
        gainMultiplier: 0.8
      }),
    percussive: () =>
      createSynth({
        oscillatorType: 'triangle',
        envelope: {
          attack: 0.002,
          decay: 0.3,
          sustainLevel: 0.02,
          release: 0.1
        },
        gainMultiplier: 1.3
      }),
    soundEffects: () =>
      createSynth({
        oscillatorType: 'square',
        envelope: {
          attack: 0.002,
          decay: 0.1,
          sustainLevel: 1.0,
          release: 0.3
        },
        gainMultiplier: 0.9
      })
  }
}

/** A swelling noise, which no tone sounds like */
const isReverseCymbal = (programNumber: number): boolean =>
  programNumber === Spec.GeneralMidiInstrument.Instrument.ReverseCymbal

const chiptuneInstrumentForProgramNumber = (
  programNumber: number
): Instrument => {
  const conditions: [(number: number) => boolean, () => Instrument][] = [
    [Spec.GeneralMidiInstrument.isPiano, instruments.groups.piano],
    [
      Spec.GeneralMidiInstrument.isChromaticPercussion,
      instruments.groups.chromaticPercussion
    ],
    [Spec.GeneralMidiInstrument.isOrgan, instruments.groups.organ],
    [Spec.GeneralMidiInstrument.isGuitar, instruments.groups.guitar],
    [Spec.GeneralMidiInstrument.isBass, instruments.groups.bass],
    [Spec.GeneralMidiInstrument.isStrings, instruments.groups.strings],
    [Spec.GeneralMidiInstrument.isEnsemble, instruments.groups.ensemble],
    [Spec.GeneralMidiInstrument.isBrass, instruments.groups.brass],
    [Spec.GeneralMidiInstrument.isReed, instruments.groups.reed],
    [Spec.GeneralMidiInstrument.isPipe, instruments.groups.pipe],
    [Spec.GeneralMidiInstrument.isSynthLead, instruments.groups.synthLead],
    [Spec.GeneralMidiInstrument.isSynthPad, instruments.groups.synthPad],
    [
      Spec.GeneralMidiInstrument.isSynthEffects,
      instruments.groups.synthEffects
    ],
    [Spec.GeneralMidiInstrument.isEthnic, instruments.groups.ethnic],
    [isReverseCymbal, () => silent],
    [Spec.GeneralMidiInstrument.isPercussive, instruments.groups.percussive],
    [Spec.GeneralMidiInstrument.isSoundEffects, instruments.groups.soundEffects]
  ]

  const match = conditions.find(([pred, _]) => pred(programNumber))

  if (!match) {
    console.info(
      'unhandled instrument',
      Spec.GeneralMidiInstrument.InstrumentLookup[
        programNumber as Spec.GeneralMidiInstrument.Instrument
      ]
    )
    return silent
  }

  return match[1]()
}

export const instrumentsForProgramNumber = (
  programNumber: number
): Record<SoundStyle, Instrument> => {
  const chiptune = chiptuneInstrumentForProgramNumber(programNumber)
  const rich = richInstrumentForProgramNumber(programNumber) ?? chiptune
  return { chiptune, rich }
}
