import { MidiParser } from 'parser'
import { startClock } from './clock/clock'
import { CLICK_FREE_GATE_SECONDS, SCHEDULE_AHEAD_TIME } from './constants'
import { processEvent } from './processors/eventProcessors'

import { Emitter } from './eventEmitter'
import {
  calculatePosition,
  loadMidi,
  queueNextRound,
  startPlayback,
  stopPlayback
} from './playback'
import {
  ChannelSounds,
  MidiPlayer,
  MidiPlayerEventMap,
  MidiPlayerStrategies,
  PlaybackContext,
  PlayerState
} from './models'
import { allOutputs, createOutputs, Output, Outputs } from './outputs'
import { renderSong } from './renderSong'
import { createReverb, Reverb } from './reverb'
import { createSampler } from './sample'
import { SynthConfig } from './sounds/synth'

function createInitialState(): PlayerState {
  return {
    midi: null as unknown as MidiParser,
    usedOutputs: { channels: [], drums: [] },
    notes: [],
    beats: [],
    isKaraoke: false,
    playbackContext: null,
    nextRound: null,
    isPlaying: false,
    pausedPosition: 0
  }
}

const defaultStrategies: MidiPlayerStrategies = {
  style: 'chiptune',
  channelSounds: {},
  reverb: 'as written',
  percussion: { type: 'enabled' },
  mix: { type: 'enabled' },
  pedal: { type: 'enabled' },
  vibrato: { type: 'enabled' }
}

class Player extends Emitter<MidiPlayerEventMap> implements MidiPlayer {
  private state: PlayerState
  private readonly audioContext: AudioContext
  readonly outputs: Outputs
  private readonly reverb: Reverb
  private readonly silencedOutputs = new Set<Output>()
  private readonly volumes = new Map<Output, number>()
  private readonly sampler: (synth: SynthConfig) => void
  private clock?: Promise<void>
  private strategies: MidiPlayerStrategies
  private isRepeating = false
  /** Its last notes can still be heard */
  private fadingRound: PlaybackContext | null = null

  constructor(
    audioContext: AudioContext,
    gainNode: GainNode,
    strategies: MidiPlayerStrategies
  ) {
    super()
    this.audioContext = audioContext
    this.reverb = createReverb(audioContext, gainNode)
    this.outputs = createOutputs(audioContext, gainNode, this.reverb.input)
    this.sampler = createSampler(audioContext, gainNode)
    this.state = createInitialState()
    this.strategies = strategies
  }

  private tick = () => {
    if (!this.state.isPlaying) return
    this.scheduleEvents()
    this.emitProgress()
  }

  private scheduleEvents() {
    if (this.position().position === 1) this.startNextRound()
    const { playbackContext } = this.state
    if (!playbackContext) return
    if (this.position().position === 1) {
      this.finish()
      return
    }

    const isAllQueued = this.queueEvents(playbackContext)
    if (!isAllQueued || !this.isRepeating) return
    this.state.nextRound ??= queueNextRound(
      this.state,
      playbackContext,
      this.strategies
    )
    this.queueEvents(this.state.nextRound)
  }

  /** Tells whether the song has nothing more to queue */
  private queueEvents(context: PlaybackContext): boolean {
    const maxTime = this.audioContext.currentTime + SCHEDULE_AHEAD_TIME

    while (context.scheduledTime < maxTime) {
      const next = context.eventIterator.next()
      if (next.done) return true
      const { event, deltaTime } = next.value
      context.scheduledTime += deltaTime * context.tickDuration
      processEvent(context, event)
    }
    return false
  }

  private startNextRound() {
    const { playbackContext, nextRound } = this.state
    if (!playbackContext || !nextRound) return
    playbackContext.stopped = true
    playbackContext.vibrato.stop()
    this.fadingRound = playbackContext
    this.state.playbackContext = nextRound
    this.state.nextRound = null
  }

  private stopRound(context: PlaybackContext) {
    context.stopped = true
    context.vibrato.stop()
    for (const channel of context.channels.values()) {
      for (const note of channel.notes.values()) {
        try {
          for (const source of note.sources) {
            source.stop(this.audioContext.currentTime)
          }
        } catch {}
      }
    }
  }

  private emitProgress() {
    this.emit('progressUpdate', this.position())
  }

  private start() {
    this.state = startPlayback(
      this.state,
      this.audioContext,
      this.outputs,
      this.strategies,
      this.emit.bind(this)
    )
    this.scheduleEvents()
  }

  private stop(position: number) {
    const { playbackContext, nextRound } = this.state
    if (playbackContext) this.stopRound(playbackContext)
    if (nextRound) this.stopRound(nextRound)
    this.state = stopPlayback(this.state, position)
  }

  /** Cuts everything, including sounds that are queued but not yet heard */
  private silence() {
    this.reverb.cut()
    const { playbackContext, nextRound } = this.state
    for (const context of [this.fadingRound, playbackContext, nextRound]) {
      if (context) this.silenceRound(context)
    }
    this.fadingRound = null
  }

  private silenceRound({ channels, drumBuses }: PlaybackContext) {
    for (const channel of channels.values()) channel.gain.disconnect()
    for (const bus of drumBuses.values()) bus.disconnect()
  }

