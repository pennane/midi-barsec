import { Spec } from 'parser'
import {
  createSynth,
  Envelope,
  oneWave,
  PLAIN,
  SOLO,
  Synth
} from './synth'

const {
  AcousticGrandPiano,
  BrightAcousticPiano,
  ElectricGrandPiano,
  HonkyTonkPiano,
  ElectricPiano1,
  ElectricPiano2,
  ChoirAahs,
  VoiceOohs,
  SynthVoice,
  SopranoSax,
  AltoSax,
  TenorSax,
  BaritoneSax,
  BrassSection,
  SynthBrass1,
  SynthBrass2,
  NylonStringGuitar,
  ElectricMutedGuitar,
  Violin,
  Fiddle,
  DistortionGuitar,
  OverdrivenGuitar,
  StringEnsemble1,
  StringEnsemble2,
  SynthStrings1,
  SynthStrings2,
  Cello,
  Piccolo,
  Flute,
  Recorder,
  DrawbarOrgan,
  PercussiveOrgan,
  RockOrgan,
  ChurchOrgan
} = Spec.GeneralMidiInstrument.Instrument

const ACOUSTIC_PIANOS: number[] = [
  AcousticGrandPiano,
  BrightAcousticPiano,
  ElectricGrandPiano,
  HonkyTonkPiano
]

const ELECTRIC_PIANOS: number[] = [ElectricPiano1, ElectricPiano2]

const STRING_SECTIONS: number[] = [
  StringEnsemble1,
  StringEnsemble2,
  SynthStrings1,
  SynthStrings2
]

const VOICES: number[] = [ChoirAahs, VoiceOohs, SynthVoice]

const SAXES: number[] = [SopranoSax, AltoSax, TenorSax, BaritoneSax]

const BRASS_SECTIONS: number[] = [BrassSection, SynthBrass1, SynthBrass2]

const ELECTRIC_ORGANS: number[] = [DrawbarOrgan, PercussiveOrgan, RockOrgan]

const FLUTES: number[] = [Piccolo, Flute, Recorder]

/** Where a string is plucked decides which of its harmonics are missing */
const pluckedAt = (shareOfLength: number): number[] =>
  Array.from({ length: 40 }, (_, i) => {
    const harmonic = i + 1
    const strength = Math.sin(harmonic * Math.PI * shareOfLength)
    return Math.abs(strength) / harmonic / Math.sin(Math.PI * shareOfLength)
  })

/** Only heard at the start of a note, as the key goes down */
const keyClick: Envelope = {
  attack: 0.003,
  decay: 0.02,
  sustain: { type: 'hold', level: 0.01 }
}

