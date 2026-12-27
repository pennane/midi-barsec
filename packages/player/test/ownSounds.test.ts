import { expect, test } from 'vitest'
import { OwnSound, OwnSounds, SOUNDS } from '../src'
import { processEvent } from '../src/processors/eventProcessors'
import {
  createTestContext,
  createTestPlayer,
  endOfTrack,
  noteOn
} from './helpers'

const withWave = (type: 'triangle' | 'sawtooth'): OwnSound => ({
  name: type,
  synth: { ...SOUNDS.square.chiptune.config, wave: type }
})
const waves = (oscillators: unknown[]) =>
  (oscillators as OscillatorNode[]).map(({ type }) => type)

test('own sounds can be picked, and play as the song once removed', () => {
  const { ctx, oscillators } = createTestContext()
  ctx.strategies.ownSounds = new Map([
    ['own a', withWave('triangle')],
    ['own b', withWave('sawtooth')]
  ])
  ctx.strategies.playAs = 'own a'
  ctx.strategies.channelSounds = { 1: 'own b', 2: 'own removed' }

  for (const channel of [0, 1, 2]) processEvent(ctx, noteOn(60, channel))
  expect(waves(oscillators)).toEqual(['triangle', 'sawtooth', 'triangle'])
})

test('only changes to a sound in use interrupt the song', async () => {
  const { player, oscillators } = await createTestPlayer(
    [500, noteOn(40)],
    [500, endOfTrack()]
  )
  const triangle = withWave('triangle')
  const before: OwnSounds = new Map([['own a', triangle]])
  player.updateOwnSounds(before)
  player.updateStrategies({ playAs: 'own a' })
  await player.play()
  expect(oscillators).toHaveLength(1)

  player.updateOwnSounds(new Map([...before, ['own b', withWave('sawtooth')]]))
  player.updateOwnSounds(new Map([['own a', { ...triangle, name: 'renamed' }]]))
  expect(oscillators).toHaveLength(1)

  player.updateOwnSounds(new Map([['own a', withWave('sawtooth')]]))
  expect(waves(oscillators)).toEqual(['triangle', 'sawtooth'])
})