  /** The song reached its end: go back to the start, letting sounds ring out */
  private finish() {
    this.stop(0)
    this.emitProgress()
    this.emit('ended', undefined)
  }

  pause() {
    this.silence()
    this.stop(this.position().position)
    this.emitProgress()
  }

  async play() {
    if (!this.state.midi) {
      console.warn('No MIDI file loaded')
      return
    }

    if (this.audioContext.state === 'suspended') {
      try {
        await this.audioContext.resume()
      } catch (error) {
        console.error('Failed to resume AudioContext:', error)
        return
      }
    }

    try {
      this.clock ??= startClock(this.audioContext, this.tick)
      await this.clock
    } catch (error) {
      console.error('Failed to start the clock, it needs https:', error)
      return
    }

    if (this.state.isPlaying) return

    this.start()
    this.emitProgress()
  }

  setRepeating(isRepeating: boolean) {
    this.isRepeating = isRepeating
    const { nextRound } = this.state
    if (isRepeating || !nextRound) return
    this.silenceRound(nextRound)
    this.stopRound(nextRound)
    this.state.nextRound = null
  }

  private pickedSynthConfigs() {
    const { channelSounds, style } = this.strategies
    return this.state.usedOutputs.channels.map(
      ({ channel }) => channelSounds[channel]?.[style].config
    )
  }

  setChannelSounds(channelSounds: ChannelSounds) {
    const before = this.pickedSynthConfigs()
    this.strategies = { ...this.strategies, channelSounds }
    const isHeard = this.pickedSynthConfigs().some(
      (config, i) => config !== before[i]
    )
    if (isHeard && this.state.isPlaying) this.seek(this.position().position)
  }

  playSample(synth: SynthConfig) {
    if (this.audioContext.state === 'suspended') void this.audioContext.resume()
    this.sampler(synth)
  }

  updateStrategies(
    strategies: Partial<Omit<MidiPlayerStrategies, 'channelSounds'>>
  ) {
    const prev = this.strategies
    const curr = strategies
    this.strategies = { ...prev, ...curr }

    // Replaces the notes already queued, so the change is heard at once
    if (this.state.isPlaying) this.seek(this.position().position)
  }

  currentStrategies() {
    return this.strategies
  }

  usedOutputs() {
    return this.state.usedOutputs
  }

  notes() {
    return this.state.notes
  }

  beats() {
    return this.state.beats
  }

  isHeard(output: Output) {
    return !this.silencedOutputs.has(output)
  }

  setHeard(output: Output, isHeard: boolean) {
    if (isHeard) this.silencedOutputs.delete(output)
    else this.silencedOutputs.add(output)
    this.updateGate(output)
  }

  volumeOf(output: Output) {
    return this.volumes.get(output) ?? 1
  }

  setVolume(output: Output, volume: number) {
    this.volumes.set(output, volume)
    this.updateGate(output)
  }

  /** Squared like the volumes in songs, see `updateLoudness` */
  private gateLevel(output: Output): number {
    return this.isHeard(output) ? this.volumeOf(output) ** 2 : 0
  }

  private updateGate(output: Output) {
    output.gate.gain.setTargetAtTime(
      this.gateLevel(output),
      this.audioContext.currentTime,
      CLICK_FREE_GATE_SECONDS
    )
  }

  private resetOutputs() {
    const changed = new Set([...this.silencedOutputs, ...this.volumes.keys()])
    this.silencedOutputs.clear()
    this.volumes.clear()
    for (const output of changed) this.updateGate(output)
  }

  async render(onProgress: (progress: number) => void) {
    const { midi } = this.state
    const { division } = midi.header
    if (typeof division !== 'number') throw new Error('Unsupported division')

    const levels = allOutputs(this.outputs).map((output) =>
      this.gateLevel(output)
    )
    const setGates = (outputs: Outputs) =>
      allOutputs(outputs).forEach(({ gate }, i) => {
        gate.gain.value = levels[i]
      })

    return renderSong(
      {
        midi,
        division,
        strategies: this.strategies,
        sampleRate: this.audioContext.sampleRate,
        setGates
      },
      onProgress
    )
  }

  position() {
    const position = calculatePosition(this.audioContext, this.state)
    return {
      position,
      duration: this.state.midi?.duration() ?? 0,
      currentTime: position * (this.state.midi?.duration() ?? 0),
      isPlaying: this.state.isPlaying
    }
  }

  duration() {
    return this.state.midi.duration()
  }

  isPlaying() {
    return this.state.isPlaying
  }

  seek(position: number) {
    if (!this.state.midi) return

    const wasPlaying = this.state.isPlaying
    this.silence()
    this.stop(position)
    if (wasPlaying) this.start()
    this.emitProgress()
  }

  async load(midi: MidiParser) {
    this.pause()
    this.resetOutputs()
    this.state = loadMidi(this.state, midi)
    this.emitProgress()
    return this
  }
}

export function createPlayer(
  audioContext: AudioContext,
  gainNode: GainNode,
  strategies: Partial<MidiPlayerStrategies> = {}
): MidiPlayer {
  return new Player(audioContext, gainNode, {
    ...defaultStrategies,
    ...strategies
  })
}
