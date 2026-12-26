import { expect, test } from 'vitest'
import { createMidiParser } from '../src'

const HEADER = [77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96] // 96 ticks per beat
const TRACK = [77, 84, 114, 107, 0, 0, 0]
const END_OF_TRACK = [0xff, 0x2f, 0]

const parseTrack = (...bytes: number[]) =>
  createMidiParser(
    new Uint8Array([...HEADER, ...TRACK, bytes.length, ...bytes]).buffer
  )

test('the wait before a skipped sysex event is kept', () => {
  const sysex = [0xf0, 1, 0xf7]
  const midi = parseTrack(96, ...sysex, 0, ...END_OF_TRACK)

  expect(midi.duration()).toBe(0.5) // one beat at the default 120 bpm
})

test('a tempo change does not affect the time before it', () => {
  const setTempoTo60Bpm = [0xff, 0x51, 3, 0x0f, 0x42, 0x40]
  const midi = parseTrack(96, ...setTempoTo60Bpm, 96, ...END_OF_TRACK)

  expect(midi.duration()).toBe(0.5 + 1)
})
