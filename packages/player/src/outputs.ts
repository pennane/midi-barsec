import { channelsWithNotes, MidiParser } from 'parser'
import { CHANNEL_COUNT, DRUM_CHANNEL } from './constants'
import {
  DrumGroup,
  drumGroupsWithNotes
} from './processors/percussion/drumGroups'

/** The sound can be watched even while the gate keeps it from being heard */
export type Output = {
  sound: GainNode
  gate: GainNode
}

/** Stay the same for every song, so they can be watched from outside */
export type Outputs = {
  channels: readonly Output[]
  drums: Record<DrumGroup, Output>
}

export type UsedOutputs = {
  channels: readonly number[]
  drums: readonly DrumGroup[]
}

const createOutput = (audioContext: AudioContext): Output => {
  const sound = audioContext.createGain()
  const gate = audioContext.createGain()
  sound.connect(gate)
  return { sound, gate }
}

export function createOutputs(
  audioContext: AudioContext,
  destination: AudioNode
): Outputs {
  const channels = Array.from({ length: CHANNEL_COUNT }, () => {
    const output = createOutput(audioContext)
    output.gate.connect(destination)
    return output
  })

  return {
    channels,
    drums: {
      kick: createOutput(audioContext),
      snare: createOutput(audioContext),
      toms: createOutput(audioContext),
      hiHat: createOutput(audioContext),
      cymbals: createOutput(audioContext),
      percussion: createOutput(audioContext)
    }
  }
}

export const findUsedOutputs = (midi: MidiParser): UsedOutputs => ({
  channels: channelsWithNotes(midi).filter(
    (channel) => channel !== DRUM_CHANNEL
  ),
  drums: drumGroupsWithNotes(midi)
})
