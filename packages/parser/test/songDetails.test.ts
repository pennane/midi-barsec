import { expect, test } from 'vitest'
import { readSongDetails } from '../src'
import { END_OF_TRACK, parseTrack } from './helpers'

test('song details count only the channels that play notes', () => {
  const setTempoTo60Bpm = [0xff, 0x51, 3, 0x0f, 0x42, 0x40]
  const noteOnChannel = (channel: number) => [0x90 + channel, 60, 100]
  const instrumentOnChannel = (channel: number) => [0xc0 + channel, 0]

  const midi = parseTrack(
    ...[0, ...setTempoTo60Bpm],
    ...[0, ...instrumentOnChannel(0)],
    ...[0, ...noteOnChannel(0)],
    ...[0, ...noteOnChannel(1)],
    ...[0, ...instrumentOnChannel(2)],
    ...[96, ...END_OF_TRACK]
  )

  expect(readSongDetails(midi)).toEqual({
    durationSeconds: 1,
    channelCount: 2,
    initialBpm: 60
  })
})
