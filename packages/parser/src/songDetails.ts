import { DEFAULT_TEMPO, isTempoEvent, readUint24BE } from './lib'
import { EventType, MidiChannelVoiceMessageType, MidiParser } from './spec'

const MICROSECONDS_IN_MINUTE = 60_000_000

export type SongDetails = {
  durationSeconds: number
  channelCount: number
  initialBpm: number
}

export function readSongDetails(midi: MidiParser): SongDetails {
  const channels = new Set<number>()
  let initialTempo: number | undefined

  for (const { event } of midi.reader()) {
    if (isTempoEvent(event)) {
      initialTempo ??= readUint24BE(event.data, 0)
    } else if (
      event.type === EventType.Midi &&
      event.messageType === MidiChannelVoiceMessageType.NoteOn
    ) {
      channels.add(event.channel)
    }
  }

  return {
    durationSeconds: midi.duration(),
    channelCount: channels.size,
    initialBpm: Math.round(
      MICROSECONDS_IN_MINUTE / (initialTempo ?? DEFAULT_TEMPO)
    )
  }
}