const acousticPiano = createSynth({
  ...PLAIN,
  waves: oneWave([
    1, 0.75, 0.5, 0.42, 0.3, 0.24, 0.09, 0.05, 0.11, 0.1, 0.08, 0.07, 0.05,
    0.03, 0.03, 0.04, 0.035, 0.03, 0.025, 0.02, 0.018, 0.016, 0.014, 0.012, 0.01
  ]),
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

const electricPiano = createSynth({
  ...PLAIN,
  waves: oneWave([1, 0.22, 0.32, 0.06, 0.12, 0.03, 0.05, 0.02, 0.03]),
  players: SOLO,
  filter: {
    type: 'closing',
    startHarmonic: 10,
    endHarmonic: 3,
    closeSeconds: 0.7,
    softestBrightness: 0.3
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.003,
    decay: 0.25,
    sustain: { type: 'ring', level: 0.65, seconds: 5, halvingSemitones: 24 },
    release: 0.18
  },
  gainMultiplier: 1.2
})

const nylonGuitar = createSynth({
  ...PLAIN,
  waves: oneWave(pluckedAt(1 / 3)),
  players: SOLO,
  filter: {
    type: 'closing',
    startHarmonic: 14,
    endHarmonic: 3,
    closeSeconds: 0.35,
    softestBrightness: 0.5
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.004,
    decay: 0.08,
    sustain: { type: 'ring', level: 0.6, seconds: 2.2, halvingSemitones: 24 },
    release: 0.18
  },
  gainMultiplier: 0.69
})

const guitar = createSynth({
  ...PLAIN,
  waves: oneWave(pluckedAt(1 / 5)),
  players: SOLO,
  filter: {
    type: 'closing',
    startHarmonic: 40,
    endHarmonic: 8,
    closeSeconds: 0.8,
    softestBrightness: 0.4
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.003,
    decay: 0.07,
    sustain: { type: 'ring', level: 0.6, seconds: 3, halvingSemitones: 24 },
    release: 0.15
  },
  gainMultiplier: 0.98
})

const mutedGuitar = createSynth({
  ...PLAIN,
  waves: oneWave(pluckedAt(1 / 5)),
  players: SOLO,
  filter: {
    type: 'closing',
    startHarmonic: 20,
    endHarmonic: 5,
    closeSeconds: 0.15,
    softestBrightness: 0.4
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.003,
    decay: 0.03,
    sustain: { type: 'ring', level: 0.6, seconds: 0.4, halvingSemitones: 24 },
    release: 0.06
  },
  gainMultiplier: 1.5
})

const overdrivenGuitar = createSynth({
  ...PLAIN,
  waves: oneWave('sawtooth'),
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
  ...PLAIN,
  waves: oneWave('sawtooth'),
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
  ...PLAIN,
  waves: oneWave('sawtooth'),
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
  ...PLAIN,
  waves: oneWave('sawtooth'),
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

const choir = createSynth({
  ...PLAIN,
  waves: oneWave('sawtooth'),
  players: [
    { cents: -11, delaySeconds: 0 },
    { cents: 0, delaySeconds: 0.004 },
    { cents: 10, delaySeconds: 0.009 }
  ],
  filter: {
    type: 'vowel',
    body: { highCutHz: 600, level: 0.24 },
    resonances: [
      { hz: 700, sharpness: 5, level: 2 },
      { hz: 1150, sharpness: 7, level: 1.4 },
      { hz: 2700, sharpness: 8, level: 0.8 }
    ]
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.08,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.35
  },
  gainMultiplier: 0.93
})

const sax = createSynth({
  ...PLAIN,
  waves: oneWave('sawtooth'),
  players: SOLO,
  filter: {
    type: 'body',
    resonances: [
      { hz: 1100, sharpness: 1.5, boostDb: 5 },
      { hz: 2900, sharpness: 2, boostDb: 5 }
    ],
    highCutHz: 5000
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.025,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.12
  },
  gainMultiplier: 1
})

const trumpet = createSynth({
  ...PLAIN,
  waves: oneWave('sawtooth'),
  players: SOLO,
  filter: {
    type: 'opening',
    startHarmonic: 1.5,
    endHarmonic: 9,
    lowestEndHz: 1200,
    openSeconds: 0.06,
    softestBrightness: 0.55
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.015,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.12
  },
  gainMultiplier: 1.57
})

const brassSection = createSynth({
  ...PLAIN,
  waves: oneWave('sawtooth'),
  players: [
    { cents: -7, delaySeconds: 0 },
    { cents: 0, delaySeconds: 0.003 },
    { cents: 7, delaySeconds: 0.007 }
  ],
  filter: {
    type: 'opening',
    startHarmonic: 1.2,
    endHarmonic: 7,
    lowestEndHz: 1200,
    openSeconds: 0.09,
    softestBrightness: 0.55
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.025,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.18
  },
  gainMultiplier: 0.93
})

/** The chiptune one sounds the most like a flute, it only needed a player */
const flute = createSynth({
  waves: oneWave('triangle'),
  players: SOLO,
  vibrato: { type: 'delayed', cents: 14 },
  breath: { type: 'noise', level: 0.084 },
  filter: { type: 'open' },
  output: { type: 'clean' },
  envelope: {
    attack: 0.01,
    decay: 0.1,
    sustain: { type: 'hold', level: 0.75 },
    release: 0.2
  },
  gainMultiplier: 0.8
})

const electricOrgan = createSynth({
  ...PLAIN,
  waves: [
    ...oneWave('sine'),
    {
      shape: 'sine',
      semitones: -12,
      level: 0.8,
      envelope: { type: 'shared' }
    },
    { shape: 'sine', semitones: 19, level: 0.5, envelope: { type: 'shared' } },
    {
      shape: 'square',
      semitones: 36,
      level: 0.12,
      envelope: { type: 'own', envelope: keyClick }
    }
  ],
  players: SOLO,
  filter: { type: 'open' },
  output: { type: 'clean' },
  envelope: {
    attack: 0.003,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.05
  },
  gainMultiplier: 0.57
})

const churchOrgan = createSynth({
  ...PLAIN,
  waves: [
    ...oneWave('sine'),
    { shape: 'sine', semitones: 12, level: 0.6, envelope: { type: 'shared' } },
    { shape: 'sine', semitones: 19, level: 0.4, envelope: { type: 'shared' } }
  ],
  players: SOLO,
  filter: { type: 'open' },
  output: { type: 'clean' },
  envelope: {
    attack: 0.005,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.06
  },
  gainMultiplier: 0.59
})

const violin = createSynth({
  ...PLAIN,
  waves: oneWave('sawtooth'),
  players: SOLO,
  vibrato: { type: 'delayed', cents: 16 },
  filter: {
    type: 'body',
    resonances: [
      { hz: 460, sharpness: 1.5, boostDb: 4 },
      { hz: 2800, sharpness: 1.5, boostDb: 4 }
    ],
    highCutHz: 5500
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.05,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.18
  },
  gainMultiplier: 0.51
})

const cello = createSynth({
  ...PLAIN,
  waves: oneWave('sawtooth'),
  players: SOLO,
  filter: {
    type: 'body',
    resonances: [
      { hz: 250, sharpness: 1.5, boostDb: 5 },
      { hz: 1500, sharpness: 2, boostDb: 4 }
    ],
    highCutHz: 3000
  },
  output: { type: 'clean' },
  envelope: {
    attack: 0.08,
    decay: 0,
    sustain: { type: 'hold', level: 1 },
    release: 0.25
  },
  gainMultiplier: 0.49
})

export const richSynthForProgramNumber = (
  programNumber: number
): Synth | undefined => {
  if (ACOUSTIC_PIANOS.includes(programNumber)) return acousticPiano
  if (ELECTRIC_PIANOS.includes(programNumber)) return electricPiano
  if (ELECTRIC_ORGANS.includes(programNumber)) return electricOrgan
  if (programNumber === ChurchOrgan) return churchOrgan
  if (programNumber === Cello) return cello
  if (programNumber === Violin || programNumber === Fiddle) return violin
  if (FLUTES.includes(programNumber)) return flute
  if (VOICES.includes(programNumber)) return choir
  if (SAXES.includes(programNumber)) return sax
  if (STRING_SECTIONS.includes(programNumber)) return stringSection
  if (BRASS_SECTIONS.includes(programNumber)) return brassSection
  if (Spec.GeneralMidiInstrument.isBrass(programNumber)) return trumpet
  if (programNumber === NylonStringGuitar) return nylonGuitar
  if (programNumber === ElectricMutedGuitar) return mutedGuitar
  if (programNumber === OverdrivenGuitar) return overdrivenGuitar
  if (programNumber === DistortionGuitar) return distortionGuitar
  if (Spec.GeneralMidiInstrument.isGuitar(programNumber)) return guitar
  if (Spec.GeneralMidiInstrument.isBass(programNumber)) return bass
}
