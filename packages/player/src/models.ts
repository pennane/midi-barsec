import { MidiParser, SongText, Spec } from 'parser'
import { AmpConfig } from './sounds/amp'
import { Subscriber } from './eventEmitter'
import { Output, Outputs, UsedOutputs } from './outputs'
import { DrumGroup } from './drums/drumGroups'
import { Beat } from './songBeats'
import { SongNote } from './songNotes'
import { Synth, SynthConfig } from './sounds/synth'

export type MidiPlayerEventMap = {
  progressUpdate: {
    position: number
    duration: number
    currentTime: number
    isPlaying: boolean
  }
  announcement: SongText
  /** Sent when the note is queued, so usually before it is heard */
  noteQueued: {
    output: Output
    startSeconds: number
  }
  /** The song played to its end */
  ended: undefined
}
export type MidiPlayerEventType = keyof MidiPlayerEventMap

export type SoundStyle = 'chiptune' | 'rich'

/** What it is like in each style */
export type Sound = Record<SoundStyle, Synth>
/** Channels without one play what the song asks for */
export type ChannelSounds = { [channel: number]: Sound | undefined }

export type ReverbAmount = 'off' | 'as written' | 'more'

/** What a song's controllers change, each can be ignored on its own */
export type ControllerGroup = 'mix' | 'pedal' | 'vibrato'

export type MidiPlayerStrategies = {
  style: SoundStyle
  channelSounds: ChannelSounds
  reverb: ReverbAmount
  percussion: { type: 'enabled' } | { type: 'disabled' }
} & Record<ControllerGroup, { type: 'enabled' } | { type: 'disabled' }>

export type MidiPlayer = {
  pause: () => void
  play: () => Promise<void>
  position: () => MidiPlayerEventMap['progressUpdate']
  duration: () => number
  isPlaying(): boolean
  seek: (position: number) => void
  load: (midi: MidiParser) => Promise<MidiPlayer>
  /** Repeats without a gap, and without `ended` */
  setRepeating: (isRepeating: boolean) => void
  updateStrategies: (
    strategies: Partial<Omit<MidiPlayerStrategies, 'channelSounds'>>
  ) => void
  currentStrategies(): MidiPlayerStrategies
  /** Doesn't interrupt a song that plays none of the changed sounds */
  setChannelSounds: (channelSounds: ChannelSounds) => void
  /** A few notes to hear what a sound is like */
  playSample: (synth: SynthConfig) => void
  outputs: Outputs
  /** The ones the loaded song plays something on */
  usedOutputs(): UsedOutputs
  notes(): readonly SongNote[]
  beats(): readonly Beat[]
  isHeard(output: Output): boolean
  /** Lasts until another song is loaded */
  setHeard(output: Output, isHeard: boolean): void
  /** 1 is as loud as the song asks */
  volumeOf(output: Output): number
  /** Lasts until another song is loaded */
  setVolume(output: Output, volume: number): void
  /**
   * The whole loaded song as it would be heard now, without playing it.
   * Progress goes up to 1.
   */
  render(onProgress: (progress: number) => void): Promise<AudioBuffer>
} & Subscriber<MidiPlayerEventMap>

export type Note = {
  releaseGain: GainNode
  /** Everything that has to be stopped */
  sources: AudioScheduledSourceNode[]
  /** The ones that follow the pitch bend */
  pitched: OscillatorNode[]
  noteNumber: number
  baseFrequency: number
  /** Only the sustain pedal keeps the note sounding */
  keyReleased: boolean
}

/** What an instrument needs to know about the playback */
export type SoundContext = Pick<
  PlaybackContext,
  'audioContext' | 'scheduledTime'
>

/** What an instrument needs to know about its channel */
export type SoundChannel = Pick<
  Channel,
  | 'gain'
  | 'panner'
  | 'vibratoCents'
  | 'notes'
  | 'amps'
  | 'pitchBend'
  | 'pitchBendRange'
>

export type Instrument = {
  playNote(
    ctx: SoundContext,
    channel: SoundChannel,
    opts: { noteNumber: number; velocity: number }
  ): Note
  stopNote(
    ctx: SoundContext,
    channel: SoundChannel,
    note: Note,
    opts: { reapplied: boolean }
  ): void
}

export type Channel = {
  gain: GainNode
  panner: StereoPannerNode
  vibratoCents: GainNode
  instrument: (ctx: PlaybackContext) => Instrument
  updateProgram: (programNumber: Spec.GeneralMidiInstrument.Instrument) => void
  notes: Map<number, Note>
  amps: Map<AmpConfig, AudioNode>
  pedalDown: boolean
  /** 0.0–1.0 */
  volume: number
  /** -8192–8191, center 0 */
  pitchBend: number
  /** How far a full bend goes */
  pitchBendRange: { semitones: number; cents: number }
  /** The setting that the next data entry changes */
  registeredParameter: { msb: number; lsb: number }
  /** 0.0–1.0 */
  expression: number
  /** 0.0–1.0 */
  pressure: number
}

export type PlaybackContext = {
  strategies: MidiPlayerStrategies
  audioContext: BaseAudioContext
  outputs: Outputs
  drumBuses: Map<DrumGroup, GainNode>
  vibrato: OscillatorNode
  channels: Map<number, Channel>
  eventIterator: Iterator<Spec.MTrkEvent, void, void>
  division: number
  isKaraoke: boolean
  tickDuration: number
  scheduledTime: number
  startTime: number
  /** Replaced or finished, nothing more should come from it */
  stopped: boolean
  emit: <T extends MidiPlayerEventType>(
    type: T,
    detail: MidiPlayerEventMap[T]
  ) => void
}

export type PlayerState = {
  midi: MidiParser
  usedOutputs: UsedOutputs
  notes: readonly SongNote[]
  beats: readonly Beat[]
  isKaraoke: boolean
  playbackContext: PlaybackContext | null
  /** Queued to start when the current round ends, if the song repeats */
  nextRound: PlaybackContext | null
  isPlaying: boolean
  pausedPosition: number
}

export type EventProcessor<T> = (ctx: PlaybackContext, event: T) => void
export type EventProcessorPredicate<IN, OUT extends IN> = [
  pred: (event: IN) => event is OUT,
  EventProcessor<OUT>
]
