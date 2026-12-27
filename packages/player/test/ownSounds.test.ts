import { expect, test } from 'vitest'
import { oneWave, OwnSound, OwnSounds, SOUNDS } from '../src'
import { processEvent } from '../src/processors/eventProcessors'
import {
  bendFullyUp,
  createTestContext,
  createTestPlayer,
  endOfTrack,
  fadeStartOf,
  loudnessOf,
  noteOff,
  noteOn
} from './helpers'

const withWave = (type: 'triangle' | 'sawtooth'): OwnSound => ({
  name: type,
  synth: { ...SOUNDS.square.chiptune.config, waves: oneWave(type) }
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

test('a second wave keeps its level, and its distance when bent', () => {
  const { ctx, oscillators } = createTestContext()
  const synth = {
    ...SOUNDS.square.chiptune.config,
    waves: [
      ...oneWave('square'),
      {
        shape: 'sine' as const,
        semitones: -12,
        level: 0.5,
        envelope: { type: 'shared' as const }
      }
    ]
  }
  ctx.strategies.ownSounds = new Map([['own a', { name: 'a', synth }]])
  ctx.strategies.playAs = 'own a'

  processEvent(ctx, noteOn(60))
  processEvent(ctx, bendFullyUp())

  const [first, second] = oscillators
  expect(waves(oscillators)).toEqual(['square', 'sine'])
  expect(second.frequency.value).toBe(first.frequency.value)
  expect(second.detune.value - first.detune.value).toBe(-1200)
  expect(loudnessOf(second)).toBeCloseTo(loudnessOf(first) / 2)
})

test('a wave with its own envelope fades while the others are held', () => {
  const { ctx, oscillators } = createTestContext()
  const [square] = oneWave('square')
  const envelope = {
    attack: 0,
    decay: 0,
    sustain: {
      type: 'ring',
      level: 1,
      seconds: 1,
      halvingSemitones: Infinity
    }
  } as const
  const synth = {
    ...SOUNDS.square.chiptune.config,
    waves: [square, { ...square, envelope: { type: 'own' as const, envelope } }]
  }
  ctx.strategies.ownSounds = new Map([['own a', { name: 'a', synth }]])
  ctx.strategies.playAs = 'own a'

  processEvent(ctx, noteOn(60))

  const [held, fading] = oscillators
  expect(fadeStartOf(held)).toBeUndefined()
  expect(fadeStartOf(fading)).toBe(0)
  expect(loudnessOf(fading)).toBe(loudnessOf(held))
})

test('vibrato and breath stop with the note', () => {
  const { ctx, oscillators, noises } = createTestContext()
  ctx.strategies.playAs = 'flute'
  ctx.strategies.style = 'rich'

  processEvent(ctx, noteOn(72))
  const [tone, vibrato] = oscillators
  expect(tone.detune.inputs.map(({ gain }) => gain.value)).toContain(14)
  expect(noises).toHaveLength(1)

  processEvent(ctx, noteOff(72))
  expect([tone, vibrato, noises[0]].map(({ stopped }) => stopped)).toEqual([
    true,
    true,
    true
  ])
})
