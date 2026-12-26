import { MidiParser, Spec } from 'parser'
import { DRUM_CHANNEL } from './constants'
import { drumGroupOf } from './drums/drumGroups'
import { Part } from './outputs'
import { readTimedEvents } from './timedEvents'
import { isEffectiveNoteOff, isEffectiveNoteOn } from './typeGuards'

export type SongNote = {
  part: Part
  noteNumber: number
  startSeconds: number
  /** When the key is released, the pedal may keep it sounding longer */
  endSeconds: number
}

const partOf = ({ channel, data1 }: Spec.MidiChannelMessage): Part =>
  channel === DRUM_CHANNEL
    ? drumGroupOf(data1 as Spec.GeneralMidiInstrument.Percussion)
    : channel

/** In the order they start */
export function findNotes(midi: MidiParser): SongNote[] {
  const { division } = midi.header
  if (typeof division !== 'number') return []

  const notes: SongNote[] = []
  const held = new Map<string, SongNote>()
  let songSeconds = 0

  for (const { event, seconds } of readTimedEvents(midi, division)) {
    songSeconds = seconds
    const startsNote = isEffectiveNoteOn(event)
    if (!startsNote && !isEffectiveNoteOff(event)) continue

    const key = `${event.channel} ${event.data1}`
    const ending = held.get(key)
    if (ending) ending.endSeconds = seconds
    held.delete(key)

    if (startsNote) {
      const note = {
        part: partOf(event),
        noteNumber: event.data1,
        startSeconds: seconds,
        endSeconds: seconds
      }
      notes.push(note)
      held.set(key, note)
    }
  }

  for (const note of held.values()) note.endSeconds = songSeconds
  return notes
}
