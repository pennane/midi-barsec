import { MidiParser } from 'parser'
import { connectMastering } from './mastering'
import { MidiPlayerStrategies, PlaybackContext } from './models'
import { createOutputs, Outputs } from './outputs'
import { createContext, releaseHeldNotes } from './playback'
import { processEvent } from './processors/eventProcessors'
import { stopStruckAgain } from './processors/midiProcessors'
import { createReverb } from './reverb'
import { readTimedEvents } from './timedEvents'
import { isEffectiveNoteOn, isMidiEvent, isPercussionEvent } from './typeGuards'

/** Browsers slow down a lot when a whole song waits to be played at once */
const SECTION_SECONDS = 10
/** For the last notes and their echoes to fade out */
const RING_OUT_SECONDS = 8
/** The compressor starts out turned down, and only settles by running */
const SETTLING_SECONDS = 0.5

type SongToRender = {
  midi: MidiParser
  division: number
  strategies: MidiPlayerStrategies
  sampleRate: number
  setGates: (outputs: Outputs) => void
}

const sectionAt = (seconds: number) => Math.floor(seconds / SECTION_SECONDS)

const isAnyNoteHeld = ({ channels }: PlaybackContext) =>
  [...channels.values()].some(({ notes }) => notes.size > 0)

/**
 * Queues the notes that start in a section, until the last of them is
 * released. Returns when that is, in seconds from the start of the section.
 */
function queueSection(
  { midi, division, strategies, setGates }: SongToRender,
  section: number,
  audioContext: OfflineAudioContext,
  destination: AudioNode,
  reverbInput: AudioNode
): number {
  const outputs = createOutputs(audioContext, destination, reverbInput)
  setGates(outputs)
  const ctx = createContext(
    midi,
    false,
    audioContext,
    outputs,
    strategies,
    0,
    () => {}
  )
  const sectionStart = section * SECTION_SECONDS
  const ringOutEnd = sectionStart + SECTION_SECONDS + RING_OUT_SECONDS
  let lastReleaseSeconds = SECTION_SECONDS

  for (const { event, seconds } of readTimedEvents(midi, division)) {
    const wasNoteHeld = isAnyNoteHeld(ctx)
    if (seconds > ringOutEnd && !wasNoteHeld) break
    if (!isMidiEvent(event)) continue

    ctx.scheduledTime = Math.max(0, seconds - sectionStart)
    if (!isEffectiveNoteOn(event) || sectionAt(seconds) === section) {
      processEvent(ctx, event)
    } else if (!isPercussionEvent(event)) {
      stopStruckAgain(ctx, event)
    }
    if (wasNoteHeld) {
      lastReleaseSeconds = Math.max(lastReleaseSeconds, ctx.scheduledTime)
    }
  }

  if (!isAnyNoteHeld(ctx)) return lastReleaseSeconds
  const songEnd = midi.duration() - sectionStart
  releaseHeldNotes(ctx, songEnd)
  return Math.max(lastReleaseSeconds, songEnd)
}

/** Queued once without sound, as a render has to know its length up front */
function measureSection(song: SongToRender, section: number): number {
  const audioContext = new OfflineAudioContext(2, 1, song.sampleRate)
  const { destination } = audioContext
  return queueSection(song, section, audioContext, destination, destination)
}

function renderSection(
  song: SongToRender,
  section: number
): Promise<AudioBuffer> {
  const seconds = measureSection(song, section) + RING_OUT_SECONDS
  const audioContext = new OfflineAudioContext(
    2,
    Math.ceil(seconds * song.sampleRate),
    song.sampleRate
  )
  const { destination } = audioContext
  const reverb = createReverb(audioContext, destination)
  queueSection(song, section, audioContext, destination, reverb.input)
  return audioContext.startRendering()
}

function addTo(mix: AudioBuffer, sound: AudioBuffer, offset: number) {
  for (const ear of [0, 1]) {
    const mixed = mix.getChannelData(ear)
    const added = sound.getChannelData(ear)
    const length = Math.min(added.length, mixed.length - offset)
    for (let i = 0; i < length; i++) mixed[offset + i] += added[i]
  }
}

const sectionsWithNotes = ({ midi, division }: SongToRender): number[] => {
  const sections = new Set<number>()
  for (const { event, seconds } of readTimedEvents(midi, division)) {
    if (isEffectiveNoteOn(event)) sections.add(sectionAt(seconds))
  }
  return [...sections]
}

async function mixSections(
  song: SongToRender,
  mix: AudioBuffer,
  onProgress: (progress: number) => void
) {
  const sections = sectionsWithNotes(song)
  for (const [i, section] of sections.entries()) {
    const sound = await renderSection(song, section)
    const startSeconds = SETTLING_SECONDS + section * SECTION_SECONDS
    addTo(mix, sound, Math.round(startSeconds * song.sampleRate))
    onProgress((i + 1) / sections.length)
  }
}

export async function renderSong(
  song: SongToRender,
  onProgress: (progress: number) => void
): Promise<AudioBuffer> {
  const { midi, sampleRate } = song
  const settling = Math.round(SETTLING_SECONDS * sampleRate)
  const length = Math.ceil((midi.duration() + RING_OUT_SECONDS) * sampleRate)
  const audioContext = new OfflineAudioContext(
    2,
    settling + length,
    sampleRate
  )

  const mix = audioContext.createBuffer(2, settling + length, sampleRate)
  await mixSections(song, mix, onProgress)

  const source = audioContext.createBufferSource()
  source.buffer = mix
  connectMastering(audioContext, source, audioContext.destination)
  source.start()
  const mastered = await audioContext.startRendering()

  const settled = audioContext.createBuffer(2, length, sampleRate)
  for (const ear of [0, 1]) {
    settled
      .getChannelData(ear)
      .set(mastered.getChannelData(ear).subarray(settling))
  }
  return settled
}
