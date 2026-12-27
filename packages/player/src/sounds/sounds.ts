import { Spec } from 'parser'
import { instruments, synthsForProgramNumber } from './instruments'
import { MidiPlayerStrategies, SoundStyle } from '../models'
import { UsedChannel } from '../outputs'
import { noiseEffects } from './soundEffects'
import { createSynth, Synth, SynthConfig } from './synth'

const program = Spec.GeneralMidiInstrument.Instrument

const plainWave = (synth: Synth): Record<SoundStyle, Synth> => ({
  chiptune: synth,
  rich: synth
})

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
  sine: plainWave(instruments.basic.sine()),
  triangle: plainWave(instruments.basic.triangle()),
  sawtooth: plainWave(instruments.basic.sawtooth()),
  square: plainWave(instruments.basic.square())
}

export type SoundName = keyof typeof SOUNDS
export const isSoundName = (name: string): name is SoundName => name in SOUNDS

export type OwnSoundId = `own ${string}`
export type OwnSound = { name: string; synth: SynthConfig }
export type OwnSounds = ReadonlyMap<OwnSoundId, OwnSound>
export const isOwnSoundId = (name: string): name is OwnSoundId =>
  name.startsWith('own ')

export type SoundChoice = SoundName | OwnSoundId | 'as written'
export type ChannelSounds = { [channel: number]: SoundChoice | undefined }

/** Songs can still ask for an own sound that has been removed */
const isAvailable = (
  { ownSounds }: MidiPlayerStrategies,
  sound: SoundChoice
): boolean => !isOwnSoundId(sound) || ownSounds.has(sound)

/** For every channel without a sound of its own */
export const songSoundOf = (strategies: MidiPlayerStrategies): SoundChoice =>
  isAvailable(strategies, strategies.playAs) ? strategies.playAs : 'as written'

export const soundOf = (
  strategies: MidiPlayerStrategies,
  channel: number
): SoundChoice => {
  const sound = strategies.channelSounds[channel]
  return sound && isAvailable(strategies, sound)
    ? sound
    : songSoundOf(strategies)
}

const ownSynths = new WeakMap<SynthConfig, Synth>()

const getOrCreateOwnSynth = (config: SynthConfig): Synth => {
  const synth = ownSynths.get(config) ?? createSynth(config)
  ownSynths.set(config, synth)
  return synth
}

/** Nothing when the channel plays as written */
export const synthOf = (
  strategies: MidiPlayerStrategies,
  channel: number
): Synth | undefined => {
  const sound = soundOf(strategies, channel)
  if (sound === 'as written') return undefined
  if (!isOwnSoundId(sound)) return SOUNDS[sound][strategies.style]

  const ownSound = strategies.ownSounds.get(sound)
  return ownSound && getOrCreateOwnSynth(ownSound.synth)
}

/** What a channel is playing, or `null` for noises, which are no synths */
export const synthConfigOf = (
  strategies: MidiPlayerStrategies,
  { channel, program }: UsedChannel
): SynthConfig | null => {
  const picked = synthOf(strategies, channel)
  if (picked) return picked.config
  if (program === undefined) return instruments.basic.default().config
  if (noiseEffects.has(program)) return null
  return synthsForProgramNumber(program)[strategies.style].config
}
