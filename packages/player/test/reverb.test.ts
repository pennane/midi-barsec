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
