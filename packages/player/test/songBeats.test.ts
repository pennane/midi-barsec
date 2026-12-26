import { expect, test } from 'vitest'
import { createTestPlayer, endOfTrack, timeSignature } from './helpers'

test('a new time signature starts a new bar with its own beats', async () => {
  const { player } = await createTestPlayer(
    [0, timeSignature(3, 4)],
    [1500, timeSignature(6, 8)],
    [500, endOfTrack()]
  )

  expect(player.beats()).toEqual([
    { seconds: 0, startsBar: true },
    { seconds: 0.5, startsBar: false },
    { seconds: 1, startsBar: false },
    { seconds: 1.5, startsBar: true },
    { seconds: 1.75, startsBar: false }
  ])
})
