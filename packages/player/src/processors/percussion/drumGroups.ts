import { MidiParser, Spec } from 'parser'
import { PlaybackContext } from '../../models'
import { isEffectiveNoteOn, isPercussionEvent } from '../../typeGuards'
import { getOrCreateChannel } from '../lib'
import { DRUM_KIT } from './drumKit'

const drum = Spec.GeneralMidiInstrument.Percussion

export const DRUM_GROUPS = [
  'kick',
  'snare',
  'toms',
  'hiHat',
  'cymbals',
  'percussion'
] as const
export type DrumGroup = (typeof DRUM_GROUPS)[number]

const GROUP_BY_DRUM: {
  [key in Spec.GeneralMidiInstrument.Percussion]?: DrumGroup
} = {
  [drum.AcousticBassDrum]: 'kick',
  [drum.BassDrum1]: 'kick',

  [drum.AcousticSnare]: 'snare',
  [drum.ElectricSnare]: 'snare',
  [drum.SideStick]: 'snare',
  [drum.HandClap]: 'snare',

  [drum.LowFloorTom]: 'toms',
  [drum.HighFloorTom]: 'toms',
  [drum.LowTom]: 'toms',
  [drum.LowMidTom]: 'toms',
  [drum.HiMidTom]: 'toms',
  [drum.HighTom]: 'toms',

  [drum.ClosedHiHat]: 'hiHat',
  [drum.PedalHiHat]: 'hiHat',
  [drum.OpenHiHat]: 'hiHat',

  [drum.CrashCymbal1]: 'cymbals',
  [drum.CrashCymbal2]: 'cymbals',
  [drum.ChineseCymbal]: 'cymbals',
  [drum.SplashCymbal]: 'cymbals',
  [drum.RideCymbal1]: 'cymbals',
  [drum.RideCymbal2]: 'cymbals',
  [drum.RideBell]: 'cymbals'
}

export const drumGroupOf = (
  drum: Spec.GeneralMidiInstrument.Percussion
): DrumGroup => GROUP_BY_DRUM[drum] ?? 'percussion'

export function drumGroupsWithNotes(midi: MidiParser): DrumGroup[] {
  const groups = new Set<DrumGroup>()

  for (const { event } of midi.reader()) {
    if (!isPercussionEvent(event) || !isEffectiveNoteOn(event)) continue
    const drum = event.data1 as Spec.GeneralMidiInstrument.Percussion
    if (drum in DRUM_KIT) groups.add(drumGroupOf(drum))
  }

  return DRUM_GROUPS.filter((group) => groups.has(group))
}

/** Drums go through their own output first, and then through their channel */
export function getOrCreateDrumBus(
  ctx: PlaybackContext,
  channelIndex: number,
  group: DrumGroup
): GainNode {
  const existing = ctx.drumBuses.get(group)
  if (existing) return existing

  const bus = ctx.audioContext.createGain()
  const { sound, gate } = ctx.outputs.drums[group]
  bus.connect(sound)
  gate.disconnect() // from the channel of the previous playback
  gate.connect(getOrCreateChannel(ctx, channelIndex).panner)
  ctx.drumBuses.set(group, bus)
  return bus
}
