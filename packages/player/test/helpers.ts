import { Spec } from 'parser'
import { PlaybackContext } from '../src/models'

/** Remembers the last value set, ignoring when it was scheduled */
const createFakeParam = () => ({
  value: 0,
  setValueAtTime(value: number) {
    this.value = value
  }
})

const createFakeNode = () => ({
  gain: createFakeParam(),
  frequency: createFakeParam(),
  pan: createFakeParam(),
  connect() {},
  start() {}
})

/** A playback context with fake audio. Created oscillators are collected in order. */
export const createTestContext = () => {
  const oscillators: ReturnType<typeof createFakeNode>[] = []

  const ctx = {
    strategies: {
      instruments: { type: 'instruments' },
      percussion: { type: 'enabled' },
      controllers: { type: 'enabled' }
    },
    audioContext: {
      createGain: createFakeNode,
      createStereoPanner: createFakeNode,
      createOscillator: () => {
        const oscillator = createFakeNode()
        oscillators.push(oscillator)
        return oscillator
      }
    },
    gainNode: createFakeNode(),
    channels: new Map(),
    scheduledTime: 0
  } as unknown as PlaybackContext

  return { ctx, oscillators }
}

export const noteOn = (noteNumber: number): Spec.MidiChannelMessage => ({
  type: Spec.EventType.Midi,
  messageType: Spec.MidiChannelVoiceMessageType.NoteOn,
  channel: 0,
  data1: noteNumber,
  data2: 127
})

export const controlChange = (
  controller: Spec.MidiControllerChange,
  value: number
): Spec.MidiChannelMessage => ({
  type: Spec.EventType.Midi,
  messageType: Spec.MidiChannelVoiceMessageType.ControlChange,
  channel: 0,
  data1: controller,
  data2: value
})
