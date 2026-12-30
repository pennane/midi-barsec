import { MidiParser, Spec } from 'parser'
import { CHANNEL_COUNT, DRUM_CHANNEL } from './constants'
import {
  DRUM_GROUPS,
  DrumGroup,
  drumGroupsWithNotes
} from './drums/drumGroups'
import { isEffectiveNoteOn, isProgramChangeEvent } from './typeGuards'

/** The sound can be watched even while the gate keeps it from being heard */
export type Output = {
  sound: GainNode
  gate: GainNode
}

export type ChannelOutput = Output & {
  /** Comes after the gate, so silencing a channel silences its reverb too */
  reverbSend: GainNode
}

/** Stay the same for every song, so they can be watched from outside */
export type Outputs = {
  channels: readonly ChannelOutput[]
  drums: Record<DrumGroup, Output>
}

/** The number of a channel, or a group of drums */
export type Part = number | DrumGroup

export const outputOf = ({ channels, drums }: Outputs, part: Part): Output =>
  typeof part === 'number' ? channels[part] : drums[part]

export const allOutputs = ({ channels, drums }: Outputs): readonly Output[] => [
  ...channels,
  ...DRUM_GROUPS.map((group) => drums[group])
]

export type UsedChannel = {
  channel: number
  /** Of its first note, a few songs change it later */
  program?: Spec.GeneralMidiInstrument.Instrument
}

export type UsedOutputs = {
  channels: readonly UsedChannel[]
  drums: readonly DrumGroup[]
}

const createOutput = (audioContext: BaseAudioContext): Output => {
  const sound = audioContext.createGain()
  const gate = audioContext.createGain()
  sound.connect(gate)
  return { sound, gate }
}

export function createOutputs(
  audioContext: BaseAudioContext,
  destination: AudioNode,
  reverbInput: AudioNode
): Outputs {
  const channels = Array.from({ length: CHANNEL_COUNT }, () => {
    const output = createOutput(audioContext)
    const reverbSend = audioContext.createGain()
    reverbSend.gain.value = 0
    output.gate.connect(reverbSend)
    reverbSend.connect(reverbInput)
    output.gate.connect(destination)
    return { ...output, reverbSend }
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

/** Drops the levels an earlier playback left, also the ones still queued */
export function resetReverbSends(
  { channels }: Outputs,
  level: number,
  atSeconds: number
): void {
  for (const { reverbSend } of channels) {
    reverbSend.gain.cancelScheduledValues(atSeconds)
    reverbSend.gain.setValueAtTime(level, atSeconds)
  }
}

function findUsedChannels(midi: MidiParser): UsedChannel[] {
  const programs = new Map<number, Spec.GeneralMidiInstrument.Instrument>()
  const used = new Map<number, UsedChannel>()

  for (const { event } of midi.reader()) {
    if (isProgramChangeEvent(event)) {
      programs.set(
        event.channel,
        event.data1 as Spec.GeneralMidiInstrument.Instrument
      )
    } else if (isEffectiveNoteOn(event) && !used.has(event.channel)) {
      const { channel } = event
      used.set(channel, { channel, program: programs.get(channel) })
    }
  }

  return [...used.values()].sort((a, b) => a.channel - b.channel)
}

export const findUsedOutputs = (midi: MidiParser): UsedOutputs => ({
  channels: findUsedChannels(midi).filter(
    ({ channel }) => channel !== DRUM_CHANNEL
  ),
  drums: drumGroupsWithNotes(midi)
})
