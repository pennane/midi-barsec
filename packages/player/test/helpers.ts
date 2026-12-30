import { Spec, Util } from 'parser'
import { vi } from 'vitest'
import { createPlayer } from '../src'
import { PlaybackContext } from '../src/models'
import { createOutputs } from '../src/outputs'

/**
 * Remembers the last value set, ignoring when it was scheduled.
 * Ramps only count when they go higher, so an envelope reads as its peak.
 */
const createFakeParam = (value: number) => ({
  value,
  inputs: [] as FakeNode[],
  lastChangeAt: 0,
  fadeStartedAt: undefined as number | undefined,
  setValueAtTime(value: number, time: number) {
    this.value = value
    this.lastChangeAt = time
  },
  /** Like in real audio, a ramp starts from the previous change */
  linearRampToValueAtTime(value: number, time: number) {
    if (value < this.value) this.fadeStartedAt = this.lastChangeAt
    this.value = Math.max(this.value, value)
    this.lastChangeAt = time
  },
  exponentialRampToValueAtTime(value: number, time: number) {
    this.linearRampToValueAtTime(value, time)
  },
  setTargetAtTime(value: number, time: number) {
    this.setValueAtTime(value, time)
  },
  cancelScheduledValues() {}
})

const createFakeNode = () => ({
  gain: createFakeParam(1),
  frequency: createFakeParam(0),
  detune: createFakeParam(0),
  pan: createFakeParam(0),
  Q: createFakeParam(1),
  delayTime: createFakeParam(0),
  threshold: createFakeParam(-24),
  knee: createFakeParam(30),
  ratio: createFakeParam(12),
  attack: createFakeParam(0.003),
  release: createFakeParam(0.25),
  output: undefined as unknown,
  connect(destination: object) {
    if ('inputs' in destination) {
      ;(destination.inputs as unknown[]).push(this)
    } else {
      this.output = destination
    }
  },
  /** A disconnected node is not heard */
  disconnect() {
    this.output = { gain: { value: 0 } }
  },
  startedAt: 0,
  start(time: number) {
    this.startedAt = time
  },
  stopped: false,
  stop() {
    this.stopped = true
  }
})

type FakeNode = {
  gain: { value: number; fadeStartedAt?: number }
  detune: { inputs: FakeNode[] }
  output: unknown
}

/** How loud a sound is after every gain between it and the output */
export const loudnessOf = (node: FakeNode): number =>
  node.gain.value * (node.output ? loudnessOf(node.output as FakeNode) : 1)

export const fadeStartOf = (node: FakeNode): number | undefined =>
  node.gain.fadeStartedAt ??
  (node.output ? fadeStartOf(node.output as FakeNode) : undefined)

export const vibratoCentsOf = (oscillator: FakeNode): number =>
  oscillator.detune.inputs[0]?.gain.value ?? 0

/** Created oscillators are collected in order */
const createFakeAudio = () => {
  const oscillators: ReturnType<typeof createFakeNode>[] = []
  const noises: ReturnType<typeof createFakeNode>[] = []

  const audioContext = {
    currentTime: 0,
    state: 'running',
    audioWorklet: { addModule: async () => {} },
    createGain: createFakeNode,
    createStereoPanner: createFakeNode,
    createBiquadFilter: createFakeNode,
    createConvolver: createFakeNode,
    createDelay: createFakeNode,
    createDynamicsCompressor: createFakeNode,
    sampleRate: 10,
    createBuffer: (channelCount: number, length: number) => {
      const channels = Array.from(
        { length: channelCount },
        () => new Float32Array(length)
      )
      return { getChannelData: (channel: number) => channels[channel] }
    },
    createBufferSource: () => {
      const noise = createFakeNode()
      noises.push(noise)
      return noise
    },
    createOscillator: () => {
      const oscillator = createFakeNode()
      oscillators.push(oscillator)
      return oscillator
    }
  }

  return { audioContext, oscillators, noises, gainNode: createFakeNode() }
}

