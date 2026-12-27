import { Spec } from 'parser'
import { Instrument, Sound, SoundStyle } from '../models'
import { UsedChannel } from '../outputs'
import { richSynthForProgramNumber } from './richInstruments'
import { noiseEffects } from './soundEffects'
import {
  createSynth,
  oneWave,
  PLAIN,
  SOLO,
  Synth,
  SynthConfig,
  WaveShape
} from './synth'

const createChiptuneSynth = ({
  wave,
  ...config
}: Pick<SynthConfig, 'envelope' | 'gainMultiplier'> & {
  wave: WaveShape
}): Synth =>
  createSynth({
    ...PLAIN,
    ...config,
    waves: oneWave(wave),
    players: SOLO,
    filter: { type: 'open' },
    output: { type: 'clean' }
  })

/** Attack and release are just long enough not to click */
const createPlainSynth = (wave: WaveShape) =>
  createChiptuneSynth({
    wave,
    envelope: {
      attack: 0.005,
      decay: 0,
      sustain: { type: 'hold', level: 1 },
      release: 0.02
    },
    gainMultiplier: 1
  })

const inEveryStyle = (synth: Synth): Sound => ({
  chiptune: synth,
  rich: synth
})

export const createSound = (config: SynthConfig): Sound =>
  inEveryStyle(createSynth(config))

export const plainSound = (wave: WaveShape): Sound =>
  inEveryStyle(createPlainSynth(wave))

export const instruments = {
  basic: {
    default: () => createPlainSynth('sine'),
    sine: () => createPlainSynth('sine'),
    triangle: () => createPlainSynth('triangle'),
    sawtooth: () => createPlainSynth('sawtooth'),
    square: () => createPlainSynth('square')
  },
  groups: {
    piano: () =>
      createChiptuneSynth({
        wave: 'square',
        envelope: {
          attack: 0.005,
          decay: 0.1,
          sustain: {
            type: 'ring',
            level: 0.8,
            seconds: 6,
            halvingSemitones: 24
          },
          release: 0.2
        },
        gainMultiplier: 1
      }),
    chromaticPercussion: () =>
      createChiptuneSynth({
        wave: 'square',
        envelope: {
          attack: 0.002,
          decay: 0.1,
          sustain: { type: 'hold', level: 0.2 },
          release: 0.1
        },
        gainMultiplier: 1
      }),
    organ: () =>
      createChiptuneSynth({
        wave: 'sawtooth',
        envelope: {
          attack: 0.005,
          decay: 0.1,
          sustain: { type: 'hold', level: 1.0 },
          release: 0.2
        },
        gainMultiplier: 1.0
      }),
    guitar: () =>
      createChiptuneSynth({
        wave: 'sawtooth',
        envelope: {
          attack: 0.003,
          decay: 0.15,
          sustain: { type: 'hold', level: 0.6 },
          release: 0.15
        },
        gainMultiplier: 1
      }),
    bass: () =>
      createChiptuneSynth({
        wave: 'square',
        envelope: {
          attack: 0.002,
          decay: 0.1,
          sustain: { type: 'hold', level: 0.9 },
          release: 0.15
        },
        gainMultiplier: 1
      }),
    strings: () =>
      createChiptuneSynth({
        wave: 'sawtooth',
        envelope: {
          attack: 0.01,
          decay: 0.2,
          sustain: { type: 'hold', level: 0.7 },
          release: 0.2
        },
        gainMultiplier: 0.9
      }),
    ensemble: () =>
      createChiptuneSynth({
        wave: 'sawtooth',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustain: { type: 'hold', level: 0.8 },
          release: 0.3
        },
        gainMultiplier: 0.85
      }),
    brass: () =>
      createChiptuneSynth({
        wave: 'square',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustain: { type: 'hold', level: 0.9 },
          release: 0.15
        },
        gainMultiplier: 1
      }),
    reed: () =>
      createChiptuneSynth({
        wave: 'square',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustain: { type: 'hold', level: 0.85 },
          release: 0.2
        },
        gainMultiplier: 0.9
      }),
    pipe: () =>
      createChiptuneSynth({
        wave: 'triangle',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustain: { type: 'hold', level: 0.75 },
          release: 0.2
        },
        gainMultiplier: 0.8
      }),
    synthLead: () =>
      createChiptuneSynth({
        wave: 'sawtooth',
        envelope: {
          attack: 0.002,
          decay: 0.05,
          sustain: { type: 'hold', level: 1.0 },
          release: 0.1
        },
        gainMultiplier: 1.0
      }),
    synthPad: () =>
      createChiptuneSynth({
        wave: 'triangle',
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustain: { type: 'hold', level: 0.9 },
          release: 0.3
        },
        gainMultiplier: 0.8
      }),
    synthEffects: () =>
      createChiptuneSynth({
        wave: 'square',
        envelope: {
          attack: 0.005,
          decay: 0.15,
          sustain: { type: 'hold', level: 0.7 },
          release: 0.2
        },
        gainMultiplier: 0.9
      }),
    ethnic: () =>
      createChiptuneSynth({
        wave: 'square',
        envelope: {
          attack: 0.005,
          decay: 0.2,
          sustain: { type: 'hold', level: 0.6 },
          release: 0.2
        },
        gainMultiplier: 0.8
      }),
    percussive: () =>
      createChiptuneSynth({
        wave: 'triangle',
        envelope: {
          attack: 0.002,
          decay: 0.3,
          sustain: { type: 'hold', level: 0.02 },
          release: 0.1
        },
        gainMultiplier: 1.3
      }),
    soundEffects: () =>
      createChiptuneSynth({
        wave: 'square',
        envelope: {
          attack: 0.002,
          decay: 0.1,
          sustain: { type: 'hold', level: 1.0 },
          release: 0.3
        },
        gainMultiplier: 0.9
      })
  }
}

const chiptuneSynthForProgramNumber = (
  programNumber: number
): Synth => {
  const conditions: [(number: number) => boolean, () => Synth][] = [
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
    [Spec.GeneralMidiInstrument.isPercussive, instruments.groups.percussive],
    [Spec.GeneralMidiInstrument.isSoundEffects, instruments.groups.soundEffects]
  ]

  const match = conditions.find(([pred, _]) => pred(programNumber))

  return match ? match[1]() : instruments.basic.default()
}

export const synthsForProgramNumber = (
  programNumber: number
): Sound => {
  const chiptune = chiptuneSynthForProgramNumber(programNumber)
  const rich = richSynthForProgramNumber(programNumber) ?? chiptune
  return { chiptune, rich }
}

export const instrumentsForProgramNumber = (
  programNumber: number
): Record<SoundStyle, Instrument> => {
  const noise = noiseEffects.get(programNumber)
  return noise
    ? { chiptune: noise, rich: noise }
    : synthsForProgramNumber(programNumber)
}

/** What the song asks for, or `null` for noises, which are no synths */
export const writtenSoundOf = ({ program }: UsedChannel): Sound | null => {
  if (program === undefined) return inEveryStyle(instruments.basic.default())
  return noiseEffects.has(program) ? null : synthsForProgramNumber(program)
}
