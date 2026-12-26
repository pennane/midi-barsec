import { expect, test } from 'vitest'
import {
  createTestPlayer,
  endOfTrack,
  noteOff,
  noteOn,
  setTempo
} from './helpers'

const BASS_DRUM = 36
const DRUM_CHANNEL = 9

test('notes last from key to key, also when the tempo changes', async () => {
  const { player } = await createTestPlayer(
    [0, noteOn(60)],
    [500, setTempo(60)],
    [500, noteOff(60)],
    [0, noteOn(BASS_DRUM, DRUM_CHANNEL)],
    [500, endOfTrack()]
  )

  expect(player.notes()).toEqual([
    { part: 0, noteNumber: 60, startSeconds: 0, endSeconds: 1.5 },
    { part: 'kick', noteNumber: 36, startSeconds: 1.5, endSeconds: 2.5 }
  ])
})
