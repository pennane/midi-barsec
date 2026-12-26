import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/processors/eventProcessors'
import {
  createTestContext,
  createTestPlayer,
  endOfTrack,
  loudnessOf,
  noteOn,
  programChange
} from './helpers'

const { AcousticBass, Flute } = Spec.GeneralMidiInstrument.Instrument

test('changing the sound style affects the next notes', () => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(AcousticBass))

  processEvent(ctx, noteOn(40))
  ctx.strategies.style = 'rich'
  processEvent(ctx, noteOn(41))

  const [chiptune, rich] = oscillators as unknown as OscillatorNode[]
  expect(chiptune.type).toBe('square')
  expect(rich.type).toBe('sawtooth')
})

test('a sound picked for the whole song also follows the style', () => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(Flute))
  ctx.strategies.playAs = 'bass'

  processEvent(ctx, noteOn(40))
  ctx.strategies.style = 'rich'
  processEvent(ctx, noteOn(41))

  const [chiptune, rich] = oscillators as unknown as OscillatorNode[]
  expect(chiptune.type).toBe('square')
  expect(rich.type).toBe('sawtooth')
})

test('a sound picked for one channel wins over the one for the whole song', () => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(Flute))
  ctx.strategies.playAs = 'square'
  ctx.strategies.channelSounds = { 0: 'as written', 1: 'sine' }

  for (const channel of [0, 1, 2]) processEvent(ctx, noteOn(60, channel))

  const waves = oscillators as unknown as OscillatorNode[]
  expect(waves.map(({ type }) => type)).toEqual(['triangle', 'sine', 'square'])
})

test('a new sound is heard at once, not after the queued notes', async () => {
  const { player, oscillators } = await createTestPlayer(
    [500, noteOn(40)],
    [500, endOfTrack()]
  )
  await player.play()
  const [queued] = oscillators

  player.updateStrategies({ playAs: 'square' })

  const replacement = oscillators.at(-1)!
  expect(loudnessOf(queued)).toBe(0)
  expect(loudnessOf(replacement)).toBeGreaterThan(0)
  expect((replacement as unknown as OscillatorNode).type).toBe('square')
})
