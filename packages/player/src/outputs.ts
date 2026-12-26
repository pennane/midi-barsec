import { channelsWithNotes, MidiParser } from 'parser'
import { CHANNEL_COUNT, DRUM_CHANNEL } from './constants'
import {
  DrumGroup,
  drumGroupsWithNotes
} from './processors/percussion/drumGroups'

/** Stay the same for every song, so they can be listened to from outside */
export type Outputs = {
  channels: readonly GainNode[]
  drums: Record<DrumGroup, GainNode>
}

export type UsedOutputs = {
  channels: readonly number[]
  drums: readonly DrumGroup[]
}

export function createOutputs(
  audioContext: AudioContext,
  destination: AudioNode
): Outputs {
  const channels = Array.from({ length: CHANNEL_COUNT }, () => {
    const output = audioContext.createGain()
    output.connect(destination)
    return output
  })

  return {
    channels,
    drums: {
      kick: audioContext.createGain(),
      snare: audioContext.createGain(),
      toms: audioContext.createGain(),
      hiHat: audioContext.createGain(),
      cymbals: audioContext.createGain(),
      percussion: audioContext.createGain()
    }
  }
}

export const findUsedOutputs = (midi: MidiParser): UsedOutputs => ({
  channels: channelsWithNotes(midi).filter(
    (channel) => channel !== DRUM_CHANNEL
  ),
  drums: drumGroupsWithNotes(midi)
})
