import { DEFAULT_TEMPO, isTempoEvent, readUint24BE } from './lib'
import { EventType, MidiChannelVoiceMessageType, MidiParser } from './spec'

const MICROSECONDS_IN_MINUTE = 60_000_000

export type SongDetails = {
  durationSeconds: number
  channelCount: number
  initialBpm: number
}

export function channelsWithNotes(midi: MidiParser): number[] {
  const channels = new Set<number>()

  for (const { event } of midi.reader()) {
    if (
      event.type === EventType.Midi &&
      event.messageType === MidiChannelVoiceMessageType.NoteOn
    ) {
      channels.add(event.channel)
    }
  }

  return [...channels].sort((a, b) => a - b)
}

function initialTempo(midi: MidiParser): number {
  for (const { event } of midi.reader()) {
    if (isTempoEvent(event)) return readUint24BE(event.data, 0)
  }
  return DEFAULT_TEMPO
}

export function readSongDetails(midi: MidiParser): SongDetails {
  return {
    durationSeconds: midi.duration(),
    channelCount: channelsWithNotes(midi).length,
    initialBpm: Math.round(MICROSECONDS_IN_MINUTE / initialTempo(midi))
  }
}
