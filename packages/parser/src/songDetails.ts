import { DEFAULT_TEMPO, isTempoEvent, readUint24BE } from './lib'
import { EventType, MidiChannelVoiceMessageType, MidiParser } from './spec'

const MICROSECONDS_IN_MINUTE = 60_000_000

export type SongDetails = {
  /** seconds */
  duration: number
  /** How many channels play notes */
  channels: number
  /** The first tempo set, songs can change it later */
  bpm: number
}

export function readSongDetails(midi: MidiParser): SongDetails {
  const channels = new Set<number>()
  let tempo: number | undefined

  for (const { event } of midi.reader()) {
    if (isTempoEvent(event)) {
      tempo ??= readUint24BE(event.data, 0)
    } else if (
      event.type === EventType.Midi &&
      event.messageType === MidiChannelVoiceMessageType.NoteOn
    ) {
      channels.add(event.channel)
    }
  }

  return {
    duration: midi.duration(),
    channels: channels.size,
    bpm: Math.round(MICROSECONDS_IN_MINUTE / (tempo ?? DEFAULT_TEMPO))
  }
}