/** For testing single events */
export const createTestContext = () => {
  const { audioContext, oscillators, noises, gainNode } = createFakeAudio()

  const ctx = {
    strategies: {
      style: 'chiptune',
      channelSounds: {},
      reverb: 'as written',
      percussion: { type: 'enabled' },
      mix: { type: 'enabled' },
      pedal: { type: 'enabled' },
      vibrato: { type: 'enabled' }
    },
    audioContext,
    outputs: createOutputs(
      audioContext as unknown as AudioContext,
      gainNode as unknown as GainNode,
      createFakeNode() as unknown as AudioNode
    ),
    drumBuses: new Map(),
    vibrato: createFakeNode(),
    channels: new Map(),
    scheduledTime: 0,
    emit: () => {}
  } as unknown as PlaybackContext

  return { ctx, oscillators, noises }
}

type SongEvent = [millisecondsAfterPrevious: number, event: Spec.MidiTrackEvent]

/** For testing playback of a whole song. Time only moves with `advanceTo`. */
export const createTestPlayer = async (...song: SongEvent[]) => {
  const { audioContext, oscillators, gainNode } = createFakeAudio()

  let tick = () => {}
  vi.stubGlobal(
    'AudioWorkletNode',
    class {
      port = {
        set onmessage(onTick: () => void) {
          tick = onTick
        }
      }
      connect() {}
    }
  )

  vi.stubGlobal('OscillatorNode', function () {
    return createFakeNode()
  })

  const rendered: ReturnType<typeof createFakeAudio>['oscillators'][] = []
  vi.stubGlobal('OfflineAudioContext', function (_: number, length: number) {
    const { audioContext, oscillators } = createFakeAudio()
    return {
      ...audioContext,
      destination: createFakeNode(),
      startRendering: async () => {
        rendered.push(oscillators)
        return audioContext.createBuffer(2, length)
      }
    }
  })

  const division = 500 // makes one tick a millisecond at the default tempo
  function* reader() {
    for (const [deltaTime, event] of song) yield { deltaTime, event }
  }

  const player = createPlayer(
    audioContext as unknown as AudioContext,
    gainNode as unknown as GainNode
  )
  const midi = {
    header: { format: 0, numberOfTracks: 1, division },
    reader,
    duration: () => Util.calculateMidiDuration(reader(), division)
  }
  await player.load(midi)

  const advanceTo = (seconds: number) => {
    audioContext.currentTime = seconds
    tick()
  }

  return {
    player,
    midi,
    oscillators,
    advanceTo,
    /** Of each section, timed from its start */
    rendered
  }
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

export const channelPressure = (pressure: number): Spec.MidiChannelMessage => ({
  type: Spec.EventType.Midi,
  messageType: Spec.MidiChannelVoiceMessageType.ChannelPressure,
  channel: 0,
  data1: pressure
})

export const programChange = (
  program: Spec.GeneralMidiInstrument.Instrument
): Spec.MidiChannelMessage => ({
  type: Spec.EventType.Midi,
  messageType: Spec.MidiChannelVoiceMessageType.ProgramChange,
  channel: 0,
  data1: program
})

export const endOfTrack = (): Spec.MetaEvent => ({
  type: Spec.EventType.Meta,
  metaType: Spec.MetaEventType.EndOfTrack,
  data: new DataView(new ArrayBuffer(0))
})

export const setTempo = (bpm: number): Spec.MetaEvent => {
  const microsecondsPerBeat = 60_000_000 / bpm
  const data = new DataView(new ArrayBuffer(3))
  data.setUint8(0, microsecondsPerBeat >> 16)
  data.setUint16(1, microsecondsPerBeat & 0xffff)

  return {
    type: Spec.EventType.Meta,
    metaType: Spec.MetaEventType.SetTempo,
    data
  }
}

export const timeSignature = (
  beatsPerBar: number,
  beatsPerWholeNote: number
): Spec.MetaEvent => ({
  type: Spec.EventType.Meta,
  metaType: Spec.MetaEventType.TimeSignature,
  data: new DataView(
    Uint8Array.of(beatsPerBar, Math.log2(beatsPerWholeNote), 24, 8).buffer
  )
})
