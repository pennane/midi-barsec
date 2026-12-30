import { hasKaraokeText, MidiParser, Spec, Util } from 'parser'
import { DEFAULT_TEMPO, VIBRATO_HZ } from './constants'
import { processEvent } from './processors/eventProcessors'
import { announce } from './processors/metaProcessors'

import {
  MidiPlayerEventMap,
  MidiPlayerEventType,
  MidiPlayerStrategies,
  PlaybackContext,
  PlayerState
} from './models'
import { findUsedOutputs, Outputs, resetReverbSends } from './outputs'
import { reverbLevel } from './reverb'
import { findBeats } from './songBeats'
import { findNotes } from './songNotes'
import {
  isEffectiveNoteOff,
  isEffectiveNoteOn,
  isMidiEvent,
  isTempoEvent
} from './typeGuards'

export function calculatePosition(
  audioContext: BaseAudioContext,
  state: PlayerState
): number {
  if (!state.isPlaying || !state.playbackContext) return state.pausedPosition
  const elapsed = audioContext.currentTime - state.playbackContext.startTime
  const duration = state.midi.duration()
  return elapsed < duration ? elapsed / duration : 1
}

/** Tempo, instruments, volumes and such, but not notes or lyrics */
function isSetting(event: Spec.MidiTrackEvent): boolean {
  if (isTempoEvent(event)) return true
  return (
    isMidiEvent(event) && !isEffectiveNoteOn(event) && !isEffectiveNoteOff(event)
  )
}

/**
 * Reads the song up to the given time, applying only the settings on the way.
 * Leaves the context ready to continue from there.
 */
function fastForward(ctx: PlaybackContext, seconds: number) {
  const now = ctx.scheduledTime
  let songTime = 0

  while (true) {
    const next = ctx.eventIterator.next()
    if (next.done) return
    const { event, deltaTime } = next.value
    songTime += deltaTime * ctx.tickDuration

    if (songTime >= seconds) {
      ctx.scheduledTime = now + (songTime - seconds)
      processEvent(ctx, event)
      return
    }
    if (isSetting(event)) processEvent(ctx, event)
  }
}

type Emit = PlaybackContext['emit']

export function createContext(
  midi: MidiParser,
  isKaraoke: boolean,
  audioContext: BaseAudioContext,
  outputs: Outputs,
  strategies: MidiPlayerStrategies,
  startSeconds: number,
  emit: Emit
): PlaybackContext {
  const division = midi.header.division
  if (typeof division !== 'number') {
    throw new Error(
      'Unsupported division type. Only numerical division is supported.'
    )
  }

  resetReverbSends(outputs, reverbLevel(strategies.reverb, 0), startSeconds)

  const vibrato = new OscillatorNode(audioContext, { frequency: VIBRATO_HZ })
  vibrato.start()

  return {
    strategies,
    audioContext,
    outputs,
    vibrato,
    division,
    isKaraoke,
    tickDuration: Util.calculateTickDuration(DEFAULT_TEMPO, division),
    scheduledTime: startSeconds,
    channels: new Map(),
    drumBuses: new Map(),
    eventIterator: midi.reader()[Symbol.iterator](),
    startTime: startSeconds,
    stopped: false,
    emit
  }
}

function createPlaybackContext(
  midi: MidiParser,
  isKaraoke: boolean,
  position: number,
  audioContext: BaseAudioContext,
  outputs: Outputs,
  strategies: MidiPlayerStrategies,
  startSeconds: number,
  emit: Emit
): PlaybackContext {
  const startingSeconds = position * midi.duration()
  const ctx = createContext(
    midi,
    isKaraoke,
    audioContext,
    outputs,
    strategies,
    startSeconds,
    emit
  )
  ctx.startTime = startSeconds - startingSeconds
  announce(ctx, { type: 'lyrics', parts: [{ type: 'lineBreak' }] })
  fastForward(ctx, startingSeconds)
  return ctx
}

export function loadMidi(state: PlayerState, midi: MidiParser): PlayerState {
  return {
    ...state,
    midi: midi,
    usedOutputs: findUsedOutputs(midi),
    notes: findNotes(midi),
    beats: findBeats(midi),
    isKaraoke: hasKaraokeText(midi),
    playbackContext: null,
    nextRound: null,
    pausedPosition: 0,
    isPlaying: false
  }
}

export function stopPlayback(
  state: PlayerState,
  pausedPosition: number
): PlayerState {
  return {
    ...state,
    isPlaying: false,
    playbackContext: null,
    nextRound: null,
    pausedPosition
  }
}

/** Always builds a new context, so playing, resuming and seeking work the same */
export function startPlayback(
  state: PlayerState,
  audioContext: BaseAudioContext,
  outputs: Outputs,
  strategies: MidiPlayerStrategies,
  emit: <T extends MidiPlayerEventType>(
    type: T,
    detail: MidiPlayerEventMap[T]
  ) => void
): PlayerState {
  return {
    ...state,
    isPlaying: true,
    playbackContext: createPlaybackContext(
      state.midi,
      state.isKaraoke,
      state.pausedPosition,
      audioContext,
      outputs,
      strategies,
      audioContext.currentTime,
      emit
    )
  }
}

/** Notes the song never ends itself */
export function releaseHeldNotes(ctx: PlaybackContext, atSeconds: number): void {
  ctx.scheduledTime = atSeconds
  for (const channel of ctx.channels.values()) {
    for (const note of channel.notes.values()) {
      channel.instrument(ctx).stopNote(ctx, channel, note, { reapplied: false })
    }
  }
}

/** Starts exactly when the current round ends */
export function queueNextRound(
  state: PlayerState,
  current: PlaybackContext,
  strategies: MidiPlayerStrategies
): PlaybackContext {
  const endSeconds = current.startTime + state.midi.duration()
  releaseHeldNotes(current, endSeconds)
  return createPlaybackContext(
    state.midi,
    state.isKaraoke,
    0,
    current.audioContext,
    current.outputs,
    strategies,
    endSeconds,
    current.emit
  )
}
