import { Spec } from 'parser'
import { expect, test } from 'vitest'
import {
  controlChange,
  createTestPlayer,
  endOfTrack,
  noteOn
} from './helpers'

const { Effects1Depth } = Spec.MidiControllerChange

test('reverb set later in a song is gone when it starts again', async () => {
  const { player, advanceTo } = await createTestPlayer(
    [0, noteOn(60)],
    [1200, noteOn(62)],
    [300, controlChange(Effects1Depth, 127)],
    [1500, endOfTrack()]
  )
  const { reverbSend } = player.outputs.channels[0]

  await player.play()
  expect(reverbSend.gain.value).toBe(0)
  advanceTo(1)
  expect(reverbSend.gain.value).toBe(1)

  player.seek(0)
  expect(reverbSend.gain.value).toBe(0)
})

test('more reverb also reaches songs that ask for none', async () => {
  const { player } = await createTestPlayer(
    [0, noteOn(60)],
    [0, controlChange(Effects1Depth, 127, 1)],
    [1500, endOfTrack()]
  )
  const levels = () =>
    player.outputs.channels
      .slice(0, 2)
      .map(({ reverbSend }) => reverbSend.gain.value)
  await player.play()
  expect(levels()).toEqual([0, 1])

  player.updateStrategies({ reverb: 'more' })
  expect(levels()).toEqual([0.4, 1])

  player.updateStrategies({ reverb: 'off' })
  expect(levels()).toEqual([0, 0])
})
