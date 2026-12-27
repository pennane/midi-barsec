import { expect, test, vi } from 'vitest'
import {
  createTestPlayer,
  endOfTrack,
  loudnessOf,
  noteOff,
  noteOn
} from './helpers'

const createRepeatingPlayer = async () => {
  const testPlayer = await createTestPlayer(
    [0, noteOn(60)],
    [1500, noteOff(60)],
    [500, endOfTrack()] // at 2 seconds
  )
  testPlayer.player.setRepeating(true)
  await testPlayer.player.play()
  return testPlayer
}

test('a repeated song starts again exactly when it ends', async () => {
  const { player, oscillators, advanceTo } = await createRepeatingPlayer()
  const onEnded = vi.fn()
  player.addEventListener('ended', onEnded)

  advanceTo(1.23)
  advanceTo(2.09)
  expect(player.position().currentTime).toBeCloseTo(0.09)
  advanceTo(3.17)
  advanceTo(4.05)

  expect(oscillators.map(({ startedAt }) => startedAt)).toEqual([0, 2, 4])
  expect(player.isPlaying()).toBe(true)
  expect(onEnded).not.toHaveBeenCalled()
})

test('turning repeat off cancels the round already queued', async () => {
  const { player, oscillators, advanceTo } = await createRepeatingPlayer()
  advanceTo(1.5)
  const [playing, queued] = oscillators

  player.setRepeating(false)
  expect(loudnessOf(queued)).toBe(0)
  expect(loudnessOf(playing)).toBeGreaterThan(0)

  advanceTo(2.05)
  expect(player.isPlaying()).toBe(false)
})

test('pausing silences the round already queued', async () => {
  const { player, oscillators, advanceTo } = await createRepeatingPlayer()
  advanceTo(1.5)
  player.pause()
  expect(oscillators.map(loudnessOf)).toEqual([0, 0])
})
