import { Spec } from 'parser'
import { expect, test, vi } from 'vitest'
import {
  controlChange,
  createTestPlayer,
  endOfTrack,
  fadeStartOf,
  loudnessOf,
  noteOff,
  noteOn
} from './helpers'

const { ChannelVolumeMSB, SustainPedal } = Spec.MidiControllerChange
const DRUM_CHANNEL = 9
const BASS_DRUM = 36

test('a song is rendered in sections without playing it', async () => {
  const { player, oscillators, rendered } = await createTestPlayer(
    [0, noteOn(60)],
    [1000, noteOff(60)],
    [4000, noteOn(62)],
    [1000, noteOff(62)],
    [9000, noteOn(64)], // at 15 seconds
    [1000, noteOff(64)]
  )
  const onProgress = vi.fn()

  await player.render(onProgress)

  const [first, second] = rendered
  expect(first.map(({ startedAt }) => startedAt)).toEqual([0, 5])
  expect(second.map(({ startedAt }) => startedAt)).toEqual([5])
  expect(onProgress.mock.calls).toEqual([[0.5], [1]])
  expect(oscillators).toEqual([])
  expect(player.isPlaying()).toBe(false)
})

test('a note rings past the end of its section', async () => {
  const { player, rendered } = await createTestPlayer(
    [9000, noteOn(60)],
    [3000, noteOff(60)]
  )
  await player.render(() => {})
  expect(rendered[0].map(fadeStartOf)).toEqual([12])
})

test('a note struck again in a later section ends the first one', async () => {
  const { player, rendered } = await createTestPlayer(
    [9000, noteOn(60)],
    [3000, noteOn(60)],
    [1000, noteOff(60)]
  )
  await player.render(() => {})
  expect(rendered[0].map(fadeStartOf)).toEqual([12])
  expect(rendered[1].map(fadeStartOf)).toEqual([3])
})

test('a pedal pressed in an earlier section still holds notes', async () => {
  const { player, rendered } = await createTestPlayer(
    [0, controlChange(SustainPedal, 127)],
    [12000, noteOn(60)],
    [1000, noteOff(60)],
    [1000, controlChange(SustainPedal, 0)]
  )
  await player.render(() => {})
  expect(rendered[0].map(fadeStartOf)).toEqual([4])
})

test('a drum still ringing in the next section follows its volume', async () => {
  const { player, rendered } = await createTestPlayer(
    [9900, noteOn(BASS_DRUM, DRUM_CHANNEL)],
    [200, controlChange(ChannelVolumeMSB, 0, DRUM_CHANNEL)],
    [1000, endOfTrack()]
  )
  await player.render(() => {})
  expect(rendered[0].map(loudnessOf)).toEqual([0])
})

test('notes the song never ends stop when it is over', async () => {
  const { player, rendered } = await createTestPlayer(
    [0, noteOn(60)],
    [3000, endOfTrack()]
  )
  await player.render(() => {})
  expect(rendered[0].map(fadeStartOf)).toEqual([3])
})

test('a render has the volumes and silenced parts that are heard', async () => {
  const { player, rendered } = await createTestPlayer(
    [0, noteOn(60, 0)],
    [0, noteOn(60, 1)],
    [0, noteOn(60, 2)],
    [1000, endOfTrack()]
  )
  const [, halved, silenced] = player.outputs.channels
  player.setVolume(halved, 0.5)
  player.setHeard(silenced, false)

  await player.render(() => {})

  const [full, ...others] = rendered[0].map(loudnessOf)
  expect(full).toBeGreaterThan(0)
  expect(others[0] / full).toBeCloseTo(0.25)
  expect(others[1]).toBe(0)
})

test('changes made while rendering stay out of the render', async () => {
  const { player, rendered } = await createTestPlayer(
    [0, noteOn(60)],
    [1000, noteOff(60)],
    [14000, noteOn(60)],
    [1000, noteOff(60)]
  )
  const rendering = player.render(() => {})
  player.setHeard(player.outputs.channels[0], false)
  await rendering

  const [first, second] = rendered.map((notes) => notes.map(loudnessOf))
  expect(first[0]).toBeGreaterThan(0)
  expect(second).toEqual(first)
})
