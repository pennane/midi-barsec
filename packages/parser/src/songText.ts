import { decodeText } from './lib'
import {
  EventType,
  MetaEvent,
  MetaEventType,
  MidiParser,
  MidiTrackEvent
} from './spec'

export type LyricPart =
  | { type: 'syllable'; text: string }
  | { type: 'lineBreak' }

export type SongText =
  | { type: 'lyrics'; parts: LyricPart[] }
  | { type: 'notice'; text: string }
  | { type: 'hidden' }

const KARAOKE_LINE_START = /^[\\/]/
const KARAOKE_TITLE = /^@T/
/** File type, language, info and version */
const KARAOKE_TECHNICAL = /^@[KLIV]/

const LINE_BREAK = /\r\n|\r|\n/
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\x00-\x09\x0b\x0c\x0e-\x1f\x7f]/g

const readText = (event: MetaEvent): string =>
  decodeText(event.data).replace(INVISIBLE, '')

const splitLyrics = (text: string): LyricPart[] =>
  text
    .replace(KARAOKE_LINE_START, '\n')
    .split(LINE_BREAK)
    .flatMap((text, i): LyricPart[] => [
      ...(i > 0 ? [{ type: 'lineBreak' } as const] : []),
      ...(text ? [{ type: 'syllable', text } as const] : [])
    ])

const isTextEvent = (event: MidiTrackEvent): event is MetaEvent =>
  event.type === EventType.Meta && event.metaType === MetaEventType.TextEvent

/** Karaoke files put the lyrics in text events, and mark where lines start */
export function hasKaraokeText(midi: MidiParser): boolean {
  for (const { event } of midi.reader()) {
    if (isTextEvent(event) && KARAOKE_LINE_START.test(readText(event))) {
      return true
    }
  }
  return false
}

export function readSongText(event: MetaEvent, isKaraoke: boolean): SongText {
  const text = readText(event)
  const lyrics = (): SongText => ({ type: 'lyrics', parts: splitLyrics(text) })

  if (event.metaType === MetaEventType.Lyric) {
    // Some karaoke files repeat all of their text as lyric events
    return isKaraoke ? { type: 'hidden' } : lyrics()
  }
  if (!isTextEvent(event)) return { type: 'notice', text }

  if (KARAOKE_TECHNICAL.test(text)) return { type: 'hidden' }
  if (KARAOKE_TITLE.test(text)) return { type: 'notice', text: text.slice(2) }
  return isKaraoke ? lyrics() : { type: 'notice', text }
}
