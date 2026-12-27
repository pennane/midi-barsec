import { hasKaraokeText, MidiParser, Spec, Util } from 'parser'
import { DEFAULT_TEMPO, VIBRATO_HZ } from './constants'
import { processEvent } from './processors/eventProcessors'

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
  audioContext: AudioContext,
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

function createPlaybackContext(
  midi: MidiParser,
  isKaraoke: boolean,
  position: number,
  audioContext: AudioContext,
  outputs: Outputs,
  strategies: MidiPlayerStrategies,
  emit: <T extends MidiPlayerEventType>(
    type: T,
    detail: MidiPlayerEventMap[T]
  ) => void
): PlaybackContext {
  const division = midi.header.division
  if (typeof division !== 'number') {
    throw new Error(
      'Unsupported division type. Only numerical division is supported.'
    )
  }

  const now = audioContext.currentTime
  const startingSeconds = position * midi.duration()

  resetReverbSends(outputs, reverbLevel(strategies.reverb, 0), now)

  const vibrato = new OscillatorNode(audioContext, { frequency: VIBRATO_HZ })
  vibrato.start()

  const ctx: PlaybackContext = {
    strategies,
    audioContext,
    outputs,
    vibrato,
    division,
    isKaraoke,
    tickDuration: Util.calculateTickDuration(DEFAULT_TEMPO, division),
    scheduledTime: now,
    channels: new Map(),
    drumBuses: new Map(),
    eventIterator: midi.reader()[Symbol.iterator](),
    startTime: now - startingSeconds,
    stopped: false,
    emit
  }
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
    pausedPosition: 0,
    isPlaying: false
  }
}

export function stopPlayback(
  state: PlayerState,
  pausedPosition: number
): PlayerState {
  return { ...state, isPlaying: false, playbackContext: null, pausedPosition }
}

/** Always builds a new context, so playing, resuming and seeking work the same */
export function startPlayback(
  state: PlayerState,
  audioContext: AudioContext,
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
      emit
    )
  }
}
