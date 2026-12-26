import { Spec } from 'parser'
import { PlaybackContext } from '../src/models'

/**
 * Remembers the last value set, ignoring when it was scheduled.
 * Ramps only count when they go higher, so an envelope reads as its peak.
 */
const createFakeParam = (value: number) => ({
  value,
  setValueAtTime(value: number) {
    this.value = value
  },
  linearRampToValueAtTime(value: number) {
    this.value = Math.max(this.value, value)
  },
  exponentialRampToValueAtTime(value: number) {
    this.value = Math.max(this.value, value)
  }
})

const createFakeNode = () => ({
  gain: createFakeParam(1),
  frequency: createFakeParam(0),
  pan: createFakeParam(0),
  output: undefined as unknown,
  connect(destination: unknown) {
    this.output = destination
  },
  start() {},
  stopped: false,
  stop() {
    this.stopped = true
  }
})

type FakeNode = ReturnType<typeof createFakeNode>

/** How loud a sound is after every gain between it and the output */
export const loudnessOf = (node: FakeNode): number =>
  node.gain.value * (node.output ? loudnessOf(node.output as FakeNode) : 1)

/** A playback context with fake audio. Created oscillators are collected in order. */
export const createTestContext = () => {
  const oscillators: FakeNode[] = []

  const ctx = {
    strategies: {
      instruments: { type: 'instruments' },
      percussion: { type: 'enabled' },
      controllers: { type: 'enabled' }
    },
    audioContext: {
      createGain: createFakeNode,
      createStereoPanner: createFakeNode,
      createBiquadFilter: createFakeNode,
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

export const noteOn = (
  noteNumber: number,
  channel = 0
): Spec.MidiChannelMessage => ({
  type: Spec.EventType.Midi,
  messageType: Spec.MidiChannelVoiceMessageType.NoteOn,
  channel,
  data1: noteNumber,
  data2: 127
})

export const noteOff = (noteNumber: number): Spec.MidiChannelMessage => ({
  type: Spec.EventType.Midi,
  messageType: Spec.MidiChannelVoiceMessageType.NoteOff,
  channel: 0,
  data1: noteNumber,
  data2: 0
})

export const controlChange = (
  controller: Spec.MidiControllerChange,
  value: number,
  channel = 0
): Spec.MidiChannelMessage => ({
  type: Spec.EventType.Midi,
  messageType: Spec.MidiChannelVoiceMessageType.ControlChange,
  channel,
  data1: controller,
  data2: value
})

export const bendFullyUp = (): Spec.MidiChannelMessage => ({
  type: Spec.EventType.Midi,
  messageType: Spec.MidiChannelVoiceMessageType.PitchBendChange,
  channel: 0,
  data1: 127,
  data2: 127
})
