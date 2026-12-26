import { createMidiParser, MidiParser, Spec } from '../src'

const HEADER = [77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96] // 96 ticks per beat
const TRACK = [77, 84, 114, 107, 0, 0, 0]
export const END_OF_TRACK = [0xff, 0x2f, 0]

export const parseTrack = (...bytes: number[]): MidiParser =>
  createMidiParser(
    new Uint8Array([...HEADER, ...TRACK, bytes.length, ...bytes]).buffer
  )

export const textEvent = (
  metaType: Spec.MetaEventType,
  text: string
): Spec.MetaEvent => ({
  type: Spec.EventType.Meta,
  metaType,
  data: new DataView(new TextEncoder().encode(text).buffer)
})

export const parseText = (text: string): MidiParser => {
  const bytes = new TextEncoder().encode(text)
  const textMetaEvent = [0xff, 1, bytes.length, ...bytes]
  return parseTrack(...[0, ...textMetaEvent], ...[0, ...END_OF_TRACK])
}
